const app = getApp()
const db = wx.cloud.database()
const { CATEGORIES, PAGE_SIZE, DOUBLE_TAP_THRESHOLD } = require('../../config/constants')
const { convertCloudImages } = require('../../utils/image')

Page({
  data: {
    keyword: '',
    categories: [
      { name: '全部', icon: '🏠', color: '#E8F5E9' },
      { name: CATEGORIES[0], icon: '📚', color: '#FFE4E1' },
      { name: CATEGORIES[1], icon: '📖', color: '#E8F5E9' },
      { name: CATEGORIES[2], icon: '🎓', color: '#FFF3E0' },
      { name: CATEGORIES[3], icon: '📝', color: '#E3F2FD' },
      { name: CATEGORIES[4], icon: '📌', color: '#F3E5F5' }
    ],
    goodsList: [],
    recommendList: [],
    loading: true,
    page: 1,
    pageSize: PAGE_SIZE,
    hasMore: true,
    currentCategory: '全部',
    lastTapTime: 0,
    isUserEastCampus: false
  },

  onLoad() {
    wx.showTabBar()
    this.checkUserCampus()
    this.loadGoods()
  },

  onShow() {
    if (this._loaded) {
      this.checkUserCampus()
      this.setData({ page: 1, goodsList: [], hasMore: true, currentCategory: '全部' })
      this.loadGoods()
    }
    this._loaded = true
    this.loadRecommend()
  },

  checkUserCampus() {
    const userInfo = wx.getStorageSync('userInfo')
    const isEastCampus = userInfo && userInfo.isVerified && userInfo.campus === '东校区'
    this.setData({ isUserEastCampus: isEastCampus })
  },

  onPullDownRefresh() {
    wx.showNavigationBarLoading()
    this.setData({ page: 1, goodsList: [], hasMore: true, currentCategory: '全部' })
    this.loadGoods()
    wx.stopPullDownRefresh()
    wx.hideNavigationBarLoading()
  },

  onTabItemTap() {
    this.setData({ page: 1, goodsList: [], hasMore: true, currentCategory: '全部' })
    this.loadGoods()

    const now = Date.now()
    const lastTapTime = this.data.lastTapTime
    if (now - lastTapTime < DOUBLE_TAP_THRESHOLD) {
      wx.showToast({ title: '刷新成功', icon: 'success', duration: 1000 })
    }
    this.setData({ lastTapTime: now })
  },

  onReachBottom() {
    if (this.data.hasMore) {
      this.loadGoods()
    }
  },

  async loadGoods() {
    const { page, pageSize, currentCategory, keyword } = this.data
    const isSearching = !!keyword
    this.setData({ loading: true })
    wx.showLoading({ title: isSearching ? '搜索中' : '加载中' })

    try {
      let whereCondition = {}

      if (currentCategory && currentCategory !== '全部') {
        whereCondition.category = currentCategory
      }

      if (keyword) {
        const trimmedKeyword = keyword.trim()
        whereCondition = db.command.or([
          {
            name: db.RegExp({
              regexp: trimmedKeyword,
              options: 'i'
            })
          },
          {
            description: db.RegExp({
              regexp: trimmedKeyword,
              options: 'i'
            })
          }
        ])

        if (currentCategory && currentCategory !== '全部') {
          whereCondition = db.command.and([
            { category: currentCategory },
            db.command.or([
              {
                name: db.RegExp({
                  regexp: trimmedKeyword,
                  options: 'i'
                })
              },
              {
                description: db.RegExp({
                  regexp: trimmedKeyword,
                  options: 'i'
                })
              }
            ])
          ])
        }
      }

      const res = await db.collection('goods')
        .where(whereCondition)
        .orderBy('createdAt', 'desc')
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .get()

      let filteredList = res.data.filter(goods => goods.status !== 'removed')

      filteredList = await convertCloudImages(filteredList)

      filteredList = filteredList.map(goods => ({
        ...goods,
        isSold: goods.status === 'sold',
        isRemoved: goods.status === 'removed',
        createTimeText: goods.createdAt
          ? (() => {
              const d = new Date(goods.createdAt)
              return `${d.getMonth() + 1}-${d.getDate()}`
            })()
          : ''
      }))

      const existingIds = new Set(this.data.goodsList.map(g => g._id))
      const newGoods = filteredList.filter(g => !existingIds.has(g._id))
      const goodsList = this.data.goodsList.concat(newGoods)

      this.setData({
        goodsList: goodsList,
        page: page + 1,
        hasMore: filteredList.length >= pageSize
      })

      if (isSearching && page === 1 && goodsList.length === 0) {
        wx.showToast({ title: '未找到相关商品', icon: 'none' })
      }
    } catch (err) {
      console.error('加载失败', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
      wx.hideLoading()
    }
  },

  async loadRecommend() {
    try {
      // 获取本地浏览历史中的 goodsId 列表，传给云函数用于排除
      const history = wx.getStorageSync('history') || []
      const historyGoodsIds = history.map(h => h.goodsId).filter(Boolean)

      // 调用混合推荐云函数（UserCF + ItemCF）
      const result = await wx.cloud.callFunction({
        name: 'getRecommend',
        data: {
          limit: 6,
          historyGoodsIds
        }
      })

      if (result.result && result.result.success && result.result.data.length > 0) {
        // 协同过滤推荐成功
        let list = await convertCloudImages(result.result.data)
        list = list.map(goods => ({
          ...goods,
          createTimeText: goods.createdAt
            ? (() => {
                const d = new Date(goods.createdAt)
                return `${d.getMonth() + 1}-${d.getDate()}`
              })()
            : ''
        }))
        this.setData({ recommendList: list })
        console.log('推荐策略:', result.result.method, result.result.detail)
        return
      }

      // 协同过滤数据不足或失败 → 回退到随机推荐
      this.loadRandomRecommend()
    } catch (err) {
      console.error('协同过滤推荐失败，回退随机推荐:', err)
      this.loadRandomRecommend()
    }
  },

  async loadRandomRecommend() {
    try {
      const countRes = await db.collection('goods')
        .where({ status: 'onsale' })
        .count()
      const total = countRes.total
      if (total === 0) return

      const randomSkip = Math.floor(Math.random() * Math.max(total - 6, 1))
      const res = await db.collection('goods')
        .where({ status: 'onsale' })
        .skip(randomSkip)
        .limit(6)
        .get()

      let list = await convertCloudImages(res.data)
      list = list.map(goods => ({
        ...goods,
        createTimeText: goods.createdAt
          ? (() => {
              const d = new Date(goods.createdAt)
              return `${d.getMonth() + 1}-${d.getDate()}`
            })()
          : ''
      }))
      this.setData({ recommendList: list })
    } catch (err) {
      console.error('随机推荐加载失败', err)
    }
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value })
  },

  onSearch() {
    const keyword = this.data.keyword.trim()
    if (!keyword) {
      wx.showToast({ title: '请输入搜索内容', icon: 'none' })
      return
    }

    this.setData({
      keyword,
      page: 1,
      goodsList: [],
      hasMore: true,
      currentCategory: '全部'
    })
    this.loadGoods()
  },

  clearSearch() {
    this.setData({ keyword: '', page: 1, goodsList: [], hasMore: true })
    this.loadGoods()
  },

  onCategoryTap(e) {
    const category = e.currentTarget.dataset.category
    this.setData({
      currentCategory: category,
      page: 1,
      goodsList: [],
      hasMore: true
    })
    this.loadGoods()
  },

  goToDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/goods/goods?id=${id}`
    })
  }
})