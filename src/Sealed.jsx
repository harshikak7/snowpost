import { useEffect, useMemo, useRef, useState } from 'react'
import Art from './Art.jsx'
import { letterUrl } from './link.js'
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
  const url = useMemo(() => letterUrl(letter), [letter])
  const card = useMemo(() => makeCard(letter), [letter])
  const [landed, setLanded] = useState(prefersStill)
  const [copied, setCopied] = useState(false)
  const headingRef = useRef(null)
  const artRef = useRef(null)
  const linkRef = useRef(null)

  useEffect(() => headingRef.current.focus({ preventScroll: true }), [])

  function land() {
    setLanded(true)
    const box = artRef.current.getBoundingClientRect()
    for (let i = 0; i <= 12; i++) puff(box.left + (box.width * i) / 12, box.bottom - 24, 3)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Clipboard access can be refused; leave the link selected for a manual copy.
      linkRef.current.focus()
      linkRef.current.select()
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
      <input
        ref={linkRef}
        className="link"
        aria-label="Link to your letter"
        readOnly
        value={url}
        onFocus={(event) => event.target.select()}
      />
      <button className="main-button" onClick={copy}>
        <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
      </button>
      <p className="small">The note is stored in the link, so anyone with the link can read it.</p>
      <div className="links">
        <a href={url} target="_blank" rel="noopener">Open it yourself</a>
        <button onClick={onAgain}>Write another</button>
      </div>
    </main>
  )
}
