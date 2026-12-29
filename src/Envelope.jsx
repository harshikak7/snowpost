import { useEffect, useMemo, useRef, useState } from 'react'
import Art from './Art.jsx'
import { prefersStill } from './motion.js'
import { COLS, drawScene, makeCard, slideStart, SEAL, SNOW_CELLS } from './scene.js'
import { puff } from './Snow.jsx'

const STEP = 20 // ms; the art only changes in steps, so redraw no finer than this
const BRUSH = 1.7 // brush radius, in em
const ENOUGH = 0.4 // once this little snow is left, the rest slides off by itself

const SEAL_KEYS = SNOW_CELLS.filter(
  ({ row, col }) => row === SEAL.row && col >= SEAL.col && col < SEAL.col + SEAL.width,
).map(({ key }) => key)

export default function Envelope({ letter, onReply }) {
  const card = useMemo(() => makeCard(letter), [letter])
  const [snow, setSnow] = useState(() => new Set(SNOW_CELLS.map(({ key }) => key)))
  const [loosened, setLoosened] = useState(false)
  const [ms, setMs] = useState(null) // null while sealed
  const stageRef = useRef(null)
  const letterRef = useRef(null)
  const sealRef = useRef(null)
  const skipped = useRef(false)
  const lastPoint = useRef(null)

  const opened = ms !== null
  const done = opened && ms >= card.duration
  const sealClear = loosened || SEAL_KEYS.every((key) => !snow.has(key))

  // The last of the snow slides off a few flakes at a time.
  useEffect(() => {
    if (!loosened) return
    const id = setInterval(() => {
      setSnow((now) => {
        if (!now.size) clearInterval(id)
        return new Set([...now].slice(0, -14).filter(() => Math.random() > 0.15))
      })
    }, 40)
    return () => clearInterval(id)
  }, [loosened])

  useEffect(() => {
    if (sealClear && skipped.current) sealRef.current?.focus({ preventScroll: true })
  }, [sealClear])

  useEffect(() => {
    if (!opened) return
    letterRef.current.focus({ preventScroll: true })
    if (done) return
    const start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(card.duration, Math.max(0, now - start))
      setMs(elapsed === card.duration ? elapsed : Math.floor(elapsed / STEP) * STEP)
      if (elapsed < card.duration) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
    // Runs once per opening, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, card])

  function brush(event) {
    if (loosened) return
    const box = stageRef.current.getBoundingClientRect()
    const em = parseFloat(getComputedStyle(stageRef.current).fontSize)
    const to = { x: event.clientX, y: event.clientY }
    const from = event.type === 'pointerdown' ? to : (lastPoint.current ?? to)
    lastPoint.current = to

    // Fast strokes arrive as distant points, so measure to the line between them.
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = dx * dx + dy * dy
    const left = new Set(snow)
    for (const { row, col, key } of SNOW_CELLS) {
      if (!left.has(key)) continue
      const x = box.left + ((col + 0.5) * box.width) / COLS
      const y = box.top + (card.rowsAbove + row + 0.5) * 1.15 * em
      const t = length ? Math.min(1, Math.max(0, ((x - from.x) * dx + (y - from.y) * dy) / length)) : 0
      if (Math.hypot(x - from.x - t * dx, y - from.y - t * dy) < BRUSH * em) left.delete(key)
    }
    const cleared = snow.size - left.size
    if (!cleared) return
    puff(to.x, to.y, Math.min(5, cleared), Math.max(-160, Math.min(160, dx * 8)))
    setSnow(left)
    if (left.size < SNOW_CELLS.length * ENOUGH) setLoosened(true)
  }

  function skip() {
    skipped.current = true
    setLoosened(true)
    if (prefersStill()) setSnow(new Set())
  }

  function open() {
    setLoosened(true)
    if (prefersStill()) setSnow(new Set())
    setMs(prefersStill() ? card.duration : 0)
  }

  return (
    <main
      className="envelope"
      style={{
        '--rows': card.rows,
        '--rows-above': card.rowsAbove,
        '--slide': `${card.slideMs}ms`,
      }}
    >
      <h1>A letter for {letter.to}</h1>
      <div
        ref={stageRef}
        className={opened && ms >= slideStart ? 'stage is-sliding' : 'stage'}
        onPointerDown={brush}
        onPointerMove={brush}
        onPointerLeave={() => (lastPoint.current = null)}
      >
        <Art rows={drawScene(card, ms, snow)} />
        {!opened && <div className="brush-area" />}
        {!opened && sealClear && (
          <button
            ref={sealRef}
            className="seal-button"
            aria-label="Break the snowflake seal"
            style={{ '--row': SEAL.row, '--col': SEAL.col + SEAL.width / 2 }}
            onClick={open}
          />
        )}
        <div className="below">
          {!opened && <p>{sealClear ? 'Tap the seal' : 'Brush off the snow'}</p>}
          {!opened && !sealClear && <button onClick={skip}>Skip brushing</button>}
          {done && <button className="main-button" onClick={onReply}>Write one back</button>}
        </div>
      </div>
      {opened && (
        <p ref={letterRef} tabIndex={-1} className="visually-hidden">
          Dear {letter.to}, {letter.note} From {letter.from}
        </p>
      )}
    </main>
  )
}
