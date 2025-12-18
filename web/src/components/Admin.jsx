
import React from 'react'
import { API_URL } from '../api'

export default function Admin() {
  const [admin, setAdmin] = React.useState('')
  const [quizzes, setQuizzes] = React.useState([])
  const [sessions, setSessions] = React.useState([])
  const [selectedSession, setSelectedSession] = React.useState(null)
  const [results, setResults] = React.useState(null)

  const loadQuizzes = async () => {
    const data = await fetch(`${API_URL}/api/quizzes`, { headers: { 'x-admin-secret': admin } }).then(r => r.json())
    if (!data.error) setQuizzes(data)
  }

  const loadSessions = async () => {
    const data = await fetch(`${API_URL}/api/sessions`, { headers: { 'x-admin-secret': admin } }).then(r => r.json())
    if (!data.error) setSessions(data)
  }

  const loadResults = async (sessionId) => {
    const data = await fetch(`${API_URL}/api/sessions/${sessionId}/results`, { headers: { 'x-admin-secret': admin } }).then(r=>r.json())
    setResults(data)
  }

  const exportCSV = () => {
    if (!selectedSession) return
    window.open(`${API_URL}/api/sessions/${selectedSession}/export.csv`, '_blank')
  }

  return (
    <div className="card">
      <h2>Admin – Auswertungen & Verwaltung</h2>
      <input placeholder="Admin-Secret" value={admin} onChange={e=>setAdmin(e.target.value)} />
      <div className="flex">
        <button onClick={loadQuizzes}>Quizzes laden</button>
        <button onClick={loadSessions}>Sessions laden</button>
      </div>
      <div className="grid2">
        <div>
          <h3>Quizzes</h3>
          <ul>{quizzes.map(q => <li key={q.id}>{q.title} (erstellt: {new Date(q.created_at).toLocaleString()})</li>)}</ul>
        </div>
        <div>
          <h3>Sessions</h3>
          <ul>
            {sessions.map(s => (
              <li key={s.id}>
                <label>
                  <input type="radio" name="session" value={s.id} onChange={()=>setSelectedSession(s.id)} />
                  PIN {s.pin} – Status {s.status} – {new Date(s.created_at).toLocaleString()}
                </label>
              </li>
            ))}
          </ul>
          <div className="flex">
            <button onClick={()=>loadResults(selectedSession)} disabled={!selectedSession}>Ergebnisse laden</button>
            <button onClick={exportCSV} disabled={!selectedSession}>CSV exportieren</button>
          </div>

          {results && (
            <>
              <h4>Teilnehmende (Scores)</h4>
              <ul>{(results.players||[]).map(p=> <li key={p.id}>{p.nickname} – {p.score}</li>)}</ul>
              <h4>Antworten</h4>
              <ul style={{maxHeight:300,overflow:'auto'}}>
                {(results.answers||[]).map((a,i)=>(
                  <li key={i}>Player {a.player_id}, Frage {a.question_id}, korrekt: {String(a.is_correct)}, Punkte: {a.points}, Zeit(ms): {a.time_ms}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
