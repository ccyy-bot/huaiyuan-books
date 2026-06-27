# 怀院二手书 📚

> 怀化学院校园二手书交易平台 — 微信小程序

![微信小程序](https://img.shields.io/badge/平台-微信小程序-6366F1)
![云开发](https://img.shields.io/badge/后端-微信云开发-6366F1)
![License](https://img.shields.io/badge/license-MIT-orange.svg)

## 📖 项目简介

怀院二手书是一个专为怀化学院学生打造的校园二手书交易微信小程序。学生可以在平台上发布、浏览、购买二手教材和书籍，实现校园内的书籍循环利用，既省钱又环保。

## ✨ 功能特性

### 🏠 首页
- 商品瀑布流展示
- **智能推荐**：基于协同过滤的「猜你喜欢」（UserCF + ItemCF 混合推荐）
- 分类筛选（教材教辅、课外读物、考研考证、讲义资料等）
- 关键词搜索
- 骨架屏加载占位
- 商品状态展示（在售、已卖出、已下架）

### 📦 商品详情
- 多图轮播展示
- 价格与原价对比
- 成新旧程度标签
- 卖家信息展示
- 校园认证标识
- 一键收藏功能
- 即时聊天联系卖家

### 📝 发布商品
- 多图上传（图片压缩）
- 商品信息填写
- 成新旧程度选择
- 分类标签、校区选择
- 价格设置

### 💬 消息中心
- 通知系统（系统通知、交易通知）
- 实时聊天功能
- 图片消息发送
- 会话管理

### 👤 个人中心
- 用户信息展示
- 校园认证（身份选择、学院、年级、专业、证件上传）
- 我的发布管理
- 我的收藏管理
- 浏览历史记录
- 商品状态管理（上架、下架、标记已卖出）

## 🛠️ 技术架构

### 前端
- 微信小程序原生开发
- CSS 设计令牌（Design Tokens）主题系统
- 瀑布流布局 / 骨架屏加载
- 靛蓝（Indigo）简约主题配色

### 后端
- 微信云开发
- 云数据库（goods、collects、messages 等集合）
- 云存储（图片存储与迁移）
- 云函数（登录认证、推荐引擎、图片迁移、校园认证等）

### 推荐算法
- **UserCF**（基于用户的协同过滤）：Jaccard 相似度计算用户收藏行为相似度，聚合 Top-K 相似用户的偏好
- **ItemCF**（基于物品的协同过滤）：基于共现用户集合计算物品相似度
- **混合策略**：UserCF 与 ItemCF 各 0.5 权重融合，支持自动回退随机推荐

### 云函数列表
| 云函数 | 功能说明 |
|--------|----------|
| `login` | 用户登录认证 |
| `verifyUser` | 校园身份认证（自动创建 users 集合） |
| `getRecommend` | 混合推荐引擎（UserCF + ItemCF） |
| `updateGoodsStatus` | 更新商品状态 |
| `removeCollect` | 取消收藏 |
| `setFilePublic` | 图片迁移（旧环境 → 当前环境） |
| `batchGetTempFileURL` | 批量获取临时链接 |
| `getImage` | 获取图片资源 |
| `convertToFileID` | 文件ID格式转换 |
| `convertToHttps` | HTTPS链接转换 |

## 📱 页面结构

```
miniprogram/pages/
├── index/          # 首页 — 商品列表 + 猜你喜欢 + 分类筛选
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
    ├── verify/         # 校园认证
    └── wanted/         # 求购
```

## 🎨 设计特色

- 🎯 **主题色**：靛蓝（Indigo #6366F1）简约高级配色，支持亮色/暗色双主题
- 💎 **卡片设计**：圆角卡片配合柔和阴影，提升视觉层次
- 🌊 **瀑布流布局**：商品双列展示，信息展示更丰富
- ✨ **交互反馈**：点击缩放、状态切换动画，提升用户体验
- 💎 **Design Tokens**：CSS 变量统一管理配色，便于主题切换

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
- 西校区

## 🚀 快速开始

### 1. 克隆项目
```bash
git clone https://github.com/ccyy-bot/huaiyuan-books.git
```

### 2. 导入项目
- 下载并安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 选择 `miniprogram` 目录导入

### 3. 配置云开发环境
- 在微信开发者工具中开通云开发
- 创建数据库集合：`goods`、`collects`、`messages`、`notifications`、`conversations`
  - `users` 集合会在首次认证时自动创建
- 设置云存储权限为「所有用户可读」

### 4. 部署云函数
- 将 `cloudfunctions` 目录下所有云函数上传并部署

### 5. 修改环境 ID
- 在 `miniprogram/config/constants.js` 中修改 `CLOUD_ENV` 为你的云开发环境 ID

## 📊 数据库设计

### goods 集合
```javascript
{
  _id: String,
  _openid: String,
  name: String,
  price: Number,
  originPrice: Number,
  cover: String,          // 云存储 fileID
  images: Array,          // 图片 fileID 列表
  category: String,
  condition: String,
  campus: String,
  status: String,         // onsale / sold / removed
  createdAt: Date
}
```

### collects 集合
```javascript
{
  _id: String,
  _openid: String,
  goodsId: String,
  goodsName: String,
  goodsPrice: Number,
  goodsCover: String,
  createdAt: Date
}
```

### users 集合（首次认证时自动创建）
```javascript
{
  _id: String,
  _openid: String,
  name: String,
  studentId: String,
  college: String,
  grade: String,
  major: String,
  campus: String,
  identity: String,       // 学生 / 教职工
  isVerified: Boolean,
  verifiedAt: Date
}
```

## 📝 更新日志

### v1.2.0
- ✨ 新增智能推荐「猜你喜欢」（UserCF + ItemCF 混合协同过滤）
- ✨ 新增图片迁移功能（旧环境图片自动适配新环境）
- ✨ 新增骨架屏加载占位
- 🎨 主题色更换为靛蓝（Indigo）简约高级配色
- 🎨 猜你喜欢改为小卡片 UI
- 🎨 优化首页布局（猜你喜欢 → 分类 → 商品列表）
- 🐛 修复校园认证白屏问题
- 🐛 修复图片 403 权限问题
- 🐛 修复 users 集合不存在导致超时
- 🧹 移除暗色模式开关和修复图片权限入口

### v1.1.0
- ✨ 新增消息中心功能
- ✨ 新增实时聊天功能
- ✨ 新增图片消息发送
- ✨ 新增会话管理功能
- 🎨 优化UI界面设计

### v1.0.0
- 🎉 项目初始版本发布
- ✨ 完成基础交易功能
- ✨ 完成校园认证系统
- ✨ 完成商品发布功能

## 📄 许可证

本项目采用 MIT 许可证

---

**让书籍流转，让知识传递** 📚

Made with ❤️ for 怀化学院