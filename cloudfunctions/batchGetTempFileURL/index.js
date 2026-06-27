// 云函数：批量获取云存储文件临时 HTTPS 链接
// 服务端 SDK 有更高权限，可访问当前环境下的所有文件
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const { fileIDs = [] } = event

  if (!fileIDs || fileIDs.length === 0) {
    return { success: true, fileMap: {} }
  }

  try {
    const result = await cloud.getTempFileURL({ fileList: fileIDs })

    const fileMap = {}
    result.fileList.forEach(item => {
      if (item.tempFileURL) {
        fileMap[item.fileID] = item.tempFileURL
      }
    })

    return {
      success: true,
      fileMap,
      total: fileIDs.length,
      successCount: Object.keys(fileMap).length
    }
  } catch (err) {
    console.error('批量获取临时链接失败:', err)
    return {
      success: false,
      error: err.message,
      fileMap: {}
    }
  }
}