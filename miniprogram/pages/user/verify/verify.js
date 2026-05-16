const app = getApp()
const { COLLEGES, WEST_CAMPUS_COLLEGES, GRADES, MAJORS } = require('../../../config/constants')
const { callCloud } = require('../../../utils/request')

Page({
  data: {
    currentStep: 1,
    identity: '',
    certImage: '',
    agreed: false,
    isFormValid: false,

    showModal: false,
    modalTitle: '',
    modalList: [],
    modalValue: '',
    modalField: '',

    colleges: COLLEGES,

    westCampusColleges: WEST_CAMPUS_COLLEGES,

    grades: GRADES,

    majors: MAJORS,

    formData: {
      college: '',
      name: '',
      idNumber: '',
      grade: '',
      major: '',
      campus: ''
    }
  },

  checkFormValid() {
    const { formData, agreed, certImage } = this.data

    console.log('===== 表单验证 =====')
    console.log('姓名:', formData.name, '是否有值:', !!formData.name && formData.name.trim() !== '')
    console.log('学号:', formData.idNumber, '长度:', formData.idNumber ? formData.idNumber.length : 0)
    console.log('年级:', formData.grade, '是否有值:', !!formData.grade)
    console.log('专业:', formData.major, '是否有值:', !!formData.major && formData.major.trim() !== '')
    console.log('已同意:', agreed)
    console.log('已上传图片:', !!certImage)

    const hasName = formData.name && formData.name.trim() !== ''
    const hasIdNumber = formData.idNumber && formData.idNumber.length >= 8
    const hasGrade = formData.grade && formData.grade !== ''
    const hasMajor = formData.major && formData.major.trim() !== ''

    console.log('各项验证:', { hasName, hasIdNumber, hasGrade, hasMajor, agreed: !!agreed, certImage: !!certImage })

    const isValid = hasName && hasIdNumber && hasGrade && hasMajor && agreed && certImage

    console.log('最终验证结果:', isValid)
    this.setData({ isFormValid: isValid })
  },

  selectIdentity(e) {
    const identity = e.currentTarget.dataset.identity
    this.setData({ identity })
  },

  goNext() {
    if (this.data.currentStep === 1 && !this.data.identity) {
      wx.showToast({ title: '请选择身份', icon: 'none' })
      return
    }
    this.setData({ currentStep: this.data.currentStep + 1 })
  },

  goPrev() {
    if (this.data.currentStep > 1) {
      this.setData({ currentStep: this.data.currentStep - 1 })
    }
  },

  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    this.setData({
      [`formData.${field}`]: value
    })
    this.checkFormValid()
  },

  showCollegeModal() {
    this.setData({
      showModal: true,
      modalTitle: '选择学院',
      modalList: COLLEGES,
      modalValue: this.data.formData.college,
      modalField: 'college'
    })
  },

  showGradeModal() {
    this.setData({
      showModal: true,
      modalTitle: '选择年级',
      modalList: GRADES,
      modalValue: this.data.formData.grade,
      modalField: 'grade'
    })
  },

  showMajorModal() {
    this.setData({
      showModal: true,
      modalTitle: '选择专业',
      modalList: MAJORS,
      modalValue: this.data.formData.major,
      modalField: 'major'
    })
  },

  closeModal() {
    this.setData({ showModal: false })
  },

  stopPropagation() {},

  selectModalItem(e) {
    const value = e.currentTarget.dataset.value
    const field = this.data.modalField

    if (field === 'college') {
      const isWestCampus = WEST_CAMPUS_COLLEGES.includes(value)
      const campus = isWestCampus ? '西校区' : '东校区'
      this.setData({
        'formData.college': value,
        'formData.campus': campus,
        showModal: false
      })
    } else {
      this.setData({
        [`formData.${field}`]: value,
        showModal: false
      })
    }
    this.checkFormValid()
  },

  toggleAgree() {
    const newAgreed = !this.data.agreed
    console.log('toggleAgree:', newAgreed)
    this.setData({ agreed: newAgreed })
    this.checkFormValid()
  },

  chooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({ certImage: res.tempFilePaths[0] })
        this.checkFormValid()
      },
      fail: () => {
        wx.showToast({ title: '选择图片失败', icon: 'none' })
      }
    })
  },

  async submitForm() {
    const { formData, agreed, certImage } = this.data

    if (!formData.name || formData.name.trim() === '') {
      wx.showToast({ title: '请输入姓名', icon: 'none' })
      return
    }
    if (!formData.idNumber || formData.idNumber.length < 8) {
      wx.showToast({ title: '请输入正确的学号', icon: 'none' })
      return
    }
    if (!formData.grade) {
      wx.showToast({ title: '请选择年级', icon: 'none' })
      return
    }
    if (!formData.major || formData.major.trim() === '') {
      wx.showToast({ title: '请输入专业', icon: 'none' })
      return
    }
    if (!certImage) {
      wx.showToast({ title: '请上传证件照片', icon: 'none' })
      return
    }
    if (!agreed) {
      wx.showToast({ title: '请同意服务协议', icon: 'none' })
      return
    }

    const result = await callCloud('verifyUser', {
      formData: this.data.formData,
      identity: this.data.identity
    }, {
      loadingText: '认证中...',
      errorMsg: '认证失败'
    })

    if (result && result.success) {
      const { identity } = this.data
      const userInfo = {
        ...app.globalData.userInfo,
        college: formData.college,
        name: formData.name,
        studentId: formData.idNumber,
        grade: formData.grade,
        major: formData.major,
        campus: formData.campus,
        identity: identity === 'student' ? '学生' : '教职工',
        isVerified: true
      }

      app.globalData.userInfo = userInfo
      wx.setStorageSync('userInfo', userInfo)

      this.setData({ currentStep: 3 })
    }
  },

  goBack() {
    wx.navigateBack()
  }
})