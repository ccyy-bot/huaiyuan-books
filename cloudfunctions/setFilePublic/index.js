// 云函数：将旧环境图片迁移到当前环境并返回可访问链接
// 步骤：getTempFileURL → HTTPS下载 → uploadFile(当前环境) → getTempFileURL → 返回新链接
const cloud = require('wx-server-sdk')
const https = require('https')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 通过 HTTPS 下载图片
function httpDownload(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error('HTTP ' + res.statusCode))
        return
      }
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => resolve(Buffer.concat(chunks)))
    }).on('error', reject)
  })
}

exports.main = async (event, context) => {
  const { fileIDs = [] } = event

  if (!fileIDs || fileIDs.length === 0) {
    return { success: true, images: [] }
  }

  const results = []

  for (const fileID of fileIDs) {
    try {
      // 第一步：获取旧文件的临时 HTTPS 链接
      const tempRes = await cloud.getTempFileURL({ fileList: [fileID] })
      const tempUrl = tempRes.fileList[0] && tempRes.fileList[0].tempFileURL

      if (!tempUrl) {
        results.push({ fileID, success: false, error: 'getTempFileURL 返回空' })
        continue
      }

      // 第二步：下载旧文件内容
      const buf = await httpDownload(tempUrl)

      // 第三步：重新上传到当前环境（管理员权限，自动可访问）
      const ext = fileID.endsWith('.png') ? '.png' :
                  fileID.endsWith('.gif') ? '.gif' :
                  fileID.endsWith('.webp') ? '.webp' : '.jpg'
      const uploadRes = await cloud.uploadFile({
        cloudPath: 'migrated/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + ext,
        fileContent: buf
      })

      // 第四步：获取新文件的临时链接
      const newTempRes = await cloud.getTempFileURL({ fileList: [uploadRes.fileID] })
      const newUrl = newTempRes.fileList[0] && newTempRes.fileList[0].tempFileURL

      results.push({
        fileID,
        success: true,
        newFileID: uploadRes.fileID,
        url: newUrl || ''
      })
    } catch (err) {
      console.error('处理失败:', fileID, err.message)
      results.push({ fileID, success: false, error: err.message })
    }
  }

  return { success: true, images: results }
}