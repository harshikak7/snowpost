// A letter travels inside the link itself: JSON -> UTF-8 -> base64url, after the #.
// This is encoding, not encryption. Anyone with the link can read the note.

export const LIMITS = { to: 24, note: 150, from: 24 }

export function encodeLetter({ to, note, from }) {
  const bytes = new TextEncoder().encode(JSON.stringify({ to, note, from }))
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

/** Returns the letter, or null if the link is damaged. */
export function decodeLetter(code) {
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    const letter = {}
    for (const [field, limit] of Object.entries(LIMITS)) {
      const value = data[field]
      if (typeof value !== 'string' || !value.trim() || value.length > limit) return null
      letter[field] = value
    }
    return letter
  } catch {
    return null
  }
}

export function letterUrl(letter) {
  return `${location.origin}${location.pathname}#${encodeLetter(letter)}`
}
