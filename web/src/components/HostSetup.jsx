
import React from 'react'
import { API_URL } from '../api'

export default function HostSetup({ onPin }) {
  const [admin, setAdmin] = React.useState('')
  const [title, setTitle] = React.useState('Arbeitssicherheit – Demo')
  const [questions, setQuestions] = React.useState([
    { text:'Welche Farbe kennzeichnet Verbote?', timeLimit:20000, options:[
      { text:'Blau', isCorrect:false },
      { text:'Rot', isCorrect:true },
      { text:'Gelb', isCorrect:false },
      { text:'Grün', isCorrect:false },
    ] }
  ])
  const [status, setStatus] = React.useState('')

  const addQuestion = () => setQuestions(q => [...q, { text:'', timeLimit:20000, options:[{text:'',isCorrect:false}]}])
  const addOption = (qi) => setQuestions(q => {
    const copy = [...q]
    copy[qi].options.push({ text:'', isCorrect:false })
    return copy
  })

  const createSession = async () => {
    setStatus('Erstelle Quiz …')
    const quiz = await fetch(`${API_URL}/api/quizzes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': admin },
      body: JSON.stringify({ title, questions })
    }).then(r => r.json())

    if (quiz.error) { setStatus('Fehler: ' + quiz.error); return; }

    setStatus('Erstelle Session …')
    const session = await fetch(`${API_URL}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': admin },
      body: JSON.stringify({ quizId: quiz.id })
    }).then(r => r.json())

    if (session.error) { setStatus('Fehler: ' + session.error); return; }

    setStatus(`PIN erstellt: ${session.pin}`)
    onPin(session.pin)
  }

  return (
    <div className="card">
      <h2>Host – Quiz erstellen & Session starten</h2>
      <input placeholder="Admin-Secret" value={admin} onChange={e=>setAdmin(e.target.value)} />
      <input placeholder="Quiz-Titel" value={title} onChange={e=>setTitle(e.target.value)} />
      {questions.map((q,qi)=>(
        <div key={qi} className="card">
          <input placeholder="Fragentext" value={q.text} onChange={e=>{
            const v=e.target.value; setQuestions(prev=>prev.map((pq,i)=> i===qi?{...pq,text:v}:pq))
          }} />
          <input type="number" placeholder="Zeitlimit (ms)" value={q.timeLimit} onChange={e=>{
            const v=Number(e.target.value); setQuestions(prev=>prev.map((pq,i)=> i===qi?{...pq,timeLimit:v}:pq))
          }} />
          {q.options.map((o,oi)=>(
            <div key={oi} className="flex">
              <input placeholder="Option" value={o.text} onChange={e=>{
                const v=e.target.value; setQuestions(prev=>{
                  const copy=[...prev]; copy[qi].options[oi]={...copy[qi].options[oi],text:v}; return copy;
                })
              }} />
              <label>
                <input type="checkbox" checked={o.isCorrect} onChange={e=>{
                  const v=e.target.checked; setQuestions(prev=>{
                    const copy=[...prev]; copy[qi].options[oi]={...copy[qi].options[oi],isCorrect:v}; return copy;
                  })
                }}/>
                richtig
              </label>
            </div>
          ))}
          <button onClick={()=>addOption(qi)}>Option hinzufügen</button>
        </div>
      ))}
      <button onClick={addQuestion}>Frage hinzufügen</button>
      <hr/>
      <button onClick={createSession}>Quiz + Session erstellen</button>
      <p>{status}</p>
    </div>
  )
}
