
import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'
import JoinView from './components/JoinView.jsx'
import PlayerView from './components/PlayerView.jsx'
import HostControls from './components/HostControls.jsx'
import HostSetup from './components/HostSetup.jsx'
import Admin from './components/Admin.jsx'
import { io } from 'socket.io-client'
import { API_URL } from './api'

function App() {
  const [socket, setSocket] = React.useState(null)
  const [pin, setPin] = React.useState('')
  const [nick, setNick] = React.useState('')
  const [role, setRole] = React.useState('player') // player | host | admin

  React.useEffect(() => {
    const s = io(API_URL)
    setSocket(s)
    return () => s.disconnect()
  }, [])

  return (
    <div className="container">
      <h1>Kurs-Quiz</h1>
      <div className="card flex">
        <button onClick={() => setRole('player')}>Ich bin Spieler</button>
        <button onClick={() => setRole('host')}>Ich bin Host</button>
        <button onClick={() => setRole('admin')}>Admin</button>
      </div>

      {role === 'player' && (
        <>
          {!nick && <JoinView onJoined={(s, newPin, newNick) => { setPin(newPin); setNick(newNick) }} socket={socket} />}
          {nick && <PlayerView socket={socket} pin={pin} nick={nick} />}
        </>
      )}

      {role === 'host' && <HostSetup onPin={(p)=>setPin(p)} />}
      {role === 'host' && pin && <HostControls socket={socket} pin={pin} />}

      {role === 'admin' && <Admin />}
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />)
