/**
 * 图片压缩工具
 * 在前端对图片进行缩放+压缩, 降低云存储成本与加载时间
 */
const MAX_WIDTH = 800
const MAX_HEIGHT = 800
const QUALITY = 0.75

/**
 * 压缩单张图片
 * @param {string} src - 临时路径或云文件ID
 * @param {object} options
 * @returns {Promise<string>} 压缩后的临时路径
 */
function compressImage(src, options = {}) {
  const maxWidth = options.maxWidth || MAX_WIDTH
  const maxHeight = options.maxHeight || MAX_HEIGHT
  const quality = options.quality || QUALITY

  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src,
      success: (info) => {
        // 小图直接返回, 不做压缩
        if (info.width <= maxWidth && info.height <= maxHeight) {
          return resolve(src)
        }

        const canvasId = 'compress-canvas'
        const ctx = wx.createCanvasContext(canvasId)

        let drawWidth = info.width
        let drawHeight = info.height

        if (drawWidth > maxWidth) {
          drawHeight = (maxWidth / drawWidth) * drawHeight
          drawWidth = maxWidth
        }
        if (drawHeight > maxHeight) {
          drawWidth = (maxHeight / drawHeight) * drawWidth
          drawHeight = maxHeight
        }

        ctx.clearRect(0, 0, drawWidth, drawHeight)
        ctx.drawImage(src, 0, 0, drawWidth, drawHeight)
        ctx.draw(false, () => {
          wx.canvasToTempFilePath({
            canvasId,
            x: 0,
            y: 0,
            width: drawWidth,
            height: drawHeight,
            destWidth: drawWidth,
            destHeight: drawHeight,
            quality,
            fileType: 'jpg',
            success: (res) => resolve(res.tempFilePath),
            fail: () => resolve(src)
          })
        })
      },
      fail: () => resolve(src)
    })
  })
}

/**
 * 批量压缩图片
 * @param {string[]} paths
 * @returns {Promise<string[]>}
 */
async function compressImages(paths) {
  const results = []
  for (const path of paths) {
    const compressed = await compressImage(path)
    results.push(compressed)
  }
  return results
}

module.exports = { compressImage, compressImages }
