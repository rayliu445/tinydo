/**
 * Markdown 只读消费层：把 content（Markdown 契约）剥成纯文本。
 *
 * 用在列表预览、任务/笔记搜索等只读场景；编辑器里始终保留原始 Markdown。
 * 不追求还原排版，只保证语法符号不泄漏到 UI、正文不丢字。
 */
import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({ html: true, linkify: true, breaks: true })

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ',
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (all, code: string) => {
    if (code[0] === '#') {
      const num = code[1] === 'x' || code[1] === 'X'
        ? parseInt(code.slice(2), 16)
        : parseInt(code.slice(1), 10)
      if (!Number.isFinite(num) || num <= 0 || num > 0x10ffff) return all
      try { return String.fromCodePoint(num) } catch { return all }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? all
  })
}

function stripHtml(text: string): string {
  return decodeEntities(
    text
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|blockquote|pre)>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
}

function inlineToPlain(tokens: any[] | null | undefined): string {
  if (!tokens) return ''
  let out = ''
  for (const t of tokens) {
    switch (t.type) {
      case 'text':
      case 'code_inline':
      case 'text_special':
        out += t.content ?? ''
        break
      case 'softbreak':
      case 'hardbreak':
        out += '\n'
        break
      case 'image':
        // 只保留 alt 文本；图片地址不是给人看的内容
        out += t.children?.length ? inlineToPlain(t.children) : (t.content ?? '')
        break
      case 'html_inline':
        out += stripHtml(t.content ?? '')
        break
      default:
        // link_open / link_close / strong_open 等只是样式边界，没有正文
        if (!t.nesting && typeof t.content === 'string' && t.content) out += t.content
    }
  }
  return out
}

/** Markdown → 纯文本（保留段落 / 列表项 / 代码行之间的换行）。 */
export function markdownToPlainText(markdown: string | null | undefined): string {
  if (!markdown) return ''
  const source = String(markdown).replace(/\r\n?/g, '\n')
  const tokens = md.parse(source, {})
  const blocks: string[] = []

  for (const token of tokens) {
    switch (token.type) {
      case 'inline':
        blocks.push(inlineToPlain(token.children) + '\n')
        break
      case 'fence':
      case 'code_block':
        blocks.push((token.content ?? '').replace(/\n+$/, '') + '\n')
        break
      case 'html_block':
        blocks.push(stripHtml(token.content ?? '') + '\n')
        break
      // 列表符号、引用符号、标题 #、分割线本身都不是正文，输出里不保留
    }
  }

  return blocks
    .join('')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map(line => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '')
}

/** 单行预览：空白折叠，并按字符上限截断（默认 160）。 */
export function markdownPreview(markdown: string | null | undefined, maxLength = 160): string {
  const text = markdownToPlainText(markdown).replace(/\s+/g, ' ').trim()
  if (maxLength <= 0 || text.length <= maxLength) return text
  return text.slice(0, maxLength - 1).trimEnd() + '…'
}

/** 内容（Markdown）是否包含关键词（不区分大小写，忽略 Markdown 语法符号）。 */
export function markdownIncludes(
  markdown: string | null | undefined,
  query: string | null | undefined,
): boolean {
  const q = (query ?? '').trim().toLowerCase()
  if (!q) return true
  return markdownToPlainText(markdown).toLowerCase().includes(q)
}
