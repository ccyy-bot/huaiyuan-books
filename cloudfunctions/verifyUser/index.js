const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { formData, identity } = event

  if (!formData || !formData.college || !formData.name || !formData.idNumber) {
    return { success: false, message: '请完善认证信息' }
  }

  try {
    const usersCollection = db.collection('users')

    const existRes = await usersCollection.where({
      _openid: wxContext.OPENID
    }).get()

    const userData = {
      college: formData.college,
      name: formData.name,
      studentId: formData.idNumber,
      grade: formData.grade || '',
      major: formData.major || '',
      campus: formData.campus || '',
      identity: identity === 'student' ? '学生' : '教职工',
      isVerified: true,
      verifiedAt: db.serverDate(),
      updatedAt: db.serverDate()
    }

    if (existRes.data.length > 0) {
      await usersCollection.doc(existRes.data[0]._id).update({
        data: userData
      })
    } else {
      await usersCollection.add({
        data: {
          _openid: wxContext.OPENID,
          ...userData
        }
      })
    }

    return {
      success: true,
      message: '认证成功',
      userData
    }
  } catch (err) {
    console.error('认证失败:', err)
    return { success: false, message: err.message || '认证失败' }
  }
}