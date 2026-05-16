// 云函数：获取图片临时 URL（绕过权限限制）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  try {
    let { fileID } = event
    
    if (!fileID) {
      return { success: false, message: '缺少 fileID 参数' }
    }
    
    // 修复可能的链接格式问题（cloud:/// 多了一个斜杠）
    if (fileID.startsWith('cloud:///')) {
      fileID = fileID.replace('cloud:///', 'cloud://')
      console.log('修复链接格式:', fileID)
    }
    
    // 使用云函数权限获取临时 URL（云函数有权限访问所有文件）
    const result = await cloud.getTempFileURL({
      fileList: [fileID]
    })
    
    console.log('getTempFileURL 结果:', result)
    
    if (result.fileList[0].tempFileURL) {
      return {
        success: true,
        url: result.fileList[0].tempFileURL
      }
    } else {
      console.error('获取临时 URL 失败:', result.fileList[0].errMsg)
      return { success: false, message: result.fileList[0].errMsg || '获取图片失败' }
    }
    
  } catch (err) {
    console.error('云函数获取图片失败:', err)
    return { success: false, message: err.message }
  }
}
