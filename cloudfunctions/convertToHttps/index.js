// 云函数：批量将 cloud:// FileID 转换为 https 链接
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    console.log('开始批量转换图片链接为 https...')
    
    // 获取所有商品
    const goodsRes = await db.collection('goods').get()
    const goodsList = goodsRes.data
    
    console.log(`共找到 ${goodsList.length} 个商品`)
    
    let successCount = 0
    let failCount = 0
    let skipCount = 0
    
    // 批量转换
    for (let goods of goodsList) {
      const updates = {}
      let needUpdate = false
      
      // 转换封面
      if (goods.cover && goods.cover.startsWith('cloud://')) {
        try {
          // 使用 getTempFileURL 获取临时 https 链接
          const result = await cloud.getTempFileURL({
            fileList: [goods.cover]
          })
          
          if (result.fileList[0].tempFileURL) {
            updates.cover = result.fileList[0].tempFileURL
            needUpdate = true
            console.log(`商品 ${goods.name}: 封面转换成功`)
          }
        } catch (err) {
          console.error(`商品 ${goods.name}: 封面转换失败`, err)
        }
      } else if (goods.cover && goods.cover.startsWith('https://')) {
        skipCount++
      }
      
      // 转换图片列表
      if (goods.images && Array.isArray(goods.images)) {
        const httpsImages = []
        let hasChange = false
        
        for (let img of goods.images) {
          if (img && img.startsWith('cloud://')) {
            try {
              const result = await cloud.getTempFileURL({
                fileList: [img]
              })
              
              if (result.fileList[0].tempFileURL) {
                httpsImages.push(result.fileList[0].tempFileURL)
                hasChange = true
              } else {
                httpsImages.push(img)
              }
            } catch (err) {
              httpsImages.push(img)
            }
          } else {
            httpsImages.push(img)
          }
        }
        
        if (hasChange) {
          updates.images = httpsImages
          needUpdate = true
        }
      }
      
      // 执行更新
      if (needUpdate) {
        try {
          await db.collection('goods').doc(goods._id).update({
            data: updates
          })
          successCount++
        } catch (err) {
          console.error(`更新商品 ${goods._id} 失败:`, err)
          failCount++
        }
      }
    }
    
    console.log(`转换完成: 成功 ${successCount} 个, 失败 ${failCount} 个, 跳过(已是https) ${skipCount} 个`)
    
    return {
      success: true,
      message: `批量转换完成`,
      total: goodsList.length,
      successCount,
      failCount,
      skipCount
    }
    
  } catch (err) {
    console.error('批量转换失败:', err)
    return {
      success: false,
      message: err.message
    }
  }
}
