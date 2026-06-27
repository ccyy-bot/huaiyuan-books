const app = getApp()
const db = wx.cloud.database()
const { CATEGORIES, CONDITION_LABELS, MAX_IMAGE_COUNT } = require('../../config/constants')
const { compressImages } = require('../../utils/compress')

Page({
  data: {
    categories: CATEGORIES,
    conditions: CONDITION_LABELS,

    publishType: 'book',

    bookForm: {
      images: [],
      name: '',
      publisher: '',
      edition: '',
      category: CATEGORIES[0],
      categoryIndex: 0,
      price: '',
      originPrice: '',
      condition: CONDITION_LABELS[0],
      conditionIndex: 0,
      description: ''
    },

    notesForm: {
      images: [],
      name: '',
      subject: '',
      price: '',
      originPrice: '',
      description: ''
    },

    priceReference: null,

    sharedForm: {
      campus: '东校区',
      contact: ''
    }
  },

  onLoad(options) {
    if (options.type) {
      this.setData({ publishType: options.type })

      const title = options.type === 'book' ? '发布图书' : '发布讲义'
      wx.setNavigationBarTitle({ title })
    }
    this.getUserInfo()
  },

  getUserInfo() {
    wx.getUserProfile({
      desc: '用于展示卖家信息',
      success: (res) => {
        app.globalData.userInfo = res.userInfo
      }
    })
  },

  scanISBN() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['barCode'],
      success: (res) => {
        wx.showToast({ title: '已识别条码, 请手动填写书名等信息', icon: 'none', duration: 2000 })
      },
      fail: (err) => {
        console.error('扫码失败', err)
        wx.showToast({ title: '扫码取消或失败', icon: 'none' })
      }
    })
  },

  openBookPublish() {
    wx.showToast({ title: '请在下方填写图书信息', icon: 'none' })
  },

  chooseBookImage() {
    const remain = MAX_IMAGE_COUNT - this.data.bookForm.images.length
    wx.chooseImage({
      count: remain,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.uploadImages(res.tempFilePaths, 'book')
      }
    })
  },

  chooseNotesImage() {
    const remain = MAX_IMAGE_COUNT - this.data.notesForm.images.length
    wx.chooseImage({
      count: remain,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.uploadImages(res.tempFilePaths, 'notes')
      }
    })
  },

  async uploadImages(files, type) {
    wx.showLoading({ title: '压缩中' })
    const cloudPathPrefix = `goods/${Date.now()}/`

    try {
      const compressedFiles = await compressImages(files)
      wx.showLoading({ title: '上传中' })

      const uploadPromises = compressedFiles.map((file, index) => {
        return wx.cloud.uploadFile({
          cloudPath: cloudPathPrefix + index + '.jpg',
          filePath: file,
          config: { isPublic: true }
        })
      })

      const uploadResults = await Promise.all(uploadPromises)
      const fileIDs = uploadResults.map(res => res.fileID)

      if (type === 'book') {
        this.setData({
          'bookForm.images': this.data.bookForm.images.concat(fileIDs)
        })
      } else {
        this.setData({
          'notesForm.images': this.data.notesForm.images.concat(fileIDs)
        })
      }
    } catch (err) {
      console.error(err)
      wx.showToast({ title: '上传失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  deleteImage(e) {
    const index = e.currentTarget.dataset.index
    const type = e.currentTarget.dataset.type

    if (type === 'book') {
      const images = [...this.data.bookForm.images]
      images.splice(index, 1)
      this.setData({ 'bookForm.images': images })
    } else {
      const images = [...this.data.notesForm.images]
      images.splice(index, 1)
      this.setData({ 'notesForm.images': images })
    }
  },

  previewImage(e) {
    const index = e.currentTarget.dataset.index
    const type = e.currentTarget.dataset.type
    const images = type === 'book' ? this.data.bookForm.images : this.data.notesForm.images
    wx.previewImage({
      urls: images,
      current: images[index]
    })
  },

  onBookInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`bookForm.${field}`]: e.detail.value })
    if (field === 'price') {
      setTimeout(() => {
        this.onPriceInput(e.detail.value)
      }, 500)
    }
  },

  onNotesInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`notesForm.${field}`]: e.detail.value })
  },

  onSharedInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`sharedForm.${field}`]: e.detail.value })
  },

  async onPriceInput(price) {
    if (!price || isNaN(Number(price))) return
    try {
      const res = await db.collection('goods')
        .where({
          category: this.data.bookForm.category,
          status: 'onsale'
        })
        .field({ price: true })
        .get()
      if (res.data.length > 0) {
        const prices = res.data.map(item => item.price).filter(p => typeof p === 'number')
        if (prices.length > 0) {
          const min = Math.min(...prices)
          const max = Math.max(...prices)
          this.setData({ priceReference: { low: min, high: max } })
        }
      }
    } catch (err) {
      console.error('价格参考查询失败', err)
    }
  },

  onBookCategoryChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({
      'bookForm.categoryIndex': index,
      'bookForm.category': CATEGORIES[index]
    })
  },

  onBookConditionChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({
      'bookForm.conditionIndex': index,
      'bookForm.condition': CONDITION_LABELS[index]
    })
  },

  onCampusChange(e) {
    this.setData({ 'sharedForm.campus': e.detail.value })
  },

  openNotesPublish() {
    wx.showToast({ title: '请在下方填写讲义信息', icon: 'none' })
  },

  submitBook() {
    const { bookForm, sharedForm } = this.data

    if (!bookForm.name) return wx.showToast({ title: '请输入书名', icon: 'none' })
    if (!bookForm.publisher) return wx.showToast({ title: '请输入出版社', icon: 'none' })
    if (!bookForm.edition) return wx.showToast({ title: '请输入版本号', icon: 'none' })
    if (!bookForm.price || isNaN(bookForm.price)) return wx.showToast({ title: '请输入有效价格', icon: 'none' })
    if (!sharedForm.contact) return wx.showToast({ title: '请输入联系方式', icon: 'none' })
    if (bookForm.images.length === 0) return wx.showToast({ title: '请至少上传一张图片', icon: 'none' })

    this.doPublish('book', bookForm, sharedForm)
  },

  submitNotes() {
    const { notesForm, sharedForm } = this.data

    if (!notesForm.name) return wx.showToast({ title: '请输入讲义名称', icon: 'none' })
    if (!notesForm.subject) return wx.showToast({ title: '请输入课程/科目', icon: 'none' })
    if (!notesForm.price || isNaN(notesForm.price)) return wx.showToast({ title: '请输入有效价格', icon: 'none' })
    if (!sharedForm.contact) return wx.showToast({ title: '请输入联系方式', icon: 'none' })
    if (notesForm.images.length === 0) return wx.showToast({ title: '请至少上传一张图片', icon: 'none' })

    this.doPublish('notes', notesForm, sharedForm)
  },

  doPublish(type, formData, sharedForm) {
    const userInfo = app.globalData.userInfo || {}
    const openid = app.globalData.openid
    const cachedUserInfo = wx.getStorageSync('userInfo') || {}
    const sellerCollege = cachedUserInfo.college || '未绑定学院'

    wx.showLoading({ title: '发布中' })

    const goodsData = {
      name: formData.name,
      price: Number(formData.price),
      originPrice: formData.originPrice ? Number(formData.originPrice) : null,
      images: formData.images,
      cover: formData.images[0] || '',
      campus: sharedForm.campus,
      contact: sharedForm.contact,
      sellerOpenid: openid,
      sellerName: userInfo.nickName || '怀院同学',
      sellerAvatar: userInfo.avatarUrl || '',
      sellerCollege: sellerCollege,
      status: 'onsale',
      views: 0,
      goodsType: type,
      createdAt: db.serverDate()
    }

    if (type === 'book') {
      goodsData.category = formData.category
      goodsData.condition = formData.condition
      goodsData.publisher = formData.publisher
      goodsData.edition = formData.edition
      goodsData.description = formData.description
    } else {
      goodsData.category = '讲义资料'
      goodsData.condition = '几乎全新'
      goodsData.description = `课程: ${formData.subject || ''}\n${formData.description || ''}`
    }

    db.collection('goods').add({ data: goodsData }).then(() => {
      wx.hideLoading()
      wx.showToast({ title: '发布成功', icon: 'success' })

      this.setData({
        bookForm: {
          images: [],
          name: '',
          publisher: '',
          edition: '',
          category: CATEGORIES[0],
          categoryIndex: 0,
          price: '',
          originPrice: '',
          condition: CONDITION_LABELS[0],
          conditionIndex: 0,
          description: ''
        },
        notesForm: {
          images: [],
          name: '',
          subject: '',
          price: '',
          originPrice: '',
          description: ''
        },
        sharedForm: {
          campus: '东校区',
          contact: ''
        }
      })

      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' })
      }, 1500)
    }).catch(err => {
      wx.hideLoading()
      console.error(err)
      wx.showToast({ title: '发布失败', icon: 'none' })
    })
  }
})