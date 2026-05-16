const DEFAULT_COVER = '/images/default-cover.png'

function fixCloudPath(fileID) {
  if (!fileID) return ''
  if (fileID.startsWith('cloud:///')) {
    return fileID.replace('cloud:///', 'cloud://')
  }
  return fileID
}

function isCloudFileID(path) {
  return path && path.startsWith('cloud://')
}

function isHttpUrl(path) {
  return path && (path.startsWith('http://') || path.startsWith('https://'))
}

async function convertCloudImages(goodsList) {
  const fileIDs = []
  const indexMap = []

  goodsList.forEach((goods, i) => {
    if (goods.cover && isCloudFileID(goods.cover)) {
      const fixed = fixCloudPath(goods.cover)
      fileIDs.push(fixed)
      indexMap.push(i)
    }
  })

  if (fileIDs.length === 0) {
    goodsList.forEach(g => { if (!g.cover) g.cover = DEFAULT_COVER })
    return goodsList
  }

  try {
    const result = await wx.cloud.getTempFileURL({ fileList: fileIDs })
    const fileMap = {}
    result.fileList.forEach(item => {
      fileMap[item.fileID] = item.tempFileURL
    })

    indexMap.forEach((goodsIndex, i) => {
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
    if (isCloudFileID(img)) {
      cloudFiles.push(fixCloudPath(img))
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
    const result = await wx.cloud.getTempFileURL({ fileList: cloudFiles })
    const fileMap = {}
    result.fileList.forEach(item => {
      fileMap[item.fileID] = item.tempFileURL
    })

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
    const result = await wx.cloud.getTempFileURL({ fileList: [fixed] })
    return result.fileList[0]?.tempFileURL || DEFAULT_COVER
  } catch (err) {
    console.error('转换图片失败:', err)
    return DEFAULT_COVER
  }
}

function batchConvertCloudCovers(coverList) {
  if (!coverList || coverList.length === 0) return Promise.resolve({})

  const fixedList = coverList.map(fixCloudPath)

  return wx.cloud.getTempFileURL({ fileList: fixedList })
    .then(result => {
      const fileMap = {}
      result.fileList.forEach(item => {
        fileMap[item.fileID] = item.tempFileURL
      })
      return fileMap
    })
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
  fixCloudPath,
  isCloudFileID,
  isHttpUrl,
  convertCloudImages,
  convertCloudImageArray,
  convertSingleCloudImage,
  batchConvertCloudCovers,
  isValidImagePath
}