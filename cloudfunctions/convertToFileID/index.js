// 云函数：批量将 https 链接转换为 cloud:// FileID
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 从 https 链接提取文件路径，转换为 FileID
function urlToFileID(url) {
  if (!url || !url.startsWith('https://')) return null
  
  try {
    // 示例：https://636c-cloud1-7g7c1cll2fadb3bc-1381064991.tcb.qcloud.la/goods/1777272353160/0.jpg
    // 转换为：cloud://cloud1-7g7c1cll2fadb3bc.636c-cloud1-7g7c1cll2fadb3bc-1381064991/goods/1777272353160/0.jpg
    
    const urlObj = new URL(url)
    const host = urlObj.host // 636c-cloud1-7g7c1cll2fadb3bc-1381064991.tcb.qcloud.la
    const path = urlObj.pathname.split('?')[0] // /goods/1777272353160/0.jpg
    
    // 提取第一部分：636c-cloud1-7g7c1cll2fadb3bc-1381064991
    const firstPart = host.split('.')[0]
    
    // 从第一部分提取 envName：cloud1-7g7c1cll2fadb3bc
    const match = firstPart.match(/cloud.*?(?=-[0-9]+$)/)
    if (!match) {
      console.error('无法解析 env 名称:', firstPart)
      return null
    }
    const envName = match[0]
    
    // 构建 FileID
    const fileID = `cloud://${envName}.${firstPart}${path}`
    console.log(`URL转换: ${url} -> ${fileID}`)
    
    return fileID
  } catch (err) {
    console.error('URL解析失败:', err)
    return null
  }
}

exports.main = async (event, context) => {
  try {
    console.log('开始批量转换图片链接...')
    
    // 获取所有商品
    const goodsRes = await db.collection('goods').get()
    const goodsList = goodsRes.data
    
    console.log(`共找到 ${goodsList.length} 个商品`)
    
    let successCount = 0
    let failCount = 0
    let skipCount = 0
    
    // 批量转换
    for (let goods of goodsList) {
      const updates = {}
      let needUpdate = false
      
      // 转换封面
      if (goods.cover && goods.cover.startsWith('https://')) {
        const fileID = urlToFileID(goods.cover)
        if (fileID) {
          updates.cover = fileID
          needUpdate = true
          console.log(`商品 ${goods.name}: 封面转换成功 ${goods.cover} -> ${fileID}`)
        } else {
          console.log(`商品 ${goods.name}: 封面转换失败 ${goods.cover}`)
        }
      } else if (goods.cover && goods.cover.startsWith('cloud://')) {
        skipCount++
      }
      
      // 转换图片列表
      if (goods.images && Array.isArray(goods.images)) {
        const newImages = []
        let hasChange = false
        
        for (let img of goods.images) {
          if (img && img.startsWith('https://')) {
            const fileID = urlToFileID(img)
            if (fileID) {
              newImages.push(fileID)
              hasChange = true
            } else {
              newImages.push(img)
            }
          } else {
            newImages.push(img)
          }
        }
        
        if (hasChange) {
          updates.images = newImages
          needUpdate = true
        }
      }
      
      // 执行更新
      if (needUpdate) {
        try {
          await db.collection('goods').doc(goods._id).update({
            data: updates
          })
          successCount++
        } catch (err) {
          console.error(`更新商品 ${goods._id} 失败:`, err)
          failCount++
        }
      }
    }
    
    console.log(`转换完成: 成功 ${successCount} 个, 失败 ${failCount} 个, 跳过(已是FileID) ${skipCount} 个`)
    
    return {
      success: true,
      message: `批量转换完成`,
      total: goodsList.length,
      successCount,
      failCount,
      skipCount
    }
    
  } catch (err) {
    console.error('批量转换失败:', err)
    return {
      success: false,
      message: err.message
    }
  }
}
