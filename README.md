# 怀院二手书 📚

> 怀化学院校园二手书交易平台 - 微信小程序

![微信小程序](https://img.shields.io/badge/平台-微信小程序-green.svg)
![云开发](https://img.shields.io/badge/后端-微信云开发-blue.svg)
![License](https://img.shields.io/badge/license-MIT-orange.svg)

## 📖 项目简介

怀院二手书是一个专为怀化学院学生打造的二手书交易微信小程序平台。学生可以在平台上发布、浏览、购买二手教材和书籍，实现校园内的书籍循环利用，既省钱又环保。

## ✨ 功能特性

### 🏠 首页
- 商品瀑布流展示
- 分类筛选（教材教辅、课外读物、考研考证、讲义资料等）
- 关键词搜索
- 商品状态展示（在售、已卖出、已下架）
- 成新旧程度标签

### 📦 商品详情
- 多图轮播展示
- 价格与原价对比
- 成新旧程度说明
- 卖家信息展示
- 校园认证标识
- 一键收藏功能
- 即时聊天联系卖家

### 📝 发布商品
- 多图上传（最多9张）
- 商品信息填写
- 成新旧程度选择
- 分类标签
- 价格设置
- 可议价开关

### 💬 消息中心
- 通知系统（系统通知、交易通知）
- 实时聊天功能
- 图片消息发送
- 快捷回复
- 商品卡片分享
- 消息长按复制
- 会话管理（删除、置顶）

### 👤 个人中心
- 用户信息展示
- 校园认证（学院、年级、专业）
- 我的发布管理
- 我的收藏管理
- 浏览历史记录
- 商品状态管理（上架、下架、标记已卖出）

## 🛠️ 技术架构

### 前端
- 微信小程序原生开发
- 自定义组件封装
- 瀑布流布局
- 响应式设计

### 后端
- 微信云开发
- 云数据库（用户、商品、消息、通知等集合）
- 云存储（图片存储）
- 云函数（登录认证、商品状态更新、校园认证等）

### 云函数列表
| 云函数 | 功能说明 |
|--------|----------|
| `login` | 用户登录认证 |
| `verifyUser` | 校园身份认证 |
| `updateGoodsStatus` | 更新商品状态 |
| `removeCollect` | 取消收藏 |
| `setFilePublic` | 设置文件公开权限 |
| `getImage` | 获取图片资源 |
| `convertToFileID` | 文件ID转换 |
| `convertToHttps` | HTTPS链接转换 |

## 📱 页面结构

```
miniprogram/pages/
├── index/          # 首页 - 商品列表
├── goods/          # 商品详情页
├── publish/        # 发布相关
│   ├── entry/      # 发布入口页
│   └── publish/    # 商品发布页
├── message/        # 消息中心
└── user/           # 用户中心
    ├── user/       # 个人主页
    ├── publish-list/   # 我的发布
    ├── collect-list/   # 我的收藏
    ├── history/        # 浏览历史
    └── verify/         # 校园认证
```

## 🎨 设计特色

- 🎯 **主题色**：采用清新绿色（#2E8B57）作为主色调，体现环保理念
- 💎 **卡片设计**：圆角卡片配合柔和阴影，提升视觉层次
- 🌊 **瀑布流布局**：商品双列展示，信息展示更丰富
- ✨ **交互反馈**：点击缩放、状态切换动画，提升用户体验

## 🏫 校园特色

### 支持学院
- 马克思主义学院
- 法学与公共管理学院
- 教育科学学院（少数民族预科教学部）
- 体育与健康学院
- 文学与新闻传播学院
- 外国语学院
- 数学与计算科学学院
- 物电与智能制造学院
- 化学与材料工程学院
- 生物与食品工程学院
- 计算机与人工智能学院（软件学院）
- 音乐舞蹈学院
- 美术与设计艺术学院
- 商学院

### 校区区分
- 东校区
- 西校区（体育与健康学院、化学与材料工程学院、生物与食品工程学院、音乐舞蹈学院、美术与设计艺术学院）

## 🚀 快速开始

### 1. 克隆项目
```bash
git clone https://github.com/yourusername/huaiyuan-books.git
```

### 2. 导入项目
- 下载并安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 导入项目目录 `miniprogram`

### 3. 配置云开发环境
- 在微信开发者工具中开通云开发
- 创建以下数据库集合：
  - `users` - 用户信息
  - `goods` - 商品信息
  - `messages` - 聊天消息
  - `notifications` - 系统通知
  - `conversations` - 会话列表
  - `collects` - 收藏记录
  - `history` - 浏览历史

### 4. 上传云函数
- 将 `cloudfunctions` 目录下的云函数上传部署

### 5. 修改配置
- 在 `miniprogram/config/constants.js` 中修改 `CLOUD_ENV` 为你的云开发环境ID

## 📊 数据库设计

### users 集合
```javascript
{
  _id: String,
  _openid: String,        // 用户唯一标识
  nickName: String,       // 昵称
  avatarUrl: String,      // 头像
  college: String,        // 学院
  grade: String,          // 年级
  major: String,          // 专业
  campus: String,         // 校区（东校区/西校区）
  isVerified: Boolean,    // 是否认证
  verifyImage: String,    // 认证图片
  createdAt: Date
}
```

### goods 集合
```javascript
{
  _id: String,
  _openid: String,
  name: String,           // 商品名称
  description: String,    // 商品描述
  price: Number,          // 价格
  originPrice: Number,    // 原价
  images: Array,          // 图片列表
  cover: String,          // 封面图
  category: String,       // 分类
  condition: String,      // 成新旧程度
  canNegotiate: Boolean,  // 可议价
  status: String,         // 状态（onsale/sold/removed）
  viewCount: Number,      // 浏览次数
  collectCount: Number,   // 收藏次数
  createdAt: Date,
  updatedAt: Date
}
```

## 📝 更新日志

### v1.1.0
- ✨ 新增消息中心功能
- ✨ 新增实时聊天功能
- ✨ 新增图片消息发送
- ✨ 新增快捷回复功能
- ✨ 新增商品卡片分享
- ✨ 新增会话管理功能
- 🎨 优化UI界面设计
- 🐛 修复已知问题

### v1.0.0
- 🎉 项目初始版本发布
- ✨ 完成基础交易功能
- ✨ 完成校园认证系统
- ✨ 完成商品发布功能
- ✨ 完成收藏与历史功能

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request 来帮助改进项目！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 提交 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 🙏 致谢

- 感谢微信小程序团队提供的开发平台
- 感谢所有为校园环保事业做出贡献的同学

---

**让书籍流转，让知识传递** 📚💚

Made with ❤️ for 怀化学院