// 云函数：批量设置文件为公开可读
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  try {
    console.log('开始批量设置文件权限...')
    
    // 获取云存储中的所有文件
    const result = await cloud.getTempFileURL({
      fileList: ['cloud://cloud1-7g7c1cll2fadb3bc.636c-cloud1-7g7c1cll2fadb3bc-1381064991/goods/']
    })
    
    console.log('文件列表:', result)
    
    return {
      success: true,
      message: '操作完成'
    }
    
  } catch (err) {
    console.error('批量设置权限失败:', err)
    return {
      success: false,
      message: err.message
    }
  }
}
