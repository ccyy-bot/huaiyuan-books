// 云函数：混合推荐引擎（UserCF + ItemCF）
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const _ = db.command

// ========== 工具函数 ==========

/**
 * 分页获取 collects 集合全部数据
 * 微信云开发单次查询上限 100 条，需分批拉取
 */
async function getAllCollects() {
  const MAX_LIMIT = 100
  const countResult = await db.collection('collects').count()
  const total = countResult.total
  if (total === 0) return []

  const batchTimes = Math.ceil(total / MAX_LIMIT)
  const tasks = []
  for (let i = 0; i < batchTimes; i++) {
    tasks.push(
      db.collection('collects')
        .skip(i * MAX_LIMIT)
        .limit(MAX_LIMIT)
        .field({ _openid: true, goodsId: true })
        .get()
    )
  }
  const results = await Promise.all(tasks)
  return results.reduce((acc, cur) => acc.concat(cur.data), [])
}

/**
 * 计算 Jaccard 相似度：|A ∩ B| / |A ∪ B|
 */
function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  const smaller = setA.size < setB.size ? setA : setB
  const larger = setA.size < setB.size ? setB : setA
  for (const item of smaller) {
    if (larger.has(item)) intersection++
  }
  const union = setA.size + setB.size - intersection
  return union === 0 ? 0 : intersection / union
}

// ========== UserCF：基于用户的协同过滤 ==========

/**
 * 找到与当前用户收藏行为相似的用户，聚合其收藏商品作为推荐
 *
 * 步骤：
 * 1. 构建 user → goodsSet 映射
 * 2. 计算当前用户与所有其他用户的 Jaccard 相似度
 * 3. 取 Top-K 相似用户
 * 4. 聚合相似用户的收藏商品，按相似度加权
 * 5. 过滤已收藏/已浏览的商品
 */
function computeUserCF(currentUser, allCollects, excludeGoodsIds, topK = 10) {
  // 构建 user → Set<goodsId>
  const userItemMap = {}
  allCollects.forEach(c => {
    if (!userItemMap[c._openid]) userItemMap[c._openid] = new Set()
    userItemMap[c._openid].add(c.goodsId)
  })

  const currentUserItems = userItemMap[currentUser]
  if (!currentUserItems || currentUserItems.size === 0) return []

  // 计算相似度
  const similarities = []
  for (const [userId, items] of Object.entries(userItemMap)) {
    if (userId === currentUser) continue

    const sim = jaccardSimilarity(currentUserItems, items)
    if (sim > 0) {
      similarities.push({ userId, similarity: sim, items })
    }
  }

  if (similarities.length === 0) return []

  // 排序取 Top-K
  similarities.sort((a, b) => b.similarity - a.similarity)
  const topSimilar = similarities.slice(0, topK)

  // 加权聚合
  const scores = {}
  topSimilar.forEach(({ similarity, items }) => {
    items.forEach(goodsId => {
      if (excludeGoodsIds.has(goodsId)) return
      scores[goodsId] = (scores[goodsId] || 0) + similarity
    })
  })

  return Object.entries(scores)
    .map(([goodsId, score]) => ({ goodsId, score: Math.round(score * 1000) / 1000 }))
    .sort((a, b) => b.score - a.score)
}

// ========== ItemCF：基于物品的协同过滤 ==========

/**
 * 基于当前用户收藏/浏览的商品，找到与其相似的物品
 *
 * 步骤：
 * 1. 构建 goodsId → Set<userId> 映射（哪些用户收藏了该商品）
 * 2. 对用户已交互的每个商品，计算与其他商品的 Jaccard 相似度
 * 3. 累加相似度得分
 * 4. 过滤已交互商品
 */
function computeItemCF(userGoodsSet, allCollects) {
  if (userGoodsSet.size === 0) return []

  // 构建 goodsId → Set<userId>
  const itemUserMap = {}
  allCollects.forEach(c => {
    if (!itemUserMap[c.goodsId]) itemUserMap[c.goodsId] = new Set()
    itemUserMap[c.goodsId].add(c._openid)
  })

  const scores = {}

  // 遍历用户已交互的每个商品
  userGoodsSet.forEach(goodsId => {
    const users = itemUserMap[goodsId]
    if (!users || users.size === 0) return

    for (const [otherGoodsId, otherUsers] of Object.entries(itemUserMap)) {
      if (otherGoodsId === goodsId || userGoodsSet.has(otherGoodsId)) continue

      const sim = jaccardSimilarity(users, otherUsers)
      if (sim > 0) {
        scores[otherGoodsId] = (scores[otherGoodsId] || 0) + sim
      }
    }
  })

  return Object.entries(scores)
    .map(([goodsId, score]) => ({ goodsId, score: Math.round(score * 1000) / 1000 }))
    .sort((a, b) => b.score - a.score)
}

// ========== 混合策略 ==========

/**
 * 将 UserCF 和 ItemCF 结果按权重融合
 *
 * 融合规则：
 * - 同时出现在两个列表中的商品得分更高（加权累加）
 * - 仅在单个列表中的商品保留其原始权重
 * - UserCF 权重 0.5，ItemCF 权重 0.5
 */
function mergeResults(userCF, itemCF, limit) {
  const USER_CF_WEIGHT = 0.5
  const ITEM_CF_WEIGHT = 0.5

  const scoreMap = {}

  userCF.forEach(({ goodsId, score }) => {
    scoreMap[goodsId] = (scoreMap[goodsId] || 0) + score * USER_CF_WEIGHT
  })

  itemCF.forEach(({ goodsId, score }) => {
    scoreMap[goodsId] = (scoreMap[goodsId] || 0) + score * ITEM_CF_WEIGHT
  })

  return Object.entries(scoreMap)
    .map(([goodsId, score]) => ({ goodsId, score: Math.round(score * 1000) / 1000 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

// ========== 云函数入口 ==========

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const currentUser = wxContext.OPENID
  const { limit = 6, historyGoodsIds = [] } = event

  try {
    const allCollects = await getAllCollects()

    // 无任何收藏数据 → 通知前端回退到随机推荐
    if (allCollects.length === 0) {
      return { success: true, data: [], method: 'none', needFallback: true }
    }

    // 当前用户已交互商品集合（收藏 + 浏览历史）
    const excludeGoodsIds = new Set([
      ...allCollects.filter(c => c._openid === currentUser).map(c => c.goodsId),
      ...historyGoodsIds
    ])

    // 执行两种协同过滤
    const userCF = computeUserCF(currentUser, allCollects, excludeGoodsIds)
    const itemCF = computeItemCF(excludeGoodsIds, allCollects)

    // 混合融合
    let merged = mergeResults(userCF, itemCF, limit)

    // 如果混合结果不够，从单一策略中补充
    if (merged.length < limit) {
      const existingIds = new Set(merged.map(r => r.goodsId))
      const supplement = [...userCF, ...itemCF]
        .filter(r => !existingIds.has(r.goodsId))
        .slice(0, limit - merged.length)
      merged = [...merged, ...supplement]
    }

    // 仍然不够 → 通知前端回退随机推荐
    if (merged.length === 0) {
      return { success: true, data: [], method: 'insufficient', needFallback: true }
    }

    // 查询商品详情
    const goodsIds = merged.map(r => r.goodsId)
    const goodsRes = await db.collection('goods')
      .where({
        _id: _.in(goodsIds),
        status: 'onsale'
      })
      .get()

    // 按推荐分数排序
    const goodsMap = {}
    goodsRes.data.forEach(g => { goodsMap[g._id] = g })

    const orderedGoods = goodsIds
      .map(id => goodsMap[id])
      .filter(Boolean)

    return {
      success: true,
      data: orderedGoods,
      method: 'hybrid',
      detail: {
        userCFCount: userCF.length,
        itemCFCount: itemCF.length,
        mergedCount: merged.length
      }
    }
  } catch (err) {
    console.error('推荐计算失败:', err)
    return {
      success: false,
      error: err.message,
      needFallback: true
    }
  }
}