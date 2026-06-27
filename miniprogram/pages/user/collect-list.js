const app = getApp()
const db = wx.cloud.database()
const { callCloud } = require('../../utils/request')
const { batchConvertCloudCovers, fixCloudPath, isCloudFileID } = require('../../utils/image')

Page({
  data: {
    collectList: [],
    isLoading: false,
    isEditMode: false,
    selectedIds: [],
    selectedMap: {}
  },

  onLoad() {
    this.loadCollects()
  },

  onShow() {
    this.loadCollects()
  },

  onPullDownRefresh() {
    this.loadCollects().finally(() => wx.stopPullDownRefresh())
  },

  async loadCollects() {
    const openid = app.globalData.openid
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    this.setData({ isLoading: true })
    try {
      const collectRes = await db.collection('collects')
        .where({ _openid: openid })
        .orderBy('createdAt', 'desc')
        .get()

      if (collectRes.data.length === 0) {
        this.setData({ collectList: [], isLoading: false })
        return
      }

      const cloudCovers = collectRes.data
        .filter(item => item.goodsCover && isCloudFileID(item.goodsCover))
        .map(item => fixCloudPath(item.goodsCover))

      let fileMap = {}
      if (cloudCovers.length > 0) {
        fileMap = await batchConvertCloudCovers(cloudCovers)
      }

      const collectList = collectRes.data.map(collect => {
        const date = new Date(collect.createdAt)
        let cover = '/images/default-cover.png'

        if (collect.goodsCover) {
          if (isCloudFileID(collect.goodsCover)) {
            cover = fileMap[fixCloudPath(collect.goodsCover)] || '/images/default-cover.png'
          } else {
            cover = collect.goodsCover
          }
        }

        return {
          ...collect,
          goodsName: collect.goodsName || '未知商品',
          goodsPrice: collect.goodsPrice || 0,
          goodsCover: cover,
          createTimeText: `${date.getMonth() + 1}-${date.getDate()}`
        }
      })

      this.setData({ collectList })
    } catch (err) {
      console.error('加载收藏失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ isLoading: false })
    }
  },

  goToDetail(e) {
    const goodsId = e.currentTarget.dataset.id
    if (!goodsId) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/goods/goods?id=${goodsId}`
    })
  },

  onRemove(e) {
    const goodsId = e.currentTarget.dataset.goodsId
    const collectId = e.currentTarget.dataset.collectId

    if (!goodsId) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }

    wx.showModal({
      title: '取消收藏',
      content: '确定要取消收藏该商品吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' })

          if (collectId) {
            db.collection('collects').doc(collectId).remove().then(() => {
              wx.hideLoading()
              wx.showToast({ title: '已取消收藏', icon: 'success' })
              this.loadCollects()
            }).catch((err) => {
              wx.hideLoading()
              console.error('删除失败:', err)
              wx.showToast({ title: '操作失败', icon: 'none' })
            })
          } else {
            callCloud('removeCollect', { goodsId }, { showLoading: false }).then(result => {
              wx.hideLoading()
              if (result && result.success && result.removed > 0) {
                wx.showToast({ title: '已取消收藏', icon: 'success' })
                this.loadCollects()
              } else {
                wx.showToast({ title: '取消失败', icon: 'none' })
              }
            }).catch(err => {
              wx.hideLoading()
              console.error('云函数调用失败:', err)
              wx.showToast({ title: '操作失败', icon: 'none' })
            })
          }
        }
      }
    })
  },

  goToIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  toggleEditMode() {
    const isEditMode = !this.data.isEditMode
    this.setData({
      isEditMode,
      selectedIds: [],
      selectedMap: {}
    })
  },

  toggleSelect(e) {
    const id = e.currentTarget.dataset.id
    console.log('toggleSelect:', id)

    if (!id) {
      console.error('id is undefined')
      return
    }

    const selectedMap = { ...this.data.selectedMap }
    const selectedIds = [...this.data.selectedIds]

    if (selectedMap[id]) {
      delete selectedMap[id]
      const index = selectedIds.indexOf(id)
      if (index > -1) {
        selectedIds.splice(index, 1)
      }
    } else {
      selectedMap[id] = true
      selectedIds.push(id)
    }

    console.log('selectedIds:', selectedIds)
    this.setData({ selectedIds, selectedMap })
  },

  toggleSelectAll() {
    const { collectList, selectedIds } = this.data

    if (selectedIds.length === collectList.length) {
      this.setData({ selectedIds: [], selectedMap: {} })
    } else {
      const ids = collectList.map(item => item._id)
      const map = {}
      ids.forEach(id => map[id] = true)
      this.setData({ selectedIds: ids, selectedMap: map })
    }
  },

  deleteSelected() {
    const { selectedIds } = this.data

    if (selectedIds.length === 0) return

    wx.showModal({
      title: '删除收藏',
      content: `确定要删除选中的 ${selectedIds.length} 个收藏吗？`,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' })

          const promises = selectedIds.map(id => {
            return db.collection('collects').doc(id).remove()
          })

          Promise.all(promises).then(() => {
            wx.hideLoading()
            wx.showToast({ title: '删除成功', icon: 'success' })
            this.setData({
              selectedIds: [],
              selectedMap: {}
            })
            this.loadCollects()
          }).catch((err) => {
            wx.hideLoading()
            console.error('批量删除失败:', err)
            wx.showToast({ title: '删除失败', icon: 'none' })
          })
        }
      }
    })
  }
})