const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const { isbn } = event

  if (!isbn) {
    return { success: false, message: '缺少ISBN参数' }
  }

  try {
    const https = require('https')

    const bookData = await new Promise((resolve, reject) => {
      const url = `https://api.douban.com/v2/book/isbn/${isbn}`
      https.get(url, (res) => {
        let body = ''
        res.on('data', (chunk) => { body += chunk })
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body)
            resolve({
              title: parsed.title || '',
              subtitle: parsed.subtitle || '',
              summary: (parsed.summary || '').slice(0, 200),
              author: (parsed.author || []).join('、'),
              publisher: parsed.publisher || '',
              pubdate: parsed.pubdate || '',
              price: parsed.price || ''
            })
          } catch (e) {
            reject(new Error('解析图书数据失败'))
          }
        })
      }).on('error', (err) => {
        reject(err)
      })
    })

    return { success: true, data: bookData }
  } catch (err) {
    console.error('查询ISBN失败:', err)

    try {
      const bookData = await new Promise((resolve, reject) => {
        const https = require('https')
        const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`
        https.get(url, (res) => {
          let body = ''
          res.on('data', (chunk) => { body += chunk })
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body)
              const key = `ISBN:${isbn}`
              if (parsed[key]) {
                const info = parsed[key]
                resolve({
                  title: info.title || '',
                  subtitle: info.subtitle || '',
                  summary: '',
                  author: (info.authors || []).map(a => a.name).join('、'),
                  publisher: (info.publishers || []).map(p => p.name).join('、'),
                  pubdate: info.publish_date || '',
                  price: ''
                })
              } else {
                reject(new Error('未找到图书'))
              }
            } catch (e) {
              reject(new Error('解析图书数据失败'))
            }
          })
        }).on('error', (err) => {
          reject(err)
        })
      })

      return { success: true, data: bookData }
    } catch (fallbackErr) {
      console.error('备用API也失败:', fallbackErr)
      return { success: false, message: '未找到该ISBN对应的图书信息' }
    }
  }
}