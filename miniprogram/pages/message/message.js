const app = getApp()
const db = wx.cloud.database()
const _ = db.command
const { batchConvertCloudCovers, fixCloudPath, isCloudFileID, convertSingleCloudImage } = require('../../utils/image')

const QUICK_REPLIES = [
  '书还在吗？',
  '能便宜点吗？',
  '在哪里交易？',
  '能看下实物图吗？',
  '怎么联系你？'
]

const PINNED_KEY = 'pinned_sessions'
const DELETED_KEY = 'deleted_sessions'

Page({
  data: {
    targetOpenid: '',
    targetName: '',
    targetAvatar: '',
    goodsId: '',
    goodsName: '',
    goodsCover: '',
    goodsPrice: '',
    goodsCondition: '',
    myOpenid: '',
    myAvatar: '',
    sessions: [],
    messages: [],
    inputMsg: '',
    totalUnread: 0,
    showQuickReply: false,
    quickReplies: QUICK_REPLIES,
    currentTab: 'chat',
    notifications: [],
    notifUnread: 0
  },

  onLoad(options) {
    this.setData({ myOpenid: app.globalData.openid })
    if (options.targetOpenid) {
      this.setData({
        targetOpenid: options.targetOpenid,
        targetName: decodeURIComponent(options.goodsName || '卖家'),
        targetAvatar: '',
        goodsId: options.goodsId || '',
        goodsName: decodeURIComponent(options.goodsName || ''),
        goodsCover: decodeURIComponent(options.goodsCover || '')
      })
      this.loadGoodsCardInfo()
      this.loadMessages()
      this.markAsRead(options.targetOpenid)
      this.startWatch()
    } else {
      this.loadSessions()
    }
  },

  onShow() {
    if (this.data.targetOpenid) {
      this.updateBadge()
    } else {
      if (this.data.currentTab === 'chat') {
        this.loadSessions()
      } else {
        this.loadNotifications()
      }
    }
  },

  onPullDownRefresh() {
    if (this.data.currentTab === 'chat') {
      this.loadSessions().finally(() => wx.stopPullDownRefresh())
    } else {
      this.loadNotifications().finally(() => wx.stopPullDownRefresh())
    }
  },

  onUnload() {
    this.stopWatch()
  },

  stopWatch() {
    if (this._watcher) {
      this._watcher.close()
      this._watcher = null
    }
  },

  startWatch() {
    this.stopWatch()
    const { targetOpenid, myOpenid } = this.data
    if (!targetOpenid || !myOpenid) return

    this._watcher = db.collection('messages')
      .where(_.or([
        { from: myOpenid, to: targetOpenid },
        { from: targetOpenid, to: myOpenid }
      ]))
      .orderBy('createTime', 'asc')
      .watch({
        onChange: async (snapshot) => {
          const rawMessages = snapshot.docs.map(msg => ({
            ...msg,
            senderId: msg.from
          }))
          await this.convertMsgImages(rawMessages)
          const messages = this.addTimeDividers(rawMessages)
          this.setData({ messages })
        },
        onError: (err) => {
          console.error('消息监听失败:', err)
        }
      })
  },

  onTabSwitch(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ currentTab: tab })
    if (tab === 'chat') {
      this.loadSessions()
    } else {
      this.loadNotifications()
    }
  },

  async loadSessions() {
    const openid = app.globalData.openid
    if (!openid) {
      this.setData({ sessions: [], totalUnread: 0 })
      this.updateBadge()
      return
    }

    const pinnedIds = wx.getStorageSync(PINNED_KEY) || []
    const deletedMap = wx.getStorageSync(DELETED_KEY) || {}

    try {
      const res = await db.collection('messages')
        .where(_.or([{ from: openid }, { to: openid }]))
        .orderBy('createTime', 'desc')
        .limit(200)
        .get()

      const sessionMap = {}
      let totalUnread = 0

      res.data.forEach(msg => {
        const otherOpenid = msg.from === openid ? msg.to : msg.from

        if (deletedMap[otherOpenid]) return

        if (!sessionMap[otherOpenid]) {
          sessionMap[otherOpenid] = {
            sessionId: otherOpenid,
            otherOpenid,
            otherName: this.getOtherName(msg),
            lastMsg: this.getLastMsgPreview(msg),
            lastTime: this.formatSessionTime(msg.createTime),
            lastTimestamp: msg.createTime,
            unreadCount: 0,
            goodsId: msg.goodsId || '',
            goodsName: msg.goodsName || '',
            goodsCover: msg.goodsCover || '',
            isPinned: pinnedIds.includes(otherOpenid)
          }
        }

        if (msg.to === openid && !msg.isRead) {
          sessionMap[otherOpenid].unreadCount++
          totalUnread++
        }
      })

      let sessions = Object.values(sessionMap)
      sessions.sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1
        if (!a.isPinned && b.isPinned) return 1
        const ta = a.lastTimestamp ? new Date(a.lastTimestamp).getTime() : 0
        const tb = b.lastTimestamp ? new Date(b.lastTimestamp).getTime() : 0
        return tb - ta
      })

      await this.convertSessionCovers(sessions)

      this.setData({ sessions, totalUnread })
      this.updateBadge()
    } catch (err) {
      console.error('加载会话失败:', err)
      this.setData({ sessions: [], totalUnread: 0 })
      this.updateBadge()
    }
  },

  async loadNotifications() {
    const openid = app.globalData.openid
    if (!openid) {
      this.setData({ notifications: [], notifUnread: 0 })
      return
    }

    try {
      const res = await db.collection('notifications')
        .where({ userId: openid })
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get()

      let notifUnread = 0
      const notifications = []

      res.data.forEach(n => {
        if (!n.isRead) notifUnread++
        notifications.push({
          ...n,
          timeText: this.formatSessionTime(n.createdAt)
        })
      })

      await this.convertNotifCovers(notifications)

      this.setData({ notifications, notifUnread })
    } catch (err) {
      console.error('加载通知失败:', err)
      this.setData({ notifications: [], notifUnread: 0 })
    }
  },

  async convertNotifCovers(notifications) {
    for (const n of notifications) {
      if (n.goodsCover && isCloudFileID(n.goodsCover)) {
        n.goodsCover = await convertSingleCloudImage(n.goodsCover)
      }
    }
  },

  async markNotifRead(e) {
    const notifId = e.currentTarget.dataset.id
    const goodsId = e.currentTarget.dataset.goodsId

    try {
      await db.collection('notifications').doc(notifId).update({
        data: { isRead: true }
      })
      const notifications = this.data.notifications.map(n => {
        if (n._id === notifId) return { ...n, isRead: true }
        return n
      })
      const notifUnread = notifications.filter(n => !n.isRead).length
      this.setData({ notifications, notifUnread })
    } catch (err) {
      console.error('标记通知已读失败:', err)
    }

    if (goodsId) {
      wx.navigateTo({ url: `/pages/goods/goods?id=${goodsId}` })
    }
  },

  getLastMsgPreview(msg) {
    if (msg.type === 'image') return '[图片]'
    if (!msg.content) return ''
    return msg.content.length > 20 ? msg.content.substring(0, 20) + '...' : msg.content
  },

  async convertSessionCovers(sessions) {
    const cloudCovers = sessions
      .filter(s => s.goodsCover && isCloudFileID(s.goodsCover))
      .map(s => fixCloudPath(s.goodsCover))

    if (cloudCovers.length === 0) return

    try {
      const fileMap = await batchConvertCloudCovers(cloudCovers)
      sessions.forEach(s => {
        if (s.goodsCover && isCloudFileID(s.goodsCover)) {
          s.goodsCover = fileMap[fixCloudPath(s.goodsCover)] || ''
        }
      })
    } catch (err) {
      console.error('转换会话封面失败:', err)
    }
  },

  async convertMsgImages(messages) {
    const imageFileIDs = []
    const imageIndexes = []

    messages.forEach((msg, i) => {
      if (msg.type === 'image' && msg.imageUrl && isCloudFileID(msg.imageUrl)) {
        imageFileIDs.push(fixCloudPath(msg.imageUrl))
        imageIndexes.push(i)
      }
    })

    if (imageFileIDs.length === 0) return

    try {
      const result = await wx.cloud.getTempFileURL({ fileList: imageFileIDs })
      const fileMap = {}
      result.fileList.forEach(item => {
        fileMap[item.fileID] = item.tempFileURL
      })

      imageIndexes.forEach((msgIndex, i) => {
        messages[msgIndex].imageTempUrl = fileMap[imageFileIDs[i]] || ''
      })
    } catch (err) {
      console.error('转换消息图片失败:', err)
    }
  },

  getOtherName(msg) {
    const openid = app.globalData.openid
    if (msg.from === openid) {
      return msg.toName || '对方'
    }
    return msg.fromName || '对方'
  },

  formatSessionTime(date) {
    if (!date) return ''
    const d = new Date(date)
    const now = new Date()
    const diff = now.getTime() - d.getTime()

    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
    if (diff < 604800000) return Math.floor(diff / 86400000) + '天前'
    return `${d.getMonth() + 1}-${d.getDate()}`
  },

  async loadMessages() {
    const { targetOpenid, myOpenid } = this.data
    if (!targetOpenid || !myOpenid) return

    try {
      const res = await db.collection('messages').where(
        _.or([
          { from: myOpenid, to: targetOpenid },
          { from: targetOpenid, to: myOpenid }
        ])
      ).orderBy('createTime', 'asc').get()

      const rawMessages = res.data.map(msg => ({
        ...msg,
        senderId: msg.from
      }))

      await this.convertMsgImages(rawMessages)

      const messages = this.addTimeDividers(rawMessages)
      this.setData({ messages })
    } catch (err) {
      console.error('加载消息失败:', err)
    }
  },

  async loadGoodsCardInfo() {
    const { goodsId } = this.data
    if (!goodsId) return

    try {
      const res = await db.collection('goods').doc(goodsId).get()
      if (res.data) {
        this.setData({
          goodsPrice: res.data.price != null ? String(res.data.price) : '',
          goodsCondition: res.data.condition || ''
        })
      }
    } catch (err) {
      // silent
    }
  },

  addTimeDividers(messages) {
    const result = []
    let lastTime = 0

    messages.forEach((msg, index) => {
      const msgTime = msg.createTime ? new Date(msg.createTime).getTime() : 0

      if (index === 0 || (msgTime > 0 && msgTime - lastTime > 5 * 60 * 1000)) {
        result.push({
          _id: `time-${msg._id || index}`,
          type: 'time',
          timeText: this.formatChatTime(msg.createTime)
        })
      }

      result.push(msg)
      if (msgTime > 0) lastTime = msgTime
    })

    return result
  },

  formatChatTime(date) {
    if (!date) return ''
    const d = new Date(date)
    const now = new Date()

    const isToday = d.toDateString() === now.toDateString()

    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    const isYesterday = d.toDateString() === yesterday.toDateString()

    const hours = String(d.getHours()).padStart(2, '0')
    const minutes = String(d.getMinutes()).padStart(2, '0')

    if (isToday) return `${hours}:${minutes}`
    if (isYesterday) return `昨天 ${hours}:${minutes}`
    return `${d.getMonth() + 1}-${d.getDate()} ${hours}:${minutes}`
  },

  async markAsRead(otherOpenid) {
    const { myOpenid } = this.data
    if (!myOpenid || !otherOpenid) return

    try {
      const res = await db.collection('messages').where({
        from: otherOpenid,
        to: myOpenid,
        isRead: false
      }).get()

      if (res.data.length === 0) return

      const updatePromises = res.data.map(msg =>
        db.collection('messages').doc(msg._id).update({
          data: { isRead: true }
        })
      )

      await Promise.all(updatePromises)
    } catch (err) {
      console.error('标记已读失败:', err)
    }
  },

  updateBadge() {
    const { totalUnread } = this.data
    if (totalUnread > 0) {
      wx.setTabBarBadge({
        index: 2,
        text: totalUnread > 99 ? '99+' : String(totalUnread)
      }).catch(() => {})
    } else {
      wx.removeTabBarBadge({ index: 2 }).catch(() => {})
    }
  },

  onInputMsg(e) {
    this.setData({ inputMsg: e.detail.value })
  },

  async sendMsg() {
    const { inputMsg, targetOpenid, myOpenid, targetName, goodsId, goodsName, goodsCover } = this.data
    if (!inputMsg.trim()) return

    const userInfo = app.globalData.userInfo
    const msg = {
      from: myOpenid,
      to: targetOpenid,
      type: 'text',
      content: inputMsg.trim(),
      createTime: db.serverDate(),
      fromName: userInfo.nickName || '怀院同学',
      toName: targetName,
      isRead: false,
      goodsId: goodsId || '',
      goodsName: goodsName || '',
      goodsCover: goodsCover || ''
    }

    try {
      await db.collection('messages').add({ data: msg })
      this.setData({ inputMsg: '', showQuickReply: false })
    } catch (err) {
      console.error('发送失败:', err)
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  },

  chooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.uploadAndSendImage(res.tempFilePaths[0])
      }
    })
  },

  async uploadAndSendImage(tempFilePath) {
    wx.showLoading({ title: '发送中' })
    try {
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: `messages/${Date.now()}_${Math.random().toString(36).substr(2, 8)}.jpg`,
        filePath: tempFilePath,
        config: { isPublic: true }
      })

      await this.sendImageMsg(uploadRes.fileID)
    } catch (err) {
      console.error('图片上传失败:', err)
      wx.showToast({ title: '发送失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  async sendImageMsg(fileID) {
    const { targetOpenid, myOpenid, targetName, goodsId, goodsName, goodsCover } = this.data

    const userInfo = app.globalData.userInfo
    const msg = {
      from: myOpenid,
      to: targetOpenid,
      type: 'image',
      content: '',
      imageUrl: fileID,
      createTime: db.serverDate(),
      fromName: userInfo.nickName || '怀院同学',
      toName: targetName,
      isRead: false,
      goodsId: goodsId || '',
      goodsName: goodsName || '',
      goodsCover: goodsCover || ''
    }

    try {
      await db.collection('messages').add({ data: msg })
    } catch (err) {
      console.error('发送图片消息失败:', err)
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  },

  previewMsgImage(e) {
    const url = e.currentTarget.dataset.url
    if (!url) return
    wx.previewImage({
      urls: [url],
      current: url
    })
  },

  toggleQuickReply() {
    this.setData({ showQuickReply: !this.data.showQuickReply })
  },

  sendQuickReply(e) {
    const text = e.currentTarget.dataset.text
    if (!text) return

    this.setData({ inputMsg: text })
    this.setData({ showQuickReply: false })
  },

  copyMsg(e) {
    const content = e.currentTarget.dataset.content
    if (!content) return

    wx.setClipboardData({
      data: content,
      success: () => {
        wx.showToast({ title: '已复制', icon: 'success', duration: 1500 })
      }
    })
  },

  onSessionLongPress(e) {
    const session = e.currentTarget.dataset.session
    if (!session) return

    const pinLabel = session.isPinned ? '取消置顶' : '置顶'

    wx.showActionSheet({
      itemList: [pinLabel, '删除会话'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.pinSession(session)
        } else if (res.tapIndex === 1) {
          this.deleteSession(session)
        }
      }
    })
  },

  pinSession(session) {
    const pinnedIds = wx.getStorageSync(PINNED_KEY) || []
    const otherOpenid = session.otherOpenid

    if (session.isPinned) {
      const idx = pinnedIds.indexOf(otherOpenid)
      if (idx > -1) pinnedIds.splice(idx, 1)
      wx.showToast({ title: '已取消置顶', icon: 'none', duration: 1500 })
    } else {
      pinnedIds.push(otherOpenid)
      wx.showToast({ title: '已置顶', icon: 'none', duration: 1500 })
    }

    wx.setStorageSync(PINNED_KEY, pinnedIds)
    this.loadSessions()
  },

  deleteSession(session) {
    wx.showModal({
      title: '删除会话',
      content: '确定删除该会话？',
      success: (res) => {
        if (res.confirm) {
          const deletedMap = wx.getStorageSync(DELETED_KEY) || {}
          deletedMap[session.otherOpenid] = true
          wx.setStorageSync(DELETED_KEY, deletedMap)

          const pinnedIds = wx.getStorageSync(PINNED_KEY) || []
          const idx = pinnedIds.indexOf(session.otherOpenid)
          if (idx > -1) {
            pinnedIds.splice(idx, 1)
            wx.setStorageSync(PINNED_KEY, pinnedIds)
          }

          this.loadSessions()
          wx.showToast({ title: '已删除', icon: 'none', duration: 1500 })
        }
      }
    })
  },

  async enterChat(e) {
    const session = e.currentTarget.dataset.session
    this.stopWatch()

    this.setData({
      targetOpenid: session.otherOpenid,
      targetName: session.goodsName || session.otherName,
      targetAvatar: '',
      goodsId: session.goodsId || '',
      goodsName: session.goodsName || '',
      goodsCover: session.goodsCover || '',
      goodsPrice: '',
      goodsCondition: '',
      messages: [],
      showQuickReply: false
    })

    await this.markAsRead(session.otherOpenid)
    this.loadGoodsCardInfo()
    this.loadMessages()
    this.startWatch()
    this.loadSessionsSilent()
  },

  async loadSessionsSilent() {
    const openid = app.globalData.openid
    if (!openid) return

    try {
      const res = await db.collection('messages')
        .where(_.or([{ from: openid }, { to: openid }]))
        .orderBy('createTime', 'desc')
        .limit(200)
        .get()

      let totalUnread = 0
      const otherMap = {}

      res.data.forEach(msg => {
        if (msg.to === openid && !msg.isRead) {
          const otherOpenid = msg.from
          if (!otherMap[otherOpenid]) {
            otherMap[otherOpenid] = true
            totalUnread++
          }
        }
      })

      this.setData({ totalUnread })
      this.updateBadge()
    } catch (err) {
      // silent
    }
  },

  backToList() {
    this.stopWatch()
    this.setData({
      targetOpenid: '', messages: [], goodsId: '', goodsName: '', goodsCover: '',
      goodsPrice: '', goodsCondition: '',
      showQuickReply: false
    })
    this.loadSessions()
  },

  goToGoods(e) {
    const goodsId = e.currentTarget.dataset.goodsId
    if (goodsId) {
      wx.navigateTo({ url: `/pages/goods/goods?id=${goodsId}` })
    }
  },

  goToIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})