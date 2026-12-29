// Draws the envelope opening as a grid of characters.
// Everything here is a pure function of (card, elapsed milliseconds).
//
// Rows are counted from the envelope's top edge: 0 is the edge, 1..6 the body,
// 7 the ground, and negative rows are the space the flap and card rise into.

export const COLS = 25
const GROUND = 7
const FLAP_HEIGHT = 4
const TEXT_WIDTH = 17
const CARD_LEFT = 2

export const SEAL = { row: 3, col: 11, width: 3 }

const EDGE = ' _______________________ '
const SIDE = '|                       |'
const BASE = '|_______________________|'

const FLAPS = {
  closed: {
    top: 1,
    rows: [
      '|\\                     /|',
      '|  \\                 /  |',
      '|    \\             /    |',
      "|      '._______.'      |",
    ],
  },
  lifting: {
    top: 1,
    rows: [
      "|'-.                 .-'|",
      "|   '-.___________.-'   |",
    ],
  },
  level: { top: 0, rows: [EDGE] },
  rising: {
    top: -2,
    rows: [
      '       ___________       ',
      "    .-'           '-.    ",
      " .-'_________________'-. ",
    ],
  },
  open: {
    top: -4,
    rows: [
      '         _______         ',
      "       .'       '.       ",
      '     /             \\     ',
      '   /                 \\   ',
      ' /_____________________\\ ',
    ],
  },
}

// [start time, flap, seal pieces as [row, col, text]]
const KEYFRAMES = [
  [0, 'closed', [[3, 11, '(/)']]], // seal cracks
  [240, 'closed', [[3, 10, "(' .)"]]],
  [380, 'closed', [[4, 9, '(,'], [5, 12, '*'], [4, 14, '.)']]],
  [460, 'closed', [[6, 9, '(,'], [7, 12, '*'], [6, 14, '.)']]],
  [540, 'closed', [[7, 8, '(,  *  .)']]],
  [700, 'lifting', [[7, 8, '(,  *  .)']]], // flap lifts
  [830, 'level', [[7, 8, '(,  *  .)']]],
  [920, 'rising', [[7, 8, '(,  *  .)']]],
  [1030, 'open', [[7, 8, '(,  *  .)']]], // flap open
]
const SEALED = [0, 'closed', [[SEAL.row, SEAL.col, '(*)']]]

const SLIDE_START = 1350
const SLIDE_MS_PER_ROW = 110
const TYPE_MS = 42

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const graphemes = (text) => Array.from(segmenter.segment(text), (s) => s.segment)

// Width in columns. Courier covers plain Latin; emoji and other scripts fall back
// to fonts with their own widths, so those are measured.
let ruler
function widthOf(text) {
  if (/^[\x20-\x7e]*$/.test(text) || typeof document === 'undefined') return text.length
  if (!ruler) {
    ruler = document.createElement('canvas').getContext('2d')
    ruler.font = "100px 'Courier Prime', 'Courier New', monospace"
  }
  return ruler.measureText(text).width / 60
}

function wrap(text, width) {
  const lines = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    if (line && widthOf(`${line} ${word}`) <= width) {
      line += ` ${word}`
      continue
    }
    if (line) lines.push(line)
    line = ''
    if (widthOf(word) <= width) {
      line = word
      continue
    }
    for (const ch of graphemes(word)) {
      if (line && widthOf(line + ch) > width) {
        lines.push(line)
        line = ''
      }
      line += ch
    }
  }
  if (line) lines.push(line)
  return lines
}

export function makeCard({ to, note, from }, minNoteLines = 0) {
  const line = (part, text, indent = 0) => ({ part, indent, letters: graphemes(text) })
  const noteLines = wrap(note, TEXT_WIDTH)
  while (noteLines.length < minNoteLines) noteLines.push('')
  const text = [
    ...wrap(`Dear ${to},`, TEXT_WIDTH).map((t) => line('to', t)),
    line('gap', ''),
    ...noteLines.map((t) => line('note', t)),
    line('gap', ''),
    ...wrap(`- ${from}`, TEXT_WIDTH).map((t) =>
      line('from', t, Math.max(0, Math.floor(TEXT_WIDTH - widthOf(t)))),
    ),
  ]
  const letters = text.reduce((n, { letters }) => n + letters.length, 0)
  const height = text.length + 2
  const slideMs = height * SLIDE_MS_PER_ROW
  // Typing begins once the card is halfway out.
  const typeStart = SLIDE_START + slideMs * 0.3
  return {
    text,
    letters,
    height,
    slideMs,
    typeStart,
    duration: Math.max(SLIDE_START + slideMs, typeStart + letters * TYPE_MS) + 300,
    rowsAbove: Math.max(height, FLAP_HEIGHT),
    rows: Math.max(height, FLAP_HEIGHT) + GROUND + 1,
  }
}

export const slideStart = SLIDE_START

/** The card as rows of { tone, text, width? } runs. A run with a width is the
 *  writer's own text, boxed so odd-width letters cannot push the border around. */
export function drawCard(card, typed = Infinity, caret = false) {
  const rule = '-'.repeat(TEXT_WIDTH + 2)
  let left = typed
  let caretPlaced = !caret
  const body = card.text.map(({ part, indent, letters }) => {
    const shown = Math.min(left, letters.length)
    left -= shown
    let text = ' '.repeat(indent) + letters.slice(0, shown).join('')
    if (!caretPlaced && shown < letters.length) {
      text += '_'
      caretPlaced = true
    }
    return [
      { tone: 'card', text: '| ' },
      { tone: `card ${part}`, text, width: TEXT_WIDTH },
      { tone: 'card', text: ' |' },
    ]
  })
  return [
    [{ tone: 'card', text: `.${rule}.` }],
    ...body,
    [{ tone: 'card', text: `'${rule}'` }],
  ]
}

// Snow lying on the envelope: a mound from just above the edge to the ground.
const MOUND = [
  [-1, 5, 19],
  ...Array.from({ length: GROUND + 1 }, (_, row) => [row, 0, COLS - 1]),
]
export const SNOW_CELLS = MOUND.flatMap(([row, from, to]) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    row,
    col: from + i,
    key: `${row},${from + i}`,
  })),
)

function snowAt(row, col) {
  const n = Math.abs(Math.sin(row * 127.1 + col * 311.7) * 43758.5453) % 1
  return [n < 0.45 ? '*' : n < 0.75 ? '.' : "'", (n * 10) % 1 < 0.7 ? 'snow' : 'far']
}

/** ms === null means still sealed. covered is a Set of SNOW_CELLS keys. */
export function drawScene(card, ms, covered) {
  const grid = Array.from({ length: card.rows }, () =>
    Array.from({ length: COLS }, () => [' ', '']),
  )
  // Spaces are transparent unless the piece is solid.
  const put = (row, col, text, tone, solid = false) => {
    const cells = grid[row + card.rowsAbove]
    ;[...text].forEach((ch, i) => {
      if (solid || ch !== ' ') cells[col + i] = [ch, tone]
    })
  }

  const [, flapName, seal] =
    ms === null ? SEALED : KEYFRAMES.findLast(([start]) => ms >= start)
  const flap = FLAPS[flapName]

  put(0, 0, EDGE, 'paper')
  for (let row = 1; row <= 5; row++) put(row, 0, SIDE, 'paper')
  put(6, 0, BASE, 'paper')
  flap.rows.forEach((text, i) => put(flap.top + i, 0, text, 'paper', flap.top + i === 0))
  seal.forEach(([row, col, text]) => put(row, col, text, 'seal'))

  if (covered?.size) {
    for (const { row, col, key } of SNOW_CELLS) {
      if (covered.has(key)) put(row, col, ...snowAt(row, col))
    }
  }

  const rows = grid.map((cells) => {
    const runs = []
    for (const [ch, tone] of cells) {
      const last = runs.at(-1)
      if (last?.tone === tone) last.text += ch
      else runs.push({ tone, text: ch })
    }
    return runs
  })

  if (ms !== null && ms >= SLIDE_START) {
    const t = Math.min(1, (ms - SLIDE_START) / card.slideMs)
    const lift = Math.round((1 - (1 - t) ** 2) * card.height)
    const typed = Math.max(0, Math.floor((ms - card.typeStart) / TYPE_MS))
    // Rows at or below the envelope's edge are still tucked inside it. The card
    // is wide enough that nothing of the flap shows beside it.
    drawCard(card, typed, ms >= card.typeStart)
      .slice(0, lift)
      .forEach((runs, i) => {
        rows[card.rowsAbove + i - lift] = [{ tone: '', text: ' '.repeat(CARD_LEFT) }, ...runs]
      })
  }

  return rows
}
