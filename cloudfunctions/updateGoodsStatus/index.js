const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { goodsId, status } = event

  if (!goodsId) {
    return { success: false, message: '缺少商品ID' }
  }

  const validStatuses = ['onsale', 'sold', 'removed']
  if (!validStatuses.includes(status)) {
    return { success: false, message: '无效的状态值' }
  }

  try {
    const goods = await db.collection('goods').doc(goodsId).get()
    if (!goods.data) {
      return { success: false, message: '商品不存在' }
    }
    if (goods.data._openid !== wxContext.OPENID) {
      return { success: false, message: '无权操作此商品' }
    }

    await db.collection('goods').doc(goodsId).update({
      data: { status, updatedAt: db.serverDate() }
    })

    return { success: true, message: '操作成功' }
  } catch (err) {
    console.error('更新商品状态失败:', err)
    return { success: false, message: err.message || '操作失败' }
  }
}