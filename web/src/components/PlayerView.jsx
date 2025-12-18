
import React from 'react'

export default function PlayerView({ socket, pin, nick }) {
  const [question, setQuestion] = React.useState(null)
  const [scoreboard, setScoreboard] = React.useState([])
  const [startedAt, setStartedAt] = React.useState(0)

  React.useEffect(() => {
    const onShow = (q) => { setQuestion(q); setStartedAt(Date.now()); }
    socket.on('question:show', onShow)
    socket.on('scoreboard:update', ({ top }) => setScoreboard(top))
    socket.on('session:end', ({ top }) => { setQuestion(null); setScoreboard(top); })
    return () => {
      socket.off('question:show', onShow)
      socket.off('scoreboard:update')
      socket.off('session:end')
    }
  }, [socket])

  const answer = (optionId) => {
    const timeMs = Date.now() - startedAt
    socket.emit('answer:submit', { pin, optionIds: [optionId], timeMs })
  }

  return (
    <div className="card">
      <h2>Hallo {nick}</h2>
      {question ? (
        <div>
          <h3>{question.text}</h3>
          {question.options.map(o =>
            <button key={o.id} onClick={() => answer(o.id)} style={{display:'block',margin:'8px 0'}}>{o.text}</button>
          )}
        </div>
      ) : <p>Warte auf Frage …</p>}

      <h3>Rangliste (Top 10)</h3>
      <ol>{scoreboard.map((p,i)=><li key={i}>{p.nickname} – {p.score}</li>)}</ol>
    </div>
  )
}
