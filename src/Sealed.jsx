import { useEffect, useMemo, useRef, useState } from 'react'
import Art from './Art.jsx'
import { letterUrl, sealLetter, shareMessage } from './link.js'
import { prefersStill } from './motion.js'
import { drawScene, makeCard, SNOW_CELLS } from './scene.js'
import { puff } from './Snow.jsx'

// The drift it lands in: everything from row 5 down, with a ragged top.
const DRIFT = new Set(
  SNOW_CELLS.filter(({ row, col }) => row >= 5 || (row === 4 && Math.sin(col * 0.9) > 0.1)).map(
    ({ key }) => key,
  ),
)

export default function Sealed({ letter, onAgain }) {
  const card = useMemo(() => makeCard(letter), [letter])
  const [landed, setLanded] = useState(prefersStill)
  const [code, setCode] = useState(null) // null until the link is ready
  const [copied, setCopied] = useState(false)
  const headingRef = useRef(null)
  const artRef = useRef(null)
  const messageRef = useRef(null)
  const message = code && shareMessage(letter, code)

  useEffect(() => headingRef.current.focus({ preventScroll: true }), [])

  // The link is made ahead of the tap: phones only open the share sheet when it is
  // asked for right away.
  useEffect(() => {
    let current = true
    sealLetter(letter).then((next) => current && setCode(next))
    return () => {
      current = false
    }
  }, [letter])

  function land() {
    setLanded(true)
    const box = artRef.current.getBoundingClientRect()
    for (let i = 0; i <= 12; i++) puff(box.left + (box.width * i) / 12, box.bottom - 24, 3)
  }

  async function share() {
    if (navigator.share) {
      try {
        // Everything goes in the text, since some apps drop it when given a url too.
        await navigator.share({ text: message })
        return
      } catch (error) {
        if (error.name === 'AbortError') return // closed the share sheet
      }
    }
    // No share sheet in this browser: copy the message to paste anywhere.
    try {
      await navigator.clipboard.writeText(message)
    } catch {
      messageRef.current.focus()
      messageRef.current.select()
      if (!document.execCommand('copy')) return
    }
    setCopied(true)
  }

  return (
    <main className="sealed">
      <h1 ref={headingRef} tabIndex={-1}>Your letter to {letter.to} is ready</h1>
      <div ref={artRef} className={landed ? 'drop' : 'drop is-falling'} onAnimationEnd={land}>
        {/* Only the envelope itself; the space for the card is not needed here. */}
        <Art rows={drawScene(card, null, landed ? DRIFT : undefined).slice(card.rowsAbove)} />
      </div>
      <textarea
        ref={messageRef}
        className="message"
        aria-label="Message to share"
        readOnly
        rows={5}
        value={message ?? 'Getting your link...'}
        onFocus={(event) => event.target.select()}
      />
      <button className="main-button" onClick={share} disabled={!code}>
        <span aria-live="polite">{copied ? 'Copied, now paste it anywhere' : 'Share letter'}</span>
      </button>
      <p className="small">Anyone with the link can read the note.</p>
      <div className="links">
        {code && <a href={letterUrl(code)} target="_blank" rel="noopener">Open it yourself</a>}
        <button onClick={onAgain}>Write another</button>
      </div>
    </main>
  )
}
