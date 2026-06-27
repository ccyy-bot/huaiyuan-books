/**
 * 骨架屏工具
 * 提供可复用的骨架加载样式
 */
const SKELETON_TYPES = {
  RECT: 'rect',
  CIRCLE: 'circle',
  TEXT: 'text'
}

/**
 * 生成骨架屏配置
 * @param {number} count
 * @returns {object[]}
 */
function generateSkeletonCards(count = 4) {
  return Array.from({ length: count }, (_, i) => ({
    id: `skeleton-${i}`,
    index: i
  }))
}

module.exports = { SKELETON_TYPES, generateSkeletonCards }
