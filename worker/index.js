// Short links: keeps each letter under a random 8-character ID.
import { checkLetter, ID_LENGTH, ID_PATTERN } from '../src/link.js'

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const MAX_BODY = 4000 // bytes; a full letter with emoji fits well inside this

function newId() {
  let id = ''
  while (id.length < ID_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1))
    // 248 is the largest multiple of 62 that fits, so every character is equally likely.
    if (byte < 248) id += ALPHABET[byte % 62]
  }
  return id
}

const reply = (status, body) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

async function save(request, env) {
  // Requiring JSON means other sites cannot post here from a visitor's browser.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return reply(415, { error: 'Send JSON' })
  }
  const ip = request.headers.get('cf-connecting-ip') ?? 'local'
  const { success } = await env.SEAL_LIMIT.limit({ key: ip })
  if (!success) return reply(429, { error: 'Too many letters, wait a minute' })

  if (Number(request.headers.get('content-length')) > MAX_BODY) {
    return reply(413, { error: 'Letter is too long' })
  }
  const letter = checkLetter(await request.json().catch(() => null))
  if (!letter) return reply(400, { error: 'Not a letter' })

  const id = newId()
  await env.LETTERS.put(id, JSON.stringify(letter))
  return reply(201, { id })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/letters') {
      return request.method === 'POST' ? save(request, env) : reply(405, { error: 'Use POST' })
    }
    const id = pathname.match(/^\/api\/letters\/([^/]+)$/)?.[1]
    if (id && request.method === 'GET') {
      const letter = ID_PATTERN.test(id) && (await env.LETTERS.get(id, 'json'))
      return letter ? reply(200, letter) : reply(404, { error: 'No such letter' })
    }
    return reply(404, { error: 'Not found' })
  },
}
