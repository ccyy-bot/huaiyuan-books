const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const STATUS_TEXT_MAP = {
  sold: '已卖出',
  removed: '已下架',
  onsale: '已重新上架'
}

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

    const oldStatus = goods.data.status

    await db.collection('goods').doc(goodsId).update({
      data: { status, updatedAt: db.serverDate() }
    })

    if (oldStatus !== status) {
      await db.collection('notifications').add({
        data: {
          userId: wxContext.OPENID,
          type: 'status_change',
          goodsId: goodsId,
          goodsName: goods.data.name,
          goodsCover: goods.data.cover || '',
          oldStatus: oldStatus,
          newStatus: status,
          title: '商品状态变更',
          content: `《${goods.data.name}》${STATUS_TEXT_MAP[status] || '状态已更新'}`,
          isRead: false,
          createdAt: db.serverDate()
        }
      })
    }

    return { success: true, message: '操作成功' }
  } catch (err) {
    console.error('更新商品状态失败:', err)
    return { success: false, message: err.message || '操作失败' }
  }
}