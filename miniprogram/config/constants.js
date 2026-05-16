const GOODS_STATUS = {
  ONSALE: 'onsale',
  SOLD: 'sold',
  REMOVED: 'removed'
}

const CONDITIONS = [
  { label: '全新', percent: 100, desc: '全新未拆封' },
  { label: '几乎全新', percent: 90, desc: '仅拆封，无使用痕迹' },
  { label: '有少量笔记', percent: 70, desc: '有少量笔记或划线' },
  { label: '有折痕/瑕疵', percent: 50, desc: '封面或内页有折痕' }
]

const CONDITION_LABELS = CONDITIONS.map(c => c.label)

function getConditionInfo(label) {
  const trimmed = (label || '').trim()
  return CONDITIONS.find(c => c.label === trimmed) || { label: trimmed, percent: 100, desc: '' }
}

const CATEGORIES = ['教材教辅', '课外读物', '考研考证', '讲义资料', '其他']

const COLLEGES = [
  '马克思主义学院',
  '法学与公共管理学院',
  '教育科学学院（少数民族预科教学部）',
  '体育与健康学院',
  '文学与新闻传播学院',
  '外国语学院',
  '数学与计算科学学院',
  '物电与智能制造学院',
  '化学与材料工程学院',
  '生物与食品工程学院',
  '计算机与人工智能学院（软件学院）',
  '音乐舞蹈学院',
  '美术与设计艺术学院',
  '商学院'
]

const WEST_CAMPUS_COLLEGES = [
  '体育与健康学院',
  '化学与材料工程学院',
  '生物与食品工程学院',
  '音乐舞蹈学院',
  '美术与设计艺术学院'
]

const GRADES = ['2020级', '2021级', '2022级', '2023级', '2024级', '2025级']

const MAJORS = [
  '计算机科学与技术', '软件工程', '网络工程', '信息管理与信息系统',
  '电子商务', '工商管理', '市场营销', '会计学', '金融学',
  '汉语言文学', '英语', '法学', '数学与应用数学',
  '物理学', '化学', '其他'
]

const PAGE_SIZE = 10
const DOUBLE_TAP_THRESHOLD = 300
const MAX_HISTORY = 50
const MAX_IMAGE_COUNT = 9

const CLOUD_ENV = 'cloud1-7g7c1cll2fadb3bc'

module.exports = {
  GOODS_STATUS,
  CONDITIONS,
  CONDITION_LABELS,
  getConditionInfo,
  CATEGORIES,
  COLLEGES,
  WEST_CAMPUS_COLLEGES,
  GRADES,
  MAJORS,
  PAGE_SIZE,
  DOUBLE_TAP_THRESHOLD,
  MAX_HISTORY,
  MAX_IMAGE_COUNT,
  CLOUD_ENV
}