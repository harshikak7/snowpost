// A letter travels inside the link itself, after the #: the two names and the note on
// separate lines, as UTF-8, then base64url. No server is involved.
// This is encoding, not encryption. Anyone with the link can read the note.

export const LIMITS = { to: 24, from: 24, note: 150 }

export function encodeLetter({ to, from, note }) {
  const bytes = new TextEncoder().encode([to, from, note].join('\n'))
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
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    // Only the note, which comes last, can contain line breaks of its own.
    const [to, from, ...note] = text.split('\n')
    const letter = { to, from, note: note.join('\n') }
    const valid = Object.entries(LIMITS).every(
      ([field, limit]) => letter[field]?.trim() && letter[field].length <= limit,
    )
    return valid ? letter : null
  } catch {
    return null
  }
}

// Always the address the site is being visited at, so a new domain needs no changes.
export const homeUrl = () => location.origin + location.pathname
export const letterUrl = (letter) => `${homeUrl()}#${encodeLetter(letter)}`

export const shareMessage = (letter) =>
  `${letter.from} sent you a letter:\n${letterUrl(letter)}\n\nSend one back:\n${homeUrl()}`
