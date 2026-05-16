Page({
  goToBook() {
    wx.navigateTo({
      url: '/pages/publish/publish?type=book'
    })
  },

  goToNotes() {
    wx.navigateTo({
      url: '/pages/publish/publish?type=notes'
    })
  }
})