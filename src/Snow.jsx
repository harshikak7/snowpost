import { useEffect, useRef } from 'react'
import { stillQuery } from './motion.js'

const SNOW = '#F3F7FF'
const FAR = '#9FB2DA'
const FONT = "'Courier Prime', 'Courier New', monospace"

// Far to near.
const DEPTHS = [
  { ch: '.', size: 14, speed: 22, sway: 5, color: FAR },
  { ch: "'", size: 18, speed: 36, sway: 9, color: FAR },
  { ch: '*', size: 20, speed: 54, sway: 14, color: SNOW },
]

const PILE_COL = 9
const PILE_ROW = 9
const HOLD_DOTS = 14

const rand = (min, max) => min + Math.random() * (max - min)

// Loose flakes knocked about by the pointer, shared with the brushing code.
const loose = []

export function puff(x, y, count = 1, push = 0) {
  if (stillQuery.matches) return
  for (let i = 0; i < count && loose.length < 160; i++) {
    loose.push({
      x: x + rand(-14, 14),
      y: y + rand(-14, 14),
      vx: push * rand(0.4, 1) + rand(-40, 40),
      vy: rand(-90, -10),
      age: 0,
      life: rand(0.6, 1.2),
      ch: Math.random() < 0.4 ? '*' : '.',
    })
  }
}

/** Falling snow and the pile sit behind the page; pointer effects sit in front. */
export default function Snow() {
  const backRef = useRef(null)
  const frontRef = useRef(null)

  useEffect(() => {
    const back = backRef.current.getContext('2d')
    const front = frontRef.current.getContext('2d')
    const pileLayer = document.createElement('canvas').getContext('2d')
    let width = 0
    let height = 0
    let flakes = []
    let pile = []
    let pileDirty = true
    let raf = 0

    const newFlake = (y) => {
      const depth = DEPTHS[Math.floor(Math.random() ** 1.3 * 3)]
      return { ...depth, x: rand(0, width), y, phase: rand(0, 7), pace: rand(0.8, 1.2) }
    }

    // A gently uneven surface, so the full pile looks drifted rather than flat.
    const pileLimit = (i) => 34 + 9 * Math.sin(i * 0.21) + 5 * Math.sin(i * 0.53)

    function resize() {
      const dpr = Math.min(2, devicePixelRatio || 1)
      width = innerWidth
      height = innerHeight
      for (const ctx of [back, front, pileLayer]) {
        ctx.canvas.width = width * dpr
        ctx.canvas.height = height * dpr
        ctx.scale(dpr, dpr)
        ctx.textAlign = 'center'
      }
      const count = Math.round(Math.min(110, Math.max(36, (width * height) / 9000)))
      flakes.length = Math.min(flakes.length, count)
      while (flakes.length < count) flakes.push(newFlake(rand(0, height)))
      const cols = Math.ceil(width / PILE_COL) + 1
      pile = Array.from({ length: cols }, (_, i) => pile[i] ?? 4 + 3 * Math.sin(i * 0.4))
      pileDirty = true
      if (stillQuery.matches) drawBack(0)
    }

    function drawPile() {
      pileLayer.clearRect(0, 0, width, height)
      pileLayer.font = `16px ${FONT}`
      pile.forEach((h, i) => {
        for (let y = 0, row = 0; y <= h; y += PILE_ROW, row++) {
          const n = (i * 7 + row * 13) % 5
          pileLayer.fillStyle = n === 3 ? FAR : SNOW
          pileLayer.fillText(n < 2 ? '*' : n < 4 ? '.' : "'", i * PILE_COL, height - y + 5)
        }
      })
      pileDirty = false
    }

    function land(x) {
      let i = Math.min(pile.length - 1, Math.max(0, Math.round(x / PILE_COL)))
      // Snow rolls to the lower neighbour, which keeps slopes soft.
      for (const side of [i - 1, i + 1]) if (pile[side] < pile[i] - 4) i = side
      if (pile[i] < pileLimit(i)) {
        pile[i] += 3
        pileDirty = true
      }
    }

    function drawBack(dt, time = 0) {
      back.clearRect(0, 0, width, height)
      for (const f of flakes) {
        f.y += f.speed * f.pace * dt
        const x = f.x + Math.sin(time * 0.6 + f.phase) * f.sway
        const floor = height - (pile[Math.round(x / PILE_COL)] ?? 0)
        if (f.y > floor && dt) {
          land(x)
          Object.assign(f, newFlake(-10))
          continue
        }
        back.font = `${f.size}px ${FONT}`
        back.fillStyle = f.color
        back.fillText(f.ch, x, f.y)
      }
      if (pileDirty) drawPile()
      back.drawImage(pileLayer.canvas, 0, 0, width, height)
    }

    // Holding a finger down gathers a ring of dots that trails after it.
    let finger = null
    let ring = []

    function drawFront(dt, time) {
      front.clearRect(0, 0, width, height)
      front.fillStyle = SNOW
      front.font = `20px ${FONT}`
      for (let i = loose.length - 1; i >= 0; i--) {
        const p = loose[i]
        p.age += dt
        if (p.age >= p.life) {
          loose.splice(i, 1)
          continue
        }
        p.vy += 260 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        front.globalAlpha = 1 - p.age / p.life
        front.fillText(p.ch, p.x, p.y)
      }
      front.globalAlpha = 1
      if (finger) {
        ring.forEach((dot, i) => {
          const angle = (i / HOLD_DOTS) * Math.PI * 2 + time * 1.4
          const radius = 46 + 7 * Math.sin(time * 3 + i * 1.7)
          // Each dot follows at its own pace, so the ring stretches as it moves.
          const pull = 1 - Math.exp(-dt * (6 + (i % 5) * 2.2))
          dot.x += (finger.x + Math.cos(angle) * radius - dot.x) * pull
          dot.y += (finger.y + Math.sin(angle) * radius - dot.y) * pull
          front.beginPath()
          front.arc(dot.x, dot.y, i % 3 ? 2 : 3.2, 0, 7)
          front.fill()
        })
      }
    }

    function onTouch(event) {
      const { clientX: x, clientY: y } = event.touches[0]
      if (!finger) {
        ring = Array.from({ length: HOLD_DOTS }, () => ({ x: x + rand(-90, 90), y: y + rand(-90, 90) }))
      }
      finger = { x, y }
    }

    function onTouchEnd(event) {
      if (event.touches.length) return
      ring.forEach((dot) => puff(dot.x, dot.y))
      finger = null
    }

    // The snowflake cursor sheds a flake every so often as it travels.
    let last = null
    function onPointerMove(event) {
      if (event.pointerType !== 'mouse') return
      const { clientX: x, clientY: y } = event
      if (last && Math.hypot(x - last.x, y - last.y) < 34) return
      if (last) puff(x, y)
      last = { x, y }
    }

    let before = 0
    function tick(now) {
      const dt = before ? Math.min(0.05, (now - before) / 1000) : 0
      before = now
      drawBack(dt, now / 1000)
      drawFront(dt, now / 1000)
      raf = requestAnimationFrame(tick)
    }

    function start() {
      cancelAnimationFrame(raf)
      before = 0
      loose.length = 0
      finger = null
      front.clearRect(0, 0, width, height)
      if (stillQuery.matches) drawBack(0)
      else raf = requestAnimationFrame(tick)
    }

    resize()
    start()
    const listeners = new AbortController()
    const options = { passive: true, signal: listeners.signal }
    addEventListener('resize', resize, options)
    // Touch events, not pointer events: these keep arriving while the page scrolls.
    addEventListener('touchstart', onTouch, options)
    addEventListener('touchmove', onTouch, options)
    addEventListener('touchend', onTouchEnd, options)
    addEventListener('touchcancel', onTouchEnd, options)
    addEventListener('pointermove', onPointerMove, options)
    stillQuery.addEventListener('change', start, options)
    return () => {
      cancelAnimationFrame(raf)
      listeners.abort()
    }
  }, [])

  return (
    <>
      <canvas ref={backRef} className="snow-back" aria-hidden="true" />
      <canvas ref={frontRef} className="snow-front" aria-hidden="true" />
    </>
  )
}
