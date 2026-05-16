const app = getApp()
const db = wx.cloud.database()
const { GOODS_STATUS } = require('../../config/constants')
const { callCloud } = require('../../utils/request')
const { isValidImagePath } = require('../../utils/image')

Page({
  data: {
    goodsList: [],
    statusTabs: [
      { key: GOODS_STATUS.ONSALE, label: '在售' },
      { key: GOODS_STATUS.SOLD, label: '已卖出' },
      { key: GOODS_STATUS.REMOVED, label: '已下架' }
    ],
    currentStatus: GOODS_STATUS.ONSALE,
    currentStatusLabel: '在售'
  },

  onLoad() {
    this.loadGoods()
  },

  onShow() {
    this.loadGoods()
  },

  async loadGoods() {
    const openid = app.globalData.openid
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '加载中' })
    try {
      const res = await db.collection('goods')
        .where({
          _openid: openid,
          status: this.data.currentStatus
        })
        .orderBy('createdAt', 'desc')
        .get()

      const processedList = res.data.map(goods => {
        const date = new Date(goods.createdAt)

        if (!goods.cover) {
          goods.cover = '/images/default-cover.png'
        } else if (!isValidImagePath(goods.cover)) {
          goods.cover = '/images/default-cover.png'
        }

        return {
          ...goods,
          createTimeText: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
          statusText: goods.status === GOODS_STATUS.ONSALE ? '在售'
            : (goods.status === GOODS_STATUS.SOLD ? '已卖出' : '已下架')
        }
      })

      this.setData({ goodsList: processedList })
    } catch (err) {
      console.error(err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  onStatusTap(e) {
    const status = e.currentTarget.dataset.status
    const tabs = this.data.statusTabs
    const label = tabs.find(t => t.key === status)?.label || '在售'
    this.setData({ currentStatus: status, currentStatusLabel: label })
    this.loadGoods()
  },

  goToDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/goods/goods?id=${id}`
    })
  },

  onMarkSold(e) {
    const id = e.currentTarget.dataset.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }

    wx.showModal({
      title: '标记已卖出',
      content: '确定该商品已经卖出？标记后可以重新上架',
      success: async (res) => {
        if (res.confirm) {
          const result = await callCloud('updateGoodsStatus', {
            goodsId: id,
            status: GOODS_STATUS.SOLD
          }, {
            loadingText: '处理中...',
            errorMsg: '操作失败'
          })

          if (result && result.success) {
            wx.showToast({ title: '已标记卖出', icon: 'success' })
            this.loadGoods()
          }
        }
      }
    })
  },

  onRemove(e) {
    const id = e.currentTarget.dataset.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }

    wx.showModal({
      title: '确认下架',
      content: '确定要下架该商品吗？下架后可以重新上架',
      success: async (res) => {
        if (res.confirm) {
          const result = await callCloud('updateGoodsStatus', {
            goodsId: id,
            status: GOODS_STATUS.REMOVED
          }, {
            loadingText: '处理中...',
            errorMsg: '操作失败'
          })

          if (result && result.success) {
            wx.showToast({ title: '已下架', icon: 'success' })
            this.loadGoods()
          }
        }
      }
    })
  },

  onReSale(e) {
    const id = e.currentTarget.dataset.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }

    wx.showModal({
      title: '重新上架',
      content: '确定要重新上架该商品吗？',
      success: async (res) => {
        if (res.confirm) {
          const result = await callCloud('updateGoodsStatus', {
            goodsId: id,
            status: GOODS_STATUS.ONSALE
          }, {
            loadingText: '处理中...',
            errorMsg: '操作失败'
          })

          if (result && result.success) {
            wx.showToast({ title: '已重新上架', icon: 'success' })
            this.loadGoods()
          }
        }
      }
    })
  }
})