const fs = require('fs');

// PNG文件生成函数
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type);
  const crcData = Buffer.concat([typeBuffer, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcData));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

// 创建40x40的箭头图标
const width = 40;
const height = 40;
const channels = 4;
const rawData = [];

// 透明背景
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    rawData.push(0, 0, 0, 0);
  }
}

// 绘制箭头（黑色，半透明背景）
function drawPixel(x, y, r, g, b, a) {
  if (x >= 0 && x < width && y >= 0 && y < height) {
    const idx = (y * width + x) * 4;
    rawData[idx] = r;
    rawData[idx + 1] = g;
    rawData[idx + 2] = b;
    rawData[idx + 3] = a;
  }
}

// 绘制弯曲箭头
const arrowColor = [102, 102, 102]; // #666666
const size = 6;

// 上方弧线
for (let i = 0; i <= 90; i += 5) {
  const angle = (i * Math.PI) / 180;
  const x = 32 - 20 * Math.cos(angle);
  const y = 8 + 20 * Math.sin(angle);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      drawPixel(Math.round(x + dx), Math.round(y + dy), ...arrowColor, 255);
    }
  }
}

// 下方弧线
for (let i = 0; i <= 90; i += 5) {
  const angle = (i * Math.PI) / 180;
  const x = 32 - 24 * Math.cos(angle);
  const y = 14 + 24 * Math.sin(angle);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      drawPixel(Math.round(x + dx), Math.round(y + dy), ...arrowColor, 255);
    }
  }
}

// 压缩原始数据
const zlib = require('zlib');
const compressed = zlib.deflateSync(Buffer.from(rawData));

// 创建PNG文件
const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type (RGBA)
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const png = Buffer.concat([
  signature,
  createChunk('IHDR', ihdr),
  createChunk('IDAT', compressed),
  createChunk('IEND', Buffer.alloc(0))
]);

fs.writeFileSync('d:/xcx/huaiyuan-books/huaiyuan-books/miniprogram/images/share.png', png);
console.log('Created share.png with arrow icon');
