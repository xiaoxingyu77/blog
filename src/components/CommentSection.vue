<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

interface CommentItem {
  id: number
  nickname: string
  body: string
  created_at: string
}

const props = defineProps<{
  slug: string
}>()

const comments = ref<CommentItem[]>([])
const nickname = ref('')
const body = ref('')
const loading = ref(false)
const sending = ref(false)
const errorText = ref('')

const loadComments = async (): Promise<void> => {
  loading.value = true
  errorText.value = ''
  try {
    const response = await fetch(`/api/comments?slug=${encodeURIComponent(props.slug)}`)
    if (!response.ok) {
      errorText.value = '评论加载失败'
      return
    }
    const data = (await response.json()) as { comments?: CommentItem[] }
    comments.value = data.comments ?? []
  } catch {
    errorText.value = '评论服务没连上'
  } finally {
    loading.value = false
  }
}

const submitComment = async (): Promise<void> => {
  sending.value = true
  errorText.value = ''
  try {
    const response = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        slug: props.slug,
        nickname: nickname.value,
        body: body.value
      })
    })
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null
      errorText.value = data?.error ?? '评论发送失败'
      return
    }
    body.value = ''
    await loadComments()
  } catch {
    errorText.value = '评论服务没连上'
  } finally {
    sending.value = false
  }
}

const formatTime = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

onMounted(loadComments)
watch(() => props.slug, loadComments)
</script>

<template>
  <section class="study-comments">
    <h2>评论</h2>
    <p v-if="loading" class="study-comments-status">正在加载评论</p>
    <p v-else-if="comments.length === 0" class="study-comments-status">还没有评论</p>
    <ul v-else class="study-comments-list">
      <li v-for="comment in comments" :key="comment.id">
        <div class="study-comments-meta">
          <span>{{ comment.nickname }}</span>
          <time>{{ formatTime(comment.created_at) }}</time>
        </div>
        <p>{{ comment.body }}</p>
      </li>
    </ul>

    <form class="study-comments-form" @submit.prevent="submitComment">
      <input
        v-model="nickname"
        type="text"
        maxlength="32"
        placeholder="昵称"
        required
      />
      <textarea
        v-model="body"
        maxlength="1000"
        rows="4"
        placeholder="写一条评论"
        required
      />
      <button type="submit" :disabled="sending">
        {{ sending ? '发送中' : '发送' }}
      </button>
      <p v-if="errorText" class="study-comments-error">{{ errorText }}</p>
    </form>
  </section>
</template>
