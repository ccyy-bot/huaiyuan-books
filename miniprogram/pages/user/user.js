const app = getApp()
const db = wx.cloud.database()
const eventBus = require('../../utils/eventBus')
const { callCloud } = require('../../utils/request')

Page({
  data: {
    userInfo: {},
    myPublishCount: 0,
    myCollectCount: 0,
    historyCount: 0
  },

  onShow() {
    this.loadUserInfo()
    this.loadCounts()
    this.checkFirstEnter()
  },

  onLoad() {
    eventBus.on('userInfoUpdated', (userInfo) => {
      this.setData({ userInfo })
    })
  },

  checkFirstEnter() {
    const hasEntered = wx.getStorageSync('hasEnteredUserPage')
    if (!hasEntered) {
      wx.setStorageSync('hasEnteredUserPage', true)
      wx.showModal({
        title: '校园认证',
        content: '认证后可优先看到本校区书籍，获得更多信任，是否现在认证？',
        success: (res) => {
          if (res.confirm) {
            this.goToVerify()
          }
        }
      })
    }
  },

  loadUserInfo() {
    const userInfo = app.globalData.userInfo
    if (userInfo) {
      this.setData({ userInfo })
    }
  },

  async loadCounts() {
    const openid = app.globalData.openid
    if (!openid) return

    try {
      const publishRes = await db.collection('goods').where({ _openid: openid }).count()
      const collectRes = await db.collection('collects').where({ _openid: openid }).count()
      const history = wx.getStorageSync('history') || []

      this.setData({
        myPublishCount: publishRes.total,
        myCollectCount: collectRes.total,
        historyCount: history.length
      })
    } catch (err) {
      console.error(err)
    }
  },

  getUserProfile() {
    const userInfo = app.globalData.userInfo
    if (userInfo && userInfo.nickName && userInfo.nickName !== '微信用户' && userInfo.nickName !== '用户') {
      this.checkVerification()
      return
    }

    wx.showModal({
      title: '设置昵称',
      editable: true,
      placeholderText: '请输入您的昵称',
      confirmText: '确定',
      success: (res) => {
        if (res.confirm && res.content && res.content.trim()) {
          const cachedUserInfo = wx.getStorageSync('userInfo')
          const newUserInfo = {
            ...cachedUserInfo,
            nickName: res.content.trim(),
            avatarUrl: cachedUserInfo.avatarUrl || ''
          }

          app.globalData.userInfo = newUserInfo
          wx.setStorageSync('userInfo', newUserInfo)
          this.setData({ userInfo: newUserInfo })

          wx.showToast({ title: '设置成功', icon: 'success' })
          this.checkVerification()
        }
      }
    })
  },

  checkVerification() {
    const userInfo = app.globalData.userInfo
    if (userInfo && !userInfo.isVerified) {
      wx.showModal({
        title: '校园认证',
        content: '认证后可优先看到本校区书籍，获得更多信任，是否现在认证？',
        confirmText: '去认证',
        cancelText: '稍后',
        success: (res) => {
          if (res.confirm) {
            this.goToVerify()
          }
        }
      })
    }
  },

  goToMyPublish() {
    wx.navigateTo({ url: '/pages/user/publish-list' })
  },

  goToMyCollect() {
    wx.navigateTo({ url: '/pages/user/collect-list' })
  },

  goToHistory() {
    wx.navigateTo({ url: '/pages/user/history' })
  },

  goToVerify() {
    wx.navigateTo({
      url: '/pages/user/verify/verify'
    })
  },

  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '怀院二手书交易平台 V1.0\n开发：大三软著项目\n仅用于学习交流',
      showCancel: false
    })
  },

  async fixOldImages() {
    const result = await callCloud('setFilePublic', {}, {
      loadingText: '处理中...',
      errorMsg: '修复失败'
    })

    if (result && result.success) {
      wx.showModal({
        title: '修复完成',
        content: `成功处理 ${result.successCount} 个商品，${result.failCount} 个失败`,
        showCancel: false
      })
    } else if (result && result.message) {
      wx.showToast({
        title: result.message,
        icon: 'none',
        duration: 3000
      })
    }
  }
})