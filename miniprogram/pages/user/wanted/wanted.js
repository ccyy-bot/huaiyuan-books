/* 求购广场 */
const db = wx.cloud.database()
const app = getApp()
const { CATEGORIES } = require('../../../config/constants')

Page({
  data: {
    wantedList: [],
    keyword: '',
    loading: true,
    showDialog: false,
    categories: CATEGORIES,
    form: {
      title: '',
      budget: '',
      category: CATEGORIES[0],
      categoryIndex: 0,
      description: ''
    }
  },

  onShow() {
    this.loadWantedList()
  },

  async loadWantedList() {
    this.setData({ loading: true })
    const { keyword } = this.data

    try {
      let query = db.collection('wanted').orderBy('createdAt', 'desc').limit(30)

      if (keyword.trim()) {
        query = query.where({
          title: db.RegExp({ regexp: keyword.trim(), options: 'i' })
        })
      }

      const res = await query.get()
      const list = res.data.map(item => ({
        ...item,
        timeText: this.formatTime(item.createdAt)
      }))

      this.setData({ wantedList: list, loading: false })
    } catch (err) {
      console.error('加载求购列表失败:', err)
      this.setData({ wantedList: [], loading: false })
    }
  },

  formatTime(date) {
    if (!date) return ''
    const d = new Date(date)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
    if (diff < 604800000) return Math.floor(diff / 86400000) + '天前'
    return `${d.getMonth() + 1}-${d.getDate()}`
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value })
  },

  onSearch() {
    this.loadWantedList()
  },

  showPublishDialog() {
    const userInfo = app.globalData.userInfo
    if (!userInfo || !userInfo.nickName) {
      wx.showToast({ title: '请先在"我的"设置昵称', icon: 'none' })
      return
    }
    this.setData({ showDialog: true })
  },

  hidePublishDialog() {
    this.setData({
      showDialog: false,
      form: {
        title: '',
        budget: '',
        category: CATEGORIES[0],
        categoryIndex: 0,
        description: ''
      }
    })
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },

  onCategoryChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({
      'form.categoryIndex': index,
      'form.category': CATEGORIES[index]
    })
  },

  async submitWanted() {
    const { form } = this.data
    if (!form.title.trim()) {
      return wx.showToast({ title: '请输入书名/物品名', icon: 'none' })
    }

    wx.showLoading({ title: '发布中' })
    const userInfo = app.globalData.userInfo || {}
    const cachedInfo = wx.getStorageSync('userInfo') || {}

    try {
      await db.collection('wanted').add({
        data: {
          title: form.title.trim(),
          budget: form.budget ? Number(form.budget) : null,
          category: form.category,
          description: form.description.trim(),
          nickName: userInfo.nickName || '怀院同学',
          avatar: userInfo.avatarUrl || '',
          campus: cachedInfo.campus || '',
          _openid: app.globalData.openid,
          createdAt: db.serverDate(),
          status: 'active'
        }
      })

      wx.hideLoading()
      wx.showToast({ title: '发布成功', icon: 'success' })
      this.hidePublishDialog()
      this.loadWantedList()
    } catch (err) {
      wx.hideLoading()
      console.error('发布求购失败:', err)
      wx.showToast({ title: '发布失败', icon: 'none' })
    }
  },

  contactBuyer(e) {
    const item = e.currentTarget.dataset.item
    if (!item || !item._openid) {
      wx.showToast({ title: '无法获取用户信息', icon: 'none' })
      return
    }
    if (item._openid === app.globalData.openid) {
      wx.showToast({ title: '不能联系自己', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/message/message?targetOpenid=${item._openid}&goodsName=${encodeURIComponent(item.title || '求购')}`
    })
  }
})
