import { useEffect, useState } from 'react'
import Envelope from './Envelope.jsx'
import Sealed from './Sealed.jsx'
import Snow from './Snow.jsx'
import Write from './Write.jsx'
import { findLetter } from './link.js'

const readCode = () => location.hash.slice(1)

export default function App() {
  const [code, setCode] = useState(readCode)
  const [sealed, setSealed] = useState(null)
  const [replyTo, setReplyTo] = useState('')
  // What the code in the link led to: { code, letter } or { code, failed: true }.
  const [found, setFound] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!code) return
    let current = true
    setFound(null)
    findLetter(code).then(
      (letter) => current && setFound({ code, letter }),
      () => current && setFound({ code, failed: true }),
    )
    return () => {
      current = false
    }
  }, [code, attempt])

  useEffect(() => {
    function onNavigate() {
      setCode(readCode())
      setSealed(null)
    }
    // popstate also fires when only the hash changes.
    addEventListener('popstate', onNavigate)
    return () => removeEventListener('popstate', onNavigate)
  }, [])

  function write(to = '') {
    if (code) history.pushState(null, '', location.pathname + location.search)
    setCode('')
    setSealed(null)
    setReplyTo(to)
    scrollTo(0, 0)
  }

  function seal(next) {
    setSealed(next)
    scrollTo(0, 0)
  }

  let screen
  if (code && found?.code !== code) {
    screen = (
      <main className="lost">
        <p role="status">Looking for your letter...</p>
      </main>
    )
  } else if (code && found.failed) {
    screen = (
      <main className="lost">
        <h1>The snow is too thick right now</h1>
        <p>Your letter could not be reached. Check your connection and try again.</p>
        <button className="main-button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
      </main>
    )
  } else if (code && found.letter) {
    screen = (
      <Envelope key={code} letter={found.letter} onReply={() => write(found.letter.from)} />
    )
  } else if (code) {
    screen = (
      <main className="lost">
        <h1>This letter got lost in the snow</h1>
        <p>The link may have been cut short. Ask your friend to send it again.</p>
        <button className="main-button" onClick={() => write()}>Write a letter</button>
      </main>
    )
  } else if (sealed) {
    screen = <Sealed letter={sealed} onAgain={() => write()} />
  } else {
    screen = <Write replyTo={replyTo} onSeal={seal} />
  }

  return (
    <>
      <Snow />
      {screen}
    </>
  )
}
