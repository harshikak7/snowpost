import { useEffect, useMemo, useState } from 'react'
import Envelope from './Envelope.jsx'
import Sealed from './Sealed.jsx'
import Snow from './Snow.jsx'
import Write from './Write.jsx'
import { decodeLetter } from './link.js'

const readCode = () => location.hash.slice(1)

export default function App() {
  const [code, setCode] = useState(readCode)
  const [sealed, setSealed] = useState(null)
  const [replyTo, setReplyTo] = useState('')
  const letter = useMemo(() => (code ? decodeLetter(code) : null), [code])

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
  if (letter) {
    screen = <Envelope key={code} letter={letter} onReply={() => write(letter.from)} />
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
