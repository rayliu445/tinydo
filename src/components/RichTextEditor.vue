<template>
  <div class="rich-editor" :style="{ borderColor: 'var(--border-color)' }">
    <div v-if="editor" class="rte-toolbar" role="toolbar" aria-label="富文本工具栏">
      <div class="rte-group">
        <button
          type="button"
          class="rte-btn"
          :disabled="!can('undo')"
          title="撤销 (⌘/Ctrl+Z)"
          aria-label="撤销"
          @click="undo"
        >↶</button>
        <button
          type="button"
          class="rte-btn"
          :disabled="!can('redo')"
          title="重做 (⌘/Ctrl+Shift+Z)"
          aria-label="重做"
          @click="redo"
        >↷</button>
      </div>

      <div class="rte-group">
        <button
          v-for="level in headingLevels"
          :key="level"
          type="button"
          class="rte-btn rte-btn-text"
          :class="{ 'is-active': active('heading', { level }) }"
          :title="`标题 ${level}`"
          :aria-label="`标题 ${level}`"
          @click="toggleHeading(level)"
        >H{{ level }}</button>
      </div>

      <div class="rte-group">
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('bold') }"
          title="粗体 (⌘/Ctrl+B)"
          aria-label="粗体"
          @click="toggleBold"
        ><strong>B</strong></button>
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('italic') }"
          title="斜体 (⌘/Ctrl+I)"
          aria-label="斜体"
          @click="toggleItalic"
        ><em>I</em></button>
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('underline') }"
          title="下划线 (⌘/Ctrl+U)"
          aria-label="下划线"
          @click="toggleUnderline"
        ><u>U</u></button>
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('strike') }"
          title="删除线 (⌘/Ctrl+Shift+S)"
          aria-label="删除线"
          @click="toggleStrike"
        ><s>S</s></button>
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('highlight') }"
          title="高亮"
          aria-label="高亮"
          @click="toggleHighlight"
        ><span class="rte-highlight-icon">A</span></button>
      </div>

      <div class="rte-group">
        <button
          type="button"
          class="rte-btn rte-btn-text"
          :class="{ 'is-active': active('code') }"
          title="行内代码 (⌘/Ctrl+E)"
          aria-label="行内代码"
          @click="toggleCode"
        >&lt;/&gt;</button>
        <button
          type="button"
          class="rte-btn rte-btn-text"
          :class="{ 'is-active': active('codeBlock') }"
          title="代码块"
          aria-label="代码块"
          @click="toggleCodeBlock"
        >{ }</button>
        <button
          type="button"
          class="rte-btn rte-btn-text"
          :class="{ 'is-active': active('link') }"
          title="链接"
          aria-label="链接"
          @click="editLink"
        >链接</button>
      </div>

      <div class="rte-group">
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('bulletList') }"
          title="无序列表"
          aria-label="无序列表"
          @click="toggleBulletList"
        >•</button>
        <button
          type="button"
          class="rte-btn rte-btn-text"
          :class="{ 'is-active': active('orderedList') }"
          title="有序列表"
          aria-label="有序列表"
          @click="toggleOrderedList"
        >1.</button>
        <button
          type="button"
          class="rte-btn"
          :class="{ 'is-active': active('blockquote') }"
          title="引用"
          aria-label="引用"
          @click="toggleBlockquote"
        >❝</button>
        <button
          type="button"
          class="rte-btn rte-btn-text"
          title="分割线"
          aria-label="分割线"
          @click="insertHorizontalRule"
        >—</button>
      </div>
    </div>

    <div v-if="linkOpen" class="rte-linkbar">
      <input
        ref="linkInputRef"
        v-model="linkUrl"
        type="text"
        placeholder="https://example.com"
        aria-label="链接地址"
        @keydown.enter.prevent="applyLink"
        @keydown.esc.prevent="closeLink"
      />
      <button type="button" class="rte-btn rte-btn-text" @click="applyLink">确定</button>
      <button v-if="active('link')" type="button" class="rte-btn rte-btn-text" @click="removeLink">移除</button>
      <button type="button" class="rte-btn rte-btn-text" @click="closeLink">取消</button>
      <div v-if="linkError" class="rte-linkerror">{{ linkError }}</div>
    </div>

    <EditorContent :editor="editor" class="rte-body" />
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import { createRichTextExtensions } from '../services/rich-text'

const props = withDefaults(defineProps<{
  modelValue?: string
  placeholder?: string
}>(), {
  modelValue: '',
  placeholder: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const headingLevels = [1, 2, 3] as const
const linkOpen = ref(false)
const linkUrl = ref('')
const linkError = ref('')
const linkInputRef = ref<HTMLInputElement | null>(null)

function getMarkdown(ed: any): string {
  return ed?.storage?.markdown?.getMarkdown?.() ?? ''
}

const editor = useEditor({
  content: props.modelValue || '',
  extensions: createRichTextExtensions(props.placeholder),
  editorProps: {
    attributes: {
      class: 'rich-editor-content',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': '内容',
    },
  },
  onUpdate: ({ editor: ed }) => {
    emit('update:modelValue', getMarkdown(ed))
  },
})

defineExpose({ editor })

// 外部切换编辑目标 / 保存后回写 / 同步更新时，把新内容放进编辑器。
// 自己编辑触发上来的值会和编辑器当前 Markdown 相等，直接跳过，避免光标跳动。
watch(
  () => props.modelValue,
  (value) => {
    if (!editor.value) return
    const next = value ?? ''
    if (next === getMarkdown(editor.value)) return
    ;(editor.value.commands as any).setContent(next, false)
  },
)

function active(name: string, attrs?: Record<string, any>) {
  return editor.value?.isActive(name, attrs) ?? false
}

function can(command: 'undo' | 'redo') {
  const ed = editor.value
  if (!ed || !ed.can().undo) return false
  return (ed.can() as any)[command]()
}

function undo() { editor.value?.chain().focus().undo().run() }
function redo() { editor.value?.chain().focus().redo().run() }
function toggleBold() { editor.value?.chain().focus().toggleBold().run() }
function toggleItalic() { editor.value?.chain().focus().toggleItalic().run() }
function toggleUnderline() { editor.value?.chain().focus().toggleUnderline().run() }
function toggleStrike() { editor.value?.chain().focus().toggleStrike().run() }
function toggleHighlight() { editor.value?.chain().focus().toggleHighlight().run() }
function toggleCode() { editor.value?.chain().focus().toggleCode().run() }
function toggleCodeBlock() { editor.value?.chain().focus().toggleCodeBlock().run() }
function toggleBulletList() { editor.value?.chain().focus().toggleBulletList().run() }
function toggleOrderedList() { editor.value?.chain().focus().toggleOrderedList().run() }
function toggleBlockquote() { editor.value?.chain().focus().toggleBlockquote().run() }
function insertHorizontalRule() { editor.value?.chain().focus().setHorizontalRule().run() }
function toggleHeading(level: 1 | 2 | 3) {
  editor.value?.chain().focus().toggleHeading({ level }).run()
}

function editLink() {
  const ed = editor.value
  if (!ed) return
  linkUrl.value = String(ed.getAttributes('link').href || '')
  linkError.value = ''
  linkOpen.value = true
  // Electron 不支持 window.prompt，链接地址在编辑器下方用内联输入框编辑。
  nextTick(() => {
    linkInputRef.value?.focus()
    linkInputRef.value?.select()
  })
}

function closeLink() {
  linkOpen.value = false
  linkError.value = ''
  editor.value?.commands.focus()
}

function removeLink() {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
  linkError.value = ''
}

function applyLink() {
  const ed = editor.value
  if (!ed) return
  const raw = linkUrl.value.trim()
  if (!raw) {
    ed.chain().focus().extendMarkRange('link').unsetLink().run()
    linkOpen.value = false
    linkError.value = ''
    return
  }
  // 没写协议的按 https 处理（比如 example.com）
  const href = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  if (!/^(https?:\/\/|mailto:)/i.test(href)) {
    linkError.value = '只支持 http、https 或 mailto 链接'
    return
  }
  ed.chain().focus().extendMarkRange('link').setLink({ href }).run()
  linkOpen.value = false
  linkError.value = ''
}
</script>
