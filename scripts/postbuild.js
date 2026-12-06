#!/usr/bin/env node
/**
 * 跨平台 post-build 脚本
 * 修复 index.html 中的路径，使其能在 file:// 协议下工作
 * 替代 macOS 专属的 sed -i '' 命令
 */
const fs = require('fs')
const path = require('path')

const distDir = path.resolve(__dirname, '..', 'dist')
const indexPath = path.join(distDir, 'index.html')

if (!fs.existsSync(indexPath)) {
  console.error(`Error: ${indexPath} not found`)
  process.exit(1)
}

let html = fs.readFileSync(indexPath, 'utf-8')

// 1. 将绝对路径 /assets/... 改为相对路径 ./assets/...
html = html.replace(/(href|src)="\//g, '$1="./')

// 2. 移除 crossorigin 属性
html = html.replace(/\s+crossorigin\s*/g, ' ')

// 3. 确保 favicon 路径正确
html = html.replace(/\.\/favicon\.ico/g, './favicon.ico')

fs.writeFileSync(indexPath, html, 'utf-8')
console.log('✅ index.html paths fixed for file:// protocol')

// 4. Service Worker 版本号：每次构建都不同，部署后旧缓存会被清掉
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf-8'))
const swPath = path.join(distDir, 'sw.js')
if (fs.existsSync(swPath)) {
  const sw = fs.readFileSync(swPath, 'utf-8').replace(/__SW_VERSION__/g, `${pkg.version}-${Date.now()}`)
  fs.writeFileSync(swPath, sw, 'utf-8')
  console.log(`✅ sw.js cache version = ${pkg.version}-<build>`) 
} else {
  console.warn('⚠️  dist/sw.js 不存在，跳过 Service Worker 版本注入')
}
