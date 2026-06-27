const app = getApp()
const db = wx.cloud.database()
const { MAX_HISTORY } = require('../../config/constants')
const { batchConvertCloudCovers, fixCloudPath, isCloudFileID } = require('../../utils/image')

Page({
  data: {
    historyList: [],
    historyGoods: [],
    editMode: false,
    selectedMap: {},
    allSelected: false
  },

  onLoad() {
    this.loadHistory()
  },

  onShow() {
    this.loadHistory()
  },

  onPullDownRefresh() {
    this.loadHistory()
    wx.stopPullDownRefresh()
  },

  loadHistory() {
    const history = wx.getStorageSync('history') || []

    if (history.length === 0) {
      this.setData({ historyList: [], historyGoods: [], selectedMap: {}, editMode: false })
      return
    }

    wx.showLoading({ title: '加载中' })

    const goodsIds = history.map(h => h.goodsId)

    db.collection('goods')
      .where({ _id: db.command.in(goodsIds) })
      .get()
      .then(res => {
        const allCovers = []
        res.data.forEach(goods => {
          if (goods.cover && isCloudFileID(goods.cover)) {
            allCovers.push(fixCloudPath(goods.cover))
          }
        })

        if (allCovers.length > 0) {
          return batchConvertCloudCovers(allCovers).then(fileMap => {
            return { res, fileMap }
          }).catch(() => {
            return { res, fileMap: {} }
          })
        } else {
          return Promise.resolve({ res, fileMap: {} })
        }
      })
      .then(data => {
        const { res, fileMap } = data

        const historyGoods = []
        history.forEach(h => {
          const goods = res.data.find(g => g._id === h.goodsId)

          if (goods) {
            const date = new Date(h.viewTime || Date.now())
            let cover = '/images/default-cover.png'

            if (goods.cover) {
              if (isCloudFileID(goods.cover)) {
                cover = fileMap[fixCloudPath(goods.cover)] || '/images/default-cover.png'
              } else {
                cover = goods.cover
              }
            }

            const viewTimeText = (date.getMonth() + 1) + '-' + date.getDate() + ' '
              + date.getHours() + ':' + (date.getMinutes() < 10 ? '0' + date.getMinutes() : date.getMinutes())

            historyGoods.push({
              ...goods,
              cover,
              name: goods.name || '未知商品',
              price: goods.price || 0,
              viewTime: h.viewTime,
              viewTimeText
            })
          }
        })

        this.setData({ historyList: history, historyGoods, selectedMap: {} })
      })
      .catch(err => {
        console.error('加载浏览记录失败:', err)
        wx.showToast({ title: '加载失败', icon: 'none' })
      })
      .finally(() => {
        wx.hideLoading()
      })
  },

  goToDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: '/pages/goods/goods?id=' + id
    })
  },

  toggleSelect(e) {
    if (!this.data.editMode) return

    const id = e.currentTarget.dataset.id

    const newSelectedMap = { ...this.data.selectedMap }
    newSelectedMap[id] = !newSelectedMap[id]

    let allSelected = this.data.historyGoods.length > 0
    if (allSelected) {
      for (const goods of this.data.historyGoods) {
        if (!newSelectedMap[goods._id]) {
          allSelected = false
          break
        }
      }
    }

    this.setData({ selectedMap: newSelectedMap, allSelected })
  },

  toggleEdit() {
    if (!this.data.editMode && this.data.historyGoods.length === 0) {
      wx.showToast({ title: '暂无浏览记录', icon: 'none' })
      return
    }

    const newEditMode = !this.data.editMode
    this.setData({
      editMode: newEditMode,
      selectedMap: {},
      allSelected: false
    })

    wx.showToast({
      title: newEditMode ? '已进入编辑模式' : '已退出编辑模式',
      icon: 'none'
    })
  },

  toggleAllSelect() {
    const newSelectedMap = {}

    if (!this.data.allSelected) {
      this.data.historyGoods.forEach(goods => {
        newSelectedMap[goods._id] = true
      })
    }

    this.setData({ selectedMap: newSelectedMap, allSelected: !this.data.allSelected })
  },

  getSelectedGoods() {
    return this.data.historyGoods.filter(goods => this.data.selectedMap[goods._id])
  },

  deleteSelected() {
    const selectedGoods = this.getSelectedGoods()
    if (selectedGoods.length === 0) {
      wx.showToast({ title: '请选择要删除的记录', icon: 'none' })
      return
    }

    wx.showModal({
      title: '删除记录',
      content: '确定要删除选中的 ' + selectedGoods.length + ' 条记录吗？',
      success: (res) => {
        if (res.confirm) {
          const selectedIds = selectedGoods.map(g => g._id)
          const history = wx.getStorageSync('history') || []
          const newHistory = history.filter(h => !selectedIds.includes(h.goodsId))
          wx.setStorageSync('history', newHistory)

          this.loadHistory()
          wx.showToast({ title: '删除成功', icon: 'success' })
        }
      }
    })
  },

  collectSelected() {
    const selectedGoods = this.getSelectedGoods()
    if (selectedGoods.length === 0) {
      wx.showToast({ title: '请选择要收藏的商品', icon: 'none' })
      return
    }

    const openid = app.globalData.openid
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '收藏中' })
    let successCount = 0
    let failCount = 0
    const totalCount = selectedGoods.length
    let processedCount = 0

    selectedGoods.forEach(goods => {
      db.collection('collects')
        .where({ goodsId: goods._id, _openid: openid })
        .limit(1)
        .get()
        .then(res => {
          processedCount++
          if (res.data.length === 0) {
            return db.collection('collects').add({
              data: {
                goodsId: goods._id,
                goodsName: goods.name,
                goodsPrice: goods.price,
                goodsCover: goods.cover,
                createdAt: db.serverDate()
              }
            }).then(() => {
              successCount++
            }).catch(() => {
              failCount++
            })
          } else {
            failCount++
            return Promise.resolve()
          }
        }).then(() => {
          if (processedCount >= totalCount) {
            wx.hideLoading()
            if (successCount > 0 && failCount > 0) {
              wx.showToast({
                title: '部分商品已收藏',
                icon: 'none',
                duration: 2000
              })
            } else if (successCount > 0) {
              wx.showModal({
                title: '',
                content: '收藏成功！到收藏夹查看宝贝吧~',
                showCancel: false,
                confirmText: '知道了',
                confirmColor: '#2E8B57'
              })
            } else {
              wx.showModal({
                title: '',
                content: '这些商品已经在收藏夹啦~',
                showCancel: false,
                confirmText: '知道了',
                confirmColor: '#2E8B57'
              })
            }
          }
        }).catch(() => {
          processedCount++
          failCount++
          if (processedCount >= totalCount) {
            wx.hideLoading()
            wx.showToast({ title: '收藏失败', icon: 'none' })
          }
        })
    })
  },

  clearHistory() {
    wx.showModal({
      title: '清除记录',
      content: '确定要清除所有浏览记录吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('history')
          this.setData({ historyList: [], historyGoods: [], selectedMap: {}, editMode: false })
          wx.showToast({ title: '已清除', icon: 'success' })
        }
      }
    })
  },

  goToIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})