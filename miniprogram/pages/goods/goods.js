const db = wx.cloud.database()
const app = getApp()
const { getConditionInfo } = require('../../config/constants')
const { convertCloudImages, convertCloudImageArray } = require('../../utils/image')

Page({
  data: {
    goods: {},
    rawCover: '',
    isCollected: false,
    conditionPercent: 0,
    conditionDesc: '',
    showSparkles: false,
    showPoster: false,
    posterUrl: ''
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

      goods.images = await convertCloudImageArray(goods.images || [])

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
    const { goods, rawCover } = this.data
    if (!goods.sellerOpenid) {
      wx.showToast({ title: '无法获取卖家信息', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/message/message?targetOpenid=${goods.sellerOpenid}&goodsId=${goods._id}&goodsName=${encodeURIComponent(goods.name)}&goodsCover=${encodeURIComponent(rawCover || '')}`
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
  },

  generatePoster() {
    const that = this
    wx.showLoading({ title: '生成海报中' })

    const query = wx.createSelectorQuery()
    query.select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) {
          wx.hideLoading()
          wx.showToast({ title: '生成失败，请重试', icon: 'none' })
          return
        }

        const canvas = res[0].node
        const ctx = canvas.getContext('2d')

        const dpr = wx.getSystemInfoSync().pixelRatio
        canvas.width = 750 * dpr
        canvas.height = 1334 * dpr
        ctx.scale(dpr, dpr)

        // 白色背景
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, 750, 1334)

        const goods = that.data.goods
        const coverSrc = goods.cover || (goods.images && goods.images[0]) || ''

        if (!coverSrc) {
          // 无封面图时直接绘制文字信息
          that.drawPosterText(ctx, goods)
          that.outputPoster(canvas)
          return
        }

        // 加载封面图
        const img = canvas.createImage()
        img.src = coverSrc
        img.onload = () => {
          // 顶部商品封面图 750x750
          ctx.drawImage(img, 0, 0, 750, 750)

          // 白色圆角卡片区域
          that.drawCardBg(ctx)

          // 绘制文字信息
          that.drawPosterText(ctx, goods)

          // 输出海报
          that.outputPoster(canvas)
        }

        img.onerror = () => {
          // 图片加载失败，直接绘制文字信息
          that.drawPosterText(ctx, goods)
          that.outputPoster(canvas)
        }
      })
  },

  drawCardBg(ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    const r = 40
    ctx.moveTo(0, 700 + r)
    ctx.arcTo(750, 700, 750, 1334, r)
    ctx.lineTo(750, 1334)
    ctx.lineTo(0, 1334)
    ctx.lineTo(0, 700 + r)
    ctx.closePath()
    ctx.fill()
  },

  drawPosterText(ctx, goods) {
    // 标题
    ctx.fillStyle = '#333333'
    ctx.font = 'bold 36px sans-serif'
    this.wrapText(ctx, goods.name || '商品详情', 40, 780, 670, 52)

    // 价格
    ctx.fillStyle = '#E53E3E'
    ctx.font = 'bold 56px sans-serif'
    ctx.fillText('¥' + (goods.price || '0'), 40, 900)

    // 成色标签
    if (goods.condition) {
      const tagW = ctx.measureText(goods.condition).width + 30
      ctx.fillStyle = '#EEF2FF'
      const tagX = 40, tagY = 920, tagH = 44
      this.drawRoundRect(ctx, tagX, tagY, tagW, tagH, 22)
      ctx.fillStyle = '#065F46'
      ctx.font = '24px sans-serif'
      ctx.fillText(goods.condition, tagX + 15, tagY + 31)
    }

    // 底部小程序码占位区
    ctx.fillStyle = '#F3F4F6'
    this.drawRoundRect(ctx, 250, 1060, 250, 200, 16)
    ctx.fillStyle = '#9CA3AF'
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('小程序码', 375, 1170)
    ctx.textAlign = 'left'

    // 提示文字
    ctx.fillStyle = '#9CA3AF'
    ctx.font = '22px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('长按扫码查看详情', 375, 1300)
    ctx.textAlign = 'left'
  },

  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
    ctx.fill()
  },

  wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    let line = ''
    let currentY = y
    for (let i = 0; i < text.length; i++) {
      const testLine = line + text[i]
      const metrics = ctx.measureText(testLine)
      if (metrics.width > maxWidth && i > 0) {
        ctx.fillText(line, x, currentY)
        line = text[i]
        currentY += lineHeight
      } else {
        line = testLine
      }
    }
    ctx.fillText(line, x, currentY)
  },

  outputPoster(canvas) {
    const that = this
    wx.canvasToTempFilePath({
      canvas,
      success: (res) => {
        that.setData({
          posterUrl: res.tempFilePath,
          showPoster: true
        })
        wx.hideLoading()
      },
      fail: (err) => {
        console.error('生成海报失败:', err)
        wx.hideLoading()
        wx.showToast({ title: '生成失败', icon: 'none' })
      }
    })
  },

  savePoster() {
    const { posterUrl } = this.data
    if (!posterUrl) {
      wx.showToast({ title: '海报不存在', icon: 'none' })
      return
    }
    wx.saveImageToPhotosAlbum({
      filePath: posterUrl,
      success: () => {
        wx.showToast({ title: '已保存到相册', icon: 'success' })
      },
      fail: (err) => {
        if (err.errMsg.includes('auth deny')) {
          wx.showModal({
            title: '提示',
            content: '需要授权保存图片到相册',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting()
              }
            }
          })
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' })
        }
      }
    })
  },

  hidePoster() {
    this.setData({ showPoster: false })
  }
})