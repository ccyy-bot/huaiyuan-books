async function callCloud(name, data = {}, options = {}) {
  const { showLoading = true, loadingText = '加载中', errorMsg = '操作失败' } = options

  if (showLoading) {
    wx.showLoading({ title: loadingText, mask: true })
  }

  try {
    const res = await wx.cloud.callFunction({ name, data })
    if (!res.result.success) {
      wx.showToast({ title: res.result.message || errorMsg, icon: 'none' })
    }
    return res.result
  } catch (err) {
    console.error(`云函数 ${name} 调用失败:`, err)
    wx.showToast({ title: errorMsg, icon: 'none' })
    throw err
  } finally {
    if (showLoading) {
      wx.hideLoading()
    }
  }
}

async function dbQuery(collection, queryFn, options = {}) {
  const { showLoading = true, loadingText = '加载中', errorMsg = '加载失败' } = options

  if (showLoading) {
    wx.showLoading({ title: loadingText, mask: true })
  }

  try {
    const res = await queryFn()
    return res
  } catch (err) {
    console.error(`数据库查询失败 [${collection}]:`, err)
    wx.showToast({ title: errorMsg, icon: 'none' })
    throw err
  } finally {
    if (showLoading) {
      wx.hideLoading()
    }
  }
}

module.exports = { callCloud, dbQuery }