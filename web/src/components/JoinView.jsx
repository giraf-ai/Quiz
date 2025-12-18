
import React from 'react'

export default function JoinView({ socket, onJoined }) {
  const [pin, setPin] = React.useState('')
  const [nick, setNick] = React.useState('')
  const [status, setStatus] = React.useState('')

  const join = () => {
    socket.emit('session:join', { pin, nickname: nick }, (resp) => {
      if (resp?.ok) { onJoined(socket, pin, nick); }
      else setStatus(resp?.error || 'Fehler beim Beitreten')
    });
  };

  return (
    <div className="card">
      <h2>Quiz beitreten</h2>
      <input placeholder="PIN" value={pin} onChange={e=>setPin(e.target.value)} />
      <input placeholder="Nickname" value={nick} onChange={e=>setNick(e.target.value)} />
      <button onClick={join}>Beitreten</button>
      <p style={{color:'crimson'}}>{status}</p>
      <p style={{fontSize:12}}>Tipp: Die PIN zeigt der Host an.</p>
    </div>
  )
}
