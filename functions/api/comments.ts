interface CommentRow {
  id: number
  slug: string
  nickname: string
  body: string
  created_at: string
}

interface CommentEnv {
  DB: {
    prepare(query: string): {
      bind(...values: unknown[]): {
        all<T>(): Promise<{ results?: T[] }>
        run(): Promise<unknown>
      }
    }
  }
}

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/
const NICKNAME_MAX = 32
const BODY_MAX = 1000

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  })

const readSlug = (url: URL): string | null => {
  const slug = url.searchParams.get('slug')?.trim() ?? ''
  return SLUG_PATTERN.test(slug) ? slug : null
}

const cleanText = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null
  const text = value.replace(/\s+/g, ' ').trim()
  if (!text || text.length > max) return null
  return text
}

export const onRequestGet = async (context: {
  request: Request
  env: CommentEnv
}): Promise<Response> => {
  const slug = readSlug(new URL(context.request.url))
  if (!slug) return json({ error: '文章编号无效' }, 400)

  const { results } = await context.env.DB.prepare(
    `SELECT id, slug, nickname, body, created_at
     FROM comments
     WHERE slug = ?
     ORDER BY id ASC`
  )
    .bind(slug)
    .all<CommentRow>()

  return json({ comments: results ?? [] })
}

export const onRequestPost = async (context: {
  request: Request
  env: CommentEnv
}): Promise<Response> => {
  let payload: { slug?: unknown; nickname?: unknown; body?: unknown }
  try {
    payload = await context.request.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }

  const slug =
    typeof payload.slug === 'string' && SLUG_PATTERN.test(payload.slug.trim())
      ? payload.slug.trim()
      : null
  const nickname = cleanText(payload.nickname, NICKNAME_MAX)
  const body = cleanText(payload.body, BODY_MAX)
  if (!slug || !nickname || !body) {
    return json({ error: '昵称或内容不符合要求' }, 400)
  }

  const createdAt = new Date().toISOString()
  await context.env.DB.prepare(
    `INSERT INTO comments (slug, nickname, body, created_at)
     VALUES (?, ?, ?, ?)`
  )
    .bind(slug, nickname, body, createdAt)
    .run()

  return json({ ok: true }, 201)
}
