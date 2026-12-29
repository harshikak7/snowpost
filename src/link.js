// A link is the site address plus a code after the #. The code is either
//  - a short ID for a letter kept by the worker, or
//  - the letter itself (JSON -> UTF-8 -> base64url), used when saving fails.
// Neither is private: anyone with the link can read the note.

export const LIMITS = { to: 24, from: 24, note: 150 }
export const ID_LENGTH = 8
export const ID_PATTERN = /^[0-9A-Za-z]{8}$/

/** Returns a clean letter, or null if anything is missing or too long. */
export function checkLetter(data) {
  const letter = {}
  for (const [field, limit] of Object.entries(LIMITS)) {
    const value = data?.[field]
    if (typeof value !== 'string' || !value.trim() || value.length > limit) return null
    letter[field] = value
  }
  return letter
}

export function encodeLetter({ to, note, from }) {
  const bytes = new TextEncoder().encode(JSON.stringify({ to, note, from }))
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export function decodeLetter(code) {
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    return checkLetter(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch {
    return null
  }
}

/** Saves the letter and returns its short code, or the long one if that fails. */
export async function sealLetter(letter) {
  try {
    const response = await fetch('/api/letters', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(letter),
      signal: AbortSignal.timeout(6000),
    })
    const { id } = await response.json()
    if (response.ok && ID_PATTERN.test(id)) return id
  } catch {
    // Offline or no worker: the long link still works.
  }
  return encodeLetter(letter)
}

/** Returns the letter, or null if there is none. Throws if it cannot be reached. */
export async function findLetter(code) {
  if (!ID_PATTERN.test(code)) return decodeLetter(code)
  const response = await fetch(`/api/letters/${code}`, { signal: AbortSignal.timeout(10000) })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Letter request failed: ${response.status}`)
  return checkLetter(await response.json())
}

// Always the address the site is being visited at, so a new domain needs no changes.
export const homeUrl = () => location.origin + location.pathname
export const letterUrl = (code) => `${homeUrl()}#${code}`

export const shareMessage = (letter, code) =>
  `${letter.from} sent you a letter:\n${letterUrl(code)}\n\nSend one back:\n${homeUrl()}`
