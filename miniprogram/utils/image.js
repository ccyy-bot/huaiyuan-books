const { CLOUD_ENV } = require('../config/constants')

const DEFAULT_COVER = '/images/default-cover.png'
const MAX_BATCH = 50 // getTempFileURL 单次上限

function fixCloudPath(fileID) {
  if (!fileID) return ''

  // 统一规范为 cloud:// 双斜杠格式 (去掉云环境ID前的多余斜杠)
  if (fileID.startsWith('cloud:///')) {
    fileID = fileID.replace('cloud:///', 'cloud://')
  }
  if (!fileID.startsWith('cloud://')) return fileID

  // 修正云环境 ID 不匹配问题
  // fileID 格式: cloud://{envId}.{instanceId}/{filePath}
  // 将 envId 部分替换为当前正确的云环境 ID
  const afterProtocol = fileID.slice('cloud://'.length)
  const dotIndex = afterProtocol.indexOf('.')
  if (dotIndex > -1) {
    const rest = afterProtocol.slice(dotIndex) // .{instanceId}/{filePath}
    const oldEnvId = afterProtocol.slice(0, dotIndex)
    if (oldEnvId !== CLOUD_ENV) {
      return 'cloud://' + CLOUD_ENV + rest
    }
  }
  return fileID
}

function isCloudFileID(path) {
  return path && path.startsWith('cloud://')
}

function isHttpUrl(path) {
  return path && (path.startsWith('http://') || path.startsWith('https://'))
}

// 将 tcb.qcloud.la 的 HTTPS 链接还原为 cloud:// fileID
function httpsToFileID(url) {
  if (!url || !url.includes('tcb.qcloud.la')) return null
  // 格式: https://{instanceId}.tcb.qcloud.la/{filePath}?sign=...
  var host = url.split('//')[1].split('/')[0].split('.')[0] // 取子域名
  var path = url.split('tcb.qcloud.la')[1].split('?')[0]    // /goods/xxx/0.jpg
  return 'cloud://' + host + '.' + host + path
}

/**
 * 通过云函数将旧环境图片迁移到当前环境，返回可访问的临时链接
 * 返回 { fileID → tempUrl } 映射表
 */
async function getTempFileURLInBatches(fileList) {
  if (!fileList || fileList.length === 0) return {}

  const allFileMap = {}
  // 每次最多 3 个，每个文件需4步操作（取URL→下载→上传→取新URL）
  const BATCH_SIZE = 3
  const batches = []

  for (let i = 0; i < fileList.length; i += BATCH_SIZE) {
    batches.push(fileList.slice(i, i + BATCH_SIZE))
  }

  for (const batch of batches) {
    try {
      const res = await wx.cloud.callFunction({
        name: 'setFilePublic',
        data: { fileIDs: batch }
      })

      if (res.result && res.result.success && res.result.images) {
        res.result.images.forEach(function (item) {
          if (item.success && item.url) {
            allFileMap[item.fileID] = item.url
          }
        })
      }
    } catch (err) {
      console.error('图片迁移云函数调用失败:', err)
    }
  }

  return allFileMap
}

async function convertCloudImages(goodsList) {
  const fileIDs = []
  const indexMap = []

  goodsList.forEach((goods, i) => {
    var fileID = null
    if (goods.cover && isCloudFileID(goods.cover)) {
      fileID = fixCloudPath(goods.cover)
    } else if (goods.cover && goods.cover.includes('tcb.qcloud.la')) {
      // 数据库中存的是过期 HTTPS 链接，还原为 cloud:// 格式
      fileID = httpsToFileID(goods.cover)
    }
    if (fileID) {
      fileIDs.push(fileID)
      indexMap.push(i)
    }
  })

  if (fileIDs.length === 0) {
    goodsList.forEach(g => { if (!g.cover) g.cover = DEFAULT_COVER })
    return goodsList
  }

  try {
    const fileMap = await getTempFileURLInBatches(fileIDs)

    indexMap.forEach((goodsIndex, i) => {
      // 用规范化后的 key 查找
      goodsList[goodsIndex].cover = fileMap[fileIDs[i]] || DEFAULT_COVER
    })
  } catch (err) {
    console.error('批量转换图片失败:', err)
    indexMap.forEach(i => { goodsList[i].cover = DEFAULT_COVER })
  }

  goodsList.forEach(g => { if (!g.cover) g.cover = DEFAULT_COVER })
  return goodsList
}

async function convertCloudImageArray(imageList) {
  if (!imageList || imageList.length === 0) {
    return ['/images/default-cover.png']
  }

  const cloudFiles = []
  const indexMap = []

  imageList.forEach((img, i) => {
    var fileID = null
    if (isCloudFileID(img)) {
      fileID = fixCloudPath(img)
    } else if (img && img.includes('tcb.qcloud.la')) {
      fileID = httpsToFileID(img)
    }
    if (fileID) {
      cloudFiles.push(fileID)
      indexMap.push(i)
    }
  })

  if (cloudFiles.length === 0) {
    return imageList.map(img => {
      if (!img) return DEFAULT_COVER
      if (isHttpUrl(img)) return img
      return DEFAULT_COVER
    })
  }

  try {
    const fileMap = await getTempFileURLInBatches(cloudFiles)

    const converted = [...imageList]
    indexMap.forEach((imgIndex, i) => {
      converted[imgIndex] = fileMap[cloudFiles[i]] || DEFAULT_COVER
    })

    return converted.map(img => {
      if (!img) return DEFAULT_COVER
      return img
    })
  } catch (err) {
    console.error('批量转换图片数组失败:', err)
    return imageList.map(() => DEFAULT_COVER)
  }
}

async function convertSingleCloudImage(fileID) {
  if (!fileID || !isCloudFileID(fileID)) return DEFAULT_COVER

  const fixed = fixCloudPath(fileID)

  try {
    const fileMap = await getTempFileURLInBatches([fixed])
    return fileMap[fixed] || DEFAULT_COVER
  } catch (err) {
    console.error('转换图片失败:', err)
    return DEFAULT_COVER
  }
}

function batchConvertCloudCovers(coverList) {
  if (!coverList || coverList.length === 0) return Promise.resolve({})

  const fixedList = coverList.map(fixCloudPath)

  return getTempFileURLInBatches(fixedList)
    .catch(err => {
      console.error('批量转换封面失败:', err)
      return {}
    })
}

function isValidImagePath(path) {
  return path && (isCloudFileID(path) || isHttpUrl(path))
}

module.exports = {
  DEFAULT_COVER,
  MAX_BATCH,
  fixCloudPath,
  isCloudFileID,
  isHttpUrl,
  getTempFileURLInBatches,
  convertCloudImages,
  convertCloudImageArray,
  convertSingleCloudImage,
  batchConvertCloudCovers,
  isValidImagePath
}