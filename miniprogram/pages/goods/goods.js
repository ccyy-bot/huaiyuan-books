const db = wx.cloud.database()
const app = getApp()
const { getConditionInfo } = require('../../config/constants')
const { convertCloudImages, isValidImagePath } = require('../../utils/image')

Page({
  data: {
    goods: {},
    rawCover: '',
    isCollected: false,
    conditionPercent: 0,
    conditionDesc: '',
    showSparkles: false
  },

  onLoad(options) {
    const id = options.id
    if (id) {
      this.loadGoodsDetail(id)
    } else {
      wx.showToast({ title: '商品ID错误', icon: 'none' })
    }

    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  },

  async loadGoodsDetail(id) {
    wx.showLoading({ title: '加载中' })
    try {
      const res = await db.collection('goods').doc(id).get()
      const goods = res.data

      const rawCover = goods.cover || ''

      await convertCloudImages([goods])

      const date = new Date(goods.createdAt)
      goods.createTimeText = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

      const conditionInfo = getConditionInfo(goods.condition)

      goods.images = (goods.images || []).map(img => {
        if (!img) return '/images/default-cover.png'
        if (isValidImagePath(img)) return img
        return '/images/default-cover.png'
      })

      this.setData({
        goods,
        rawCover: rawCover,
        conditionPercent: conditionInfo.percent,
        conditionDesc: conditionInfo.desc
      })

      this.checkCollectStatus(id)
      this.saveHistory(id)
    } catch (err) {
      console.error('加载商品详情失败:', err)
      wx.showToast({ title: '商品不存在或加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  checkCollectStatus(goodsId) {
    const openid = app.globalData.openid
    if (!openid) return
    db.collection('collects').where({
      goodsId,
      _openid: openid
    }).limit(1).get().then(res => {
      this.setData({ isCollected: res.data.length > 0 })
    })
  },

  saveHistory(goodsId) {
    const history = wx.getStorageSync('history') || []
    const existingIndex = history.findIndex(item => item.goodsId === goodsId)

    if (existingIndex > -1) {
      history.splice(existingIndex, 1)
    }

    history.unshift({
      goodsId,
      viewTime: Date.now()
    })

    if (history.length > 50) {
      history.pop()
    }

    wx.setStorageSync('history', history)
  },

  previewImage(e) {
    const url = e.currentTarget.dataset.url
    wx.previewImage({
      urls: this.data.goods.images,
      current: url
    })
  },

  toggleCollect() {
    const { goods, isCollected, rawCover } = this.data
    const openid = app.globalData.openid
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    if (isCollected) {
      db.collection('collects').where({
        goodsId: goods._id,
        _openid: openid
      }).remove().then(() => {
        this.setData({ isCollected: false })
        wx.showToast({ title: '已取消收藏', icon: 'none' })
      })
    } else {
      db.collection('collects').add({
        data: {
          goodsId: goods._id,
          goodsName: goods.name,
          goodsPrice: goods.price,
          goodsCover: rawCover,
          createdAt: db.serverDate()
        }
      }).then(() => {
        this.setData({ isCollected: true, showSparkles: true })
        wx.showToast({ title: '收藏成功', icon: 'success' })

        setTimeout(() => {
          this.setData({ showSparkles: false })
        }, 600)
      })
    }
  },

  contactSeller() {
    const { goods } = this.data
    if (!goods.sellerOpenid) {
      wx.showToast({ title: '无法获取卖家信息', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/message/message?targetOpenid=${goods.sellerOpenid}&goodsId=${goods._id}&goodsName=${goods.name}`
    })
  },

  buyNow() {
    wx.showModal({
      title: '提示',
      content: '请联系卖家商议交易细节',
      success: (res) => {
        if (res.confirm) {
          this.contactSeller()
        }
      }
    })
  },

  onShare() {
    const { goods } = this.data
    const shareLink = `weixin://dl/business/?t=${Date.now()}`

    const shareText = `【怀院二手书】\n${goods.name}\n💰 售价：${goods.price}元\n📖 成色：${goods.condition}\n\n🔗 点击查看：${shareLink}\n\n✨ 微信搜索「怀院二手书」小程序\n📱 商品ID：${goods._id}`

    wx.setClipboardData({
      data: shareText,
      success: () => {
        wx.showToast({ title: '分享内容已复制', icon: 'success' })
      },
      fail: () => {
        wx.showToast({ title: '复制失败', icon: 'none' })
      }
    })
  },

  onShareAppMessage() {
    const { goods } = this.data
    return {
      title: `${goods.name} - 怀院二手书`,
      desc: `售价${goods.price}元，成色${goods.condition}`,
      path: `/pages/goods/goods?id=${goods._id}`,
      imageUrl: goods.cover
    }
  },

  onShareTimeline() {
    const { goods } = this.data
    return {
      title: `${goods.name} - 售价${goods.price}元`,
      imageUrl: goods.cover
    }
  }
})