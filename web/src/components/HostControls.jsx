
import React from 'react'

export default function HostControls({ socket, pin }) {
  const start = () => socket.emit('session:start', { pin }, (r)=>console.log(r))
  const next = () => socket.emit('question:next', { pin }, (r)=>console.log(r))
  return (
    <div className="card">
      <h2>Host-Steuerung</h2>
      <p>PIN: <b>{pin}</b></p>
      <button onClick={start}>Start</button>
      <button onClick={next}>Nächste Frage</button>
      <p style={{fontSize:12}}>Lass die Teilnehmenden die PIN eingeben und beobachte die Rangliste.</p>
    </div>
  )
}
