import { useEffect, useRef, useState } from 'react'
import Art from './Art.jsx'
import { LIMITS } from './link.js'
import { drawCard, makeCard } from './scene.js'

const MISSING = {
  to: 'Add their name.',
  from: 'Add your name.',
  note: 'Write a few words first.',
}

const CAT_ROWS = 2

/** Peeks over the card while you type, and ducks when you stop. */
function SnowCat({ typing }) {
  const [blink, setBlink] = useState(false)
  useEffect(() => {
    if (!typing) return
    const id = setInterval(() => {
      setBlink(true)
      setTimeout(() => setBlink(false), 160)
    }, 1700)
    return () => clearInterval(id)
  }, [typing])
  return (
    <div className="cat" aria-hidden="true">
      <pre className={typing ? 'is-up' : ''}>{` /\\_/\\ \n( ${blink ? '-.-' : 'o.o'} )`}</pre>
    </div>
  )
}

export default function Write({ replyTo, onSeal }) {
  const [draft, setDraft] = useState({ to: replyTo, note: '', from: '' })
  const [missing, setMissing] = useState(null)
  const [typing, setTyping] = useState(false)
  const typingTimer = useRef(0)
  const formRef = useRef(null)

  useEffect(() => () => clearTimeout(typingTimer.current), [])

  function change({ target }) {
    setDraft({ ...draft, [target.name]: target.value })
    if (missing === target.name) setMissing(null)
    setTyping(true)
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => setTyping(false), 2600)
  }

  function submit(event) {
    event.preventDefault()
    const empty = Object.keys(LIMITS).find((field) => !draft[field].trim())
    if (empty) {
      setMissing(empty)
      formRef.current.elements[empty].focus()
      return
    }
    onSeal({ to: draft.to.trim(), note: draft.note.trim(), from: draft.from.trim() })
  }

  const field = (name) => ({
    id: name,
    name,
    value: draft[name],
    maxLength: LIMITS[name],
    onChange: change,
    autoComplete: 'off',
    'aria-invalid': missing === name,
    'aria-describedby': missing === name ? `${name}-error` : undefined,
  })
  const error = (name) =>
    missing === name && <p id={`${name}-error`} className="error">{MISSING[name]}</p>

  const preview = makeCard(
    {
      to: draft.to.trim() || '...',
      note: draft.note.trim() || 'Your note shows up here.',
      from: draft.from.trim() || '...',
    },
    4,
  )
  const blank = Object.keys(LIMITS).filter((name) => !draft[name].trim())

  return (
    <main className="write">
      <h1>Send a letter through the snow</h1>
      <div
        className={`preview ${blank.map((name) => `no-${name}`).join(' ')}`}
        style={{ '--rows': preview.height + CAT_ROWS }}
      >
        <SnowCat typing={typing} />
        <Art rows={drawCard(preview)} />
      </div>
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="names">
          <div>
            <label htmlFor="to">Who is it for?</label>
            <input {...field('to')} />
            {error('to')}
          </div>
          <div>
            <label htmlFor="from">Your name</label>
            <input {...field('from')} />
            {error('from')}
          </div>
        </div>
        <div className="label-row">
          <label htmlFor="note">Your note</label>
          <span>{draft.note.length}/{LIMITS.note}</span>
        </div>
        <textarea rows={2} {...field('note')} />
        {error('note')}
        <button className="main-button">Seal my letter</button>
      </form>
    </main>
  )
}
