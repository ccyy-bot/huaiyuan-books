// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 云函数入口函数
exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  
  const { goodsId } = event
  
  try {
    const res = await db.collection('collects')
      .where({
        _openid: wxContext.OPENID,
        goodsId: goodsId
      })
      .remove()
    
    return {
      success: true,
      removed: res.stats.removed
    }
  } catch (err) {
    console.error('删除收藏失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}