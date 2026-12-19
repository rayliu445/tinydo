#!/usr/bin/env node
/**
 * Markdown → 纯文本剥离层自检（不依赖 Electron / 浏览器）。
 * 用法：node tests/markdown-text.mjs
 */
import {
  markdownToPlainText,
  markdownPreview,
  markdownIncludes,
} from '../src/services/markdown-text.ts'

let pass = 0
let failed = 0
function check(label, cond, detail = '') {
  if (cond) {
    pass++
    console.log(`  ✅ ${label}`)
  } else {
    failed++
    console.log(`  ❌ ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

const sample = [
  '# 标题一',
  '',
  '这是**粗体**和*斜体*，还有~~删除~~、<u>下划线</u>、<mark>高亮</mark>与`inline *code*`。',
  '',
  '- 第一项 **重点**',
  '- 第二项',
  '  - 嵌套项',
  '',
  '1. 第一步',
  '2. 第二步',
  '',
  '> 一段引用',
  '',
  '```java',
  'class A {',
  '  // *不是斜体*',
  '}',
  '```',
  '',
  '![示意图](https://example.com/a.png)',
  '',
  '[链接文字](https://example.com) 以及 https://auto.example.com',
  '',
  '---',
].join('\n')

const plain = markdownToPlainText(sample)
check('去掉标题 / 粗斜体 / 删除线 / 下划线 / 高亮语法', plain.includes('标题一') && plain.includes('这是粗体和斜体，还有删除、下划线、高亮'))
check('行内代码保留原文且不误剥星号', plain.includes('inline *code*'))
check('列表 / 有序列表去掉序号符号但保留文字', plain.includes('第一项 重点') && plain.includes('第二步') && !/^[-*] |^\d+\. /m.test(plain))
check('引用去掉 > 符号', plain.includes('一段引用') && !plain.includes('> 一段引用'))
check('围栏代码块去掉 ``` 且代码原文不变', plain.includes('class A {') && plain.includes('// *不是斜体*') && !plain.includes('```'))
check('图片只保留 alt 文本', plain.includes('示意图') && !plain.includes('example.com/a.png'))
check('链接保留文字 / 自动链接保留 URL', plain.includes('链接文字') && plain.includes('https://auto.example.com'))
check('分割线不产生语法残留', !plain.includes('---'))
check('没有 HTML 标签泄漏（Markdown 内的 <u>/<mark>）', !/<[a-z][^>]*>/i.test(plain))
check('单换行保留（软换行）', markdownToPlainText('第一行\n第二行').includes('第一行\n第二行'))
check('旧数据只有 CR 的换行也正常归一化', markdownToPlainText('# 项目背景\r\r正文\r\n下一行') === '项目背景\n正文\n下一行')
check('HTML 实体被还原', markdownToPlainText('a &amp; b &lt; c').includes('a & b < c'))
check('原始 HTML 块只取文字', markdownToPlainText('<div>块 <b>加粗</b></div>') === '块 加粗')
check('空值返回空串', markdownToPlainText(null) === '' && markdownToPlainText(undefined) === '' && markdownToPlainText('') === '')
check('多段空行压到最多一个空行', !/\n{3,}/.test(markdownToPlainText('a\n\n\n\n\nb')))
check('超长预览按上限截断并加省略号', markdownPreview('一二三四五六七八九十', 6) === '一二三四五…')
check('预览折叠换行和多余空白', markdownPreview('第一行\n\n第二行 **重点**') === '第一行 第二行 重点')
check('搜索能命中带 Markdown 语法的内容', markdownIncludes('这是**加粗**文字', '加粗'))
check('搜索不要求输入 Markdown 语法符号', markdownIncludes('这是**加粗**文字', '**') === false)
check('搜索不区分大小写', markdownIncludes('Hello [World](https://x.com)', 'WORLD'))

console.log(`\n${pass} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
