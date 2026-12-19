/**
 * 任务 / 笔记详情富文本编辑器的统一配置。
 *
 * content 契约仍是 Markdown 字符串（ADR-0005）：
 * 解析 / 序列化由 tiptap-markdown 负责，界面上是所见即所得。
 */
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import { Markdown } from 'tiptap-markdown'

export function createRichTextExtensions(placeholder = '') {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
    }),
    Highlight.configure({ multicolor: false }),
    Underline,
    // 存量任务里有用 `![image](相对路径)` 记的图片；本期不做附件库 / 图片上传，
    // 但要保留这些 Markdown，编辑其它文字时不能把它们吃掉（没图的旧路径会显示为破图）。
    Image.configure({ inline: true, allowBase64: false }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      protocols: ['http', 'https', 'mailto'],
    }),
    Placeholder.configure({
      placeholder: () => placeholder,
    }),
    Markdown.configure({
      html: true,              // <u> / <mark> 这类无标准 Markdown 语法的样式
      tightLists: true,
      bulletListMarker: '-',
      // 存量笔记大量用单个换行分行；按 CommonMark 默认会被并成一行。
      // breaks=true 把软换行也显示为换行，并在写出时成为标准 Markdown 硬换行（\\ + 换行）。
      linkify: true,
      breaks: true,
      transformPastedText: false,
      transformCopiedText: false,
    }),
  ]
}

export type RichTextExtensions = ReturnType<typeof createRichTextExtensions>
