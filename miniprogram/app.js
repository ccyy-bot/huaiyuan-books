const { COLLEGES, CLOUD_ENV } = require('./config/constants')
const eventBus = require('./utils/eventBus')

App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: CLOUD_ENV,
        traceUser: true,
      })
    }

    this.login()
  },

  login() {
    wx.cloud.callFunction({
      name: 'login',
      success: res => {
        this.globalData.openid = res.result.openid
        console.log('获取openid成功:', res.result.openid)

        this.loadCachedUserInfo()
        this.syncUserFromCloud()
      },
      fail: err => {
        console.error('获取openid失败', err)
      }
    })
  },

  loadCachedUserInfo() {
    const cachedUserInfo = wx.getStorageSync('userInfo')
    if (cachedUserInfo) {
      this.globalData.userInfo = cachedUserInfo
    }
  },

  syncUserFromCloud() {
    if (!this.globalData.openid) return
    // 如果本地缓存未标记为已认证，无需查询云端 users 集合
    const localUser = this.globalData.userInfo || {}
    if (!localUser.isVerified) return

    const db = wx.cloud.database()
    db.collection('users').where({
      _openid: this.globalData.openid
    }).get().then(res => {
      if (res.data.length > 0) {
        const cloudUser = res.data[0]
        const mergedUserInfo = {
          ...localUser,
          ...(this.globalData.userInfo || {}),
          college: cloudUser.college,
          name: cloudUser.name,
          studentId: cloudUser.studentId,
          grade: cloudUser.grade,
          major: cloudUser.major,
          campus: cloudUser.campus,
          identity: cloudUser.identity,
          isVerified: cloudUser.isVerified
        }
        this.globalData.userInfo = mergedUserInfo
        wx.setStorageSync('userInfo', mergedUserInfo)
        eventBus.emit('userInfoUpdated', mergedUserInfo)
      }
    }).catch(err => {
      if (err && err.errCode === -502005) return
      console.error('同步云端用户信息失败:', err)
    })
  },

  getUserProfile(callback) {
    wx.getUserProfile({
      desc: '用于完善个人资料',
      success: res => {
        console.log('获取用户信息成功:', res.userInfo)

        const cachedUserInfo = wx.getStorageSync('userInfo')
        const userInfo = {
          ...res.userInfo,
          ...cachedUserInfo
        }

        this.globalData.userInfo = userInfo
        wx.setStorageSync('userInfo', userInfo)

        if (callback) callback(null, userInfo)
      },
      fail: err => {
        console.error('获取用户信息失败:', err)
        if (callback) callback(err)
      }
    })
  },

  globalData: {
    openid: null,
    userInfo: null,
    collegeList: COLLEGES
  }
})