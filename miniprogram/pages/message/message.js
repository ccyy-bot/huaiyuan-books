const app = getApp()
const db = wx.cloud.database()
const _ = db.command

Page({
  data: {
    targetOpenid: '',
    targetName: '',
    targetAvatar: '',
    myOpenid: '',
    myAvatar: '',
    sessions: [],
    messages: [],
    inputMsg: ''
  },

  onLoad(options) {
    this.setData({ myOpenid: app.globalData.openid })
    if (options.targetOpenid) {
      this.setData({
        targetOpenid: options.targetOpenid,
        targetName: options.goodsName || '卖家',
        targetAvatar: ''
      })
      this.loadMessages()
      this.startWatch()
    } else {
      this.loadSessions()
    }
  },

  onShow() {
    if (this.data.targetOpenid) {
      this.loadMessages()
    } else {
      this.loadSessions()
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
        onChange: (snapshot) => {
          this.setData({
            messages: snapshot.docs.map(msg => ({
              ...msg,
              senderId: msg.from
            }))
          })
        },
        onError: (err) => {
          console.error('消息监听失败:', err)
        }
      })
  },

  async loadSessions() {
    const openid = app.globalData.openid
    if (!openid) {
      this.setData({ sessions: [] })
      return
    }

    try {
      const res = await db.collection('messages')
        .where(_.or([
          { from: openid },
          { to: openid }
        ]))
        .orderBy('createTime', 'desc')
        .get()

      const sessionMap = {}
      res.data.forEach(msg => {
        const otherOpenid = msg.from === openid ? msg.to : msg.from
        if (!sessionMap[otherOpenid] || msg.createTime > sessionMap[otherOpenid].createTime) {
          sessionMap[otherOpenid] = {
            sessionId: otherOpenid,
            otherOpenid: otherOpenid,
            otherName: this.getOtherName(msg),
            lastMsg: msg.content.length > 20 ? msg.content.substring(0, 20) + '...' : msg.content,
            lastTime: this.formatTime(msg.createTime),
            unreadCount: 0,
            goodsName: msg.goodsName || ''
          }
        }
      })

      this.setData({ sessions: Object.values(sessionMap) })
    } catch (err) {
      console.error(err)
      this.setData({ sessions: [] })
    }
  },

  getOtherName(msg) {
    const openid = app.globalData.openid
    if (msg.from === openid) {
      return msg.toName || '对方'
    }
    return msg.fromName || '对方'
  },

  formatTime(date) {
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

      this.setData({
        messages: res.data.map(msg => ({
          ...msg,
          senderId: msg.from
        }))
      })
    } catch (err) {
      console.error(err)
    }
  },

  onInputMsg(e) {
    this.setData({ inputMsg: e.detail.value })
  },

  async sendMsg() {
    const { inputMsg, targetOpenid, myOpenid, targetName } = this.data
    if (!inputMsg.trim()) return

    const userInfo = app.globalData.userInfo
    const msg = {
      from: myOpenid,
      to: targetOpenid,
      content: inputMsg.trim(),
      createTime: db.serverDate(),
      fromName: userInfo.nickName || '怀院同学',
      toName: targetName
    }

    try {
      await db.collection('messages').add({ data: msg })
      this.setData({ inputMsg: '' })
    } catch (err) {
      console.error(err)
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  },

  backToList() {
    this.stopWatch()
    this.setData({ targetOpenid: '', messages: [] })
    this.loadSessions()
  },

  enterChat(e) {
    const session = e.currentTarget.dataset.session
    this.setData({
      targetOpenid: session.otherOpenid,
      targetName: session.goodsName || session.otherName,
      messages: []
    })
    this.loadMessages()
    this.startWatch()
  },

  goToIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})