#!/usr/bin/env node
/**
 * 富文本编辑器配置自检：Tiptap 解析 Markdown → 再写回 Markdown，样式与正文不丢。
 * 用 jsdom 模拟浏览器 DOM，不依赖 Electron。
 * 用法：node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/rich-text-roundtrip.mjs
 */
import { JSDOM } from 'jsdom'
import { Editor } from '@tiptap/core'
import { createRichTextExtensions } from '../src/services/rich-text.ts'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
globalThis.DOMParser = dom.window.DOMParser
globalThis.Node = dom.window.Node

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

function makeEditor(content) {
  return new Editor({
    element: document.createElement('div'),
    extensions: createRichTextExtensions('写点什么…'),
    content,
  })
}

// 1. 基础样式全量往返
const rich = [
  '# 标题',
  '',
  '**粗体** *斜体* ~~删除~~ <u>下划线</u> <mark>高亮</mark> `code`',
  '第二行 https://example.com',
  '',
  '- 无序一',
  '- 无序二',
  '',
  '1. 有序一',
  '2. 有序二',
  '',
  '> 一段引用',
  '',
  '```java',
  'class A {}',
  '```',
  '',
  '---',
  '',
  '[链接文字](https://example.com)',
].join('\n')

let editor = makeEditor(rich)
const html = editor.getHTML()
check('标题渲染为 h1', /<h1>标题<\/h1>/.test(html))
check('粗体 / 斜体 / 删除线', /<strong>粗体<\/strong>/.test(html) && /<em>斜体<\/em>/.test(html) && /<s>删除<\/s>/.test(html))
check('下划线 / 高亮', /<u>下划线<\/u>/.test(html) && /<mark>高亮<\/mark>/.test(html))
check('行内代码 / 链接', /<code>code<\/code>/.test(html) && /<a[^>]+href="https:\/\/example.com"/.test(html))
check('有序 / 无序列表与引用', /<ul/.test(html) && /<ol/.test(html) && /<blockquote>/.test(html))
check('代码块保留语言与代码原文', /<pre><code class="language-java">class A \{\}<\/code><\/pre>/.test(html))
check('分割线', /<hr>/.test(html))
check('存量笔迹的单换行仍然显示为换行', /<br>第二行/.test(html))
check('裸 URL 自动识别成链接', /href="https:\/\/example.com">https:\/\/example.com<\/a>/.test(html))

const md1 = editor.storage.markdown.getMarkdown()
check('写回仍是 Markdown（不是 HTML）', md1.includes('**粗体**') && !md1.trimStart().startsWith('<'))
check('Markdown 包含全部样式语法', md1.includes('**粗体**') && md1.includes('*斜体*') && md1.includes('~~删除~~') && md1.includes('<u>下划线</u>') && md1.includes('<mark>高亮</mark>'))
check('链接写回 Markdown', md1.includes('[链接文字](https://example.com)'))
check('代码块语言写回 Markdown', md1.includes('```java\nclass A {}\n```'))
check('单换行写回硬换行，再次解析仍是换行', md1.includes('`code`\\\n第二行'))

editor.destroy()
editor = makeEditor(md1)
const md2 = editor.storage.markdown.getMarkdown()
check('Markdown → 编辑器 → Markdown 二次往返稳定', md1 === md2)
editor.destroy()

// 2. 存量数据：只有 CR 的换行、段首无空格 #、代码里的 HTML 不能被吃掉
editor = makeEditor('# 项目背景\r\r正文\r\n下一行\r#策略结果topic')
const legacyHtml = editor.getHTML()
const legacyMd = editor.storage.markdown.getMarkdown()
check('旧数据 CR / CRLF 可正常打开', legacyHtml.includes('<h1>项目背景</h1>') && legacyHtml.includes('正文<br>下一行'))
check('没有空格的 #策略… 保持原样为普通文字', legacyHtml.includes('#策略结果topic') && !legacyHtml.includes('<h1>策略'))
check('旧单换行改写为标准 Markdown 硬换行', legacyMd.includes('正文\\\n下一行'))
editor.destroy()

editor = makeEditor('```xml\n<dependency>\n  <groupId>x</groupId>\n</dependency>\n```')
const codeHtml = editor.getHTML()
const codeMd = editor.storage.markdown.getMarkdown()
check('代码块中的 XML 标签作为代码原文保留', codeHtml.includes('&lt;dependency&gt;') && codeMd.includes('<dependency>\n  <groupId>x</groupId>\n</dependency>'))
editor.destroy()

// 4. 存量任务里的图片引用（本期不做附件库，但图片 Markdown 不能丢）
editor = makeEditor('排查问题\r\r第一步\r![image](old/abc.png)\r\r第二步')
const imageHtml = editor.getHTML()
const imageMd = editor.storage.markdown.getMarkdown()
check('图片语法渲染为 img 并保留相对路径', /<img[^>]+src="old\/abc\.png"[^>]*alt="image"/.test(imageHtml))
check('图片 Markdown 写回后语法 / 路径不变', imageMd.includes('![image](old/abc.png)') && imageMd === '排查问题\n\n第一步\\\n![image](old/abc.png)\n\n第二步')
editor.destroy()

// 3. 空内容占位
editor = makeEditor('')
check('空内容显示占位提示', editor.view.dom.querySelector('.is-editor-empty')?.getAttribute('data-placeholder') === '写点什么…')
check('空编辑器不能撤销 / 重做', editor.can().undo() === false && editor.can().redo() === false)
editor.commands.insertContent('abc')
check('输入后可撤销', editor.can().undo() === true)
editor.commands.undo()
check('撤销后仍可重做', editor.can().redo() === true)
editor.destroy()

console.log(`\n${pass} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
