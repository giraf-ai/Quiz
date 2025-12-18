
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const crypto = require('crypto');
const { supabase } = require('./supabase');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'admin';

// --- In-Memory Echtzeit-State pro PIN (MVP) ---
const sessionsMem = new Map(); // pin -> { sessionId, quiz, status, idx, players: Map(socketId->{playerId,nick,score}), answers: Map(idx -> Map(socketId -> {optionIds, timeMs})) }

function requireAdmin(req, res, next) {
  const key = req.headers['x-admin-secret'];
  if (!key || key !== ADMIN_SECRET) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

function generatePin() {
  return (Math.floor(100000 + Math.random() * 900000)).toString();
}

async function loadFullQuiz(quizId) {
  const { data: quiz } = await supabase.from('quizzes').select('*').eq('id', quizId).single();
  const { data: questions } = await supabase.from('questions').select('*').eq('quiz_id', quizId).order('created_at');
  const qIds = (questions || []).map(q => q.id);
  const { data: options } = await supabase.from('options').select('*').in('question_id', qIds.length ? qIds : ['00000000-0000-0000-0000-000000000000']);
  const qWithOpts = (questions || []).map(q => ({ 
    id: q.id, text: q.text, timeLimit: q.time_limit, 
    options: (options || []).filter(o => o.question_id === q.id).map(o => ({ id: o.id, text: o.text, isCorrect: o.is_correct }))
  }));
  return { id: quiz.id, title: quiz.title, questions: qWithOpts };
}

// ---- Admin: Quiz CRUD ----
app.post('/api/quizzes', requireAdmin, async (req, res) => {
  try {
    const { title, questions = [], ownerEmail = null } = req.body;
    const { data: quiz, error: e1 } = await supabase
      .from('quizzes')
      .insert({ title, owner_email: ownerEmail })
      .select()
      .single();
    if (e1) return res.status(400).json({ error: e1.message });

    for (const q of questions) {
      const { data: qRow, error: eQ } = await supabase
        .from('questions')
        .insert({ quiz_id: quiz.id, text: q.text, time_limit: q.timeLimit || 20000 })
        .select()
        .single();
      if (eQ) return res.status(400).json({ error: eQ.message });

      for (const o of q.options || []) {
        const { error: eO } = await supabase
          .from('options')
          .insert({ question_id: qRow.id, text: o.text, is_correct: !!o.isCorrect });
        if (eO) return res.status(400).json({ error: eO.message });
      }
    }
    res.status(201).json(quiz);
  } catch (err) {
    res.status(500).json({ error: 'Serverfehler', details: err.message });
  }
});

app.get('/api/quizzes', requireAdmin, async (req, res) => {
  const { data, error } = await supabase.from('quizzes').select('*').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

app.get('/api/quizzes/:id', async (req, res) => {
  const quizId = req.params.id;
  const { data: quiz, error: e1 } = await supabase.from('quizzes').select('*').eq('id', quizId).single();
  if (e1 || !quiz) return res.status(404).json({ error: 'Quiz nicht gefunden' });

  const { data: questions, error: e2 } = await supabase.from('questions').select('*').eq('quiz_id', quizId).order('created_at');
  if (e2) return res.status(500).json({ error: e2.message });

  const qIds = (questions || []).map(q => q.id);
  const { data: options, error: e3 } = await supabase.from('options').select('*').in('question_id', qIds.length ? qIds : ['00000000-0000-0000-0000-000000000000']);
  if (e3) return res.status(500).json({ error: e3.message });

  const qWithOpts = (questions || []).map(q => ({ 
    id: q.id, text: q.text, timeLimit: q.time_limit, 
    options: (options || []).filter(o => o.question_id === q.id).map(o => ({ id: o.id, text: o.text, isCorrect: o.is_correct }))
  }));
  res.json({ ...quiz, questions: qWithOpts });
});

// ---- Sessions ----
app.get('/api/sessions', requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('sessions')
    .select('id,pin,status,created_at,ended_at,quiz_id')
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

app.post('/api/sessions', requireAdmin, async (req, res) => {
  const { quizId } = req.body;
  const { data: quiz, error: eQ } = await supabase.from('quizzes').select('*').eq('id', quizId).single();
  if (eQ || !quiz) return res.status(400).json({ error: 'Ungültiges Quiz' });

  const pin = generatePin();
  const { data: session, error: eS } = await supabase
    .from('sessions')
    .insert({ quiz_id: quizId, pin, status: 'lobby' })
    .select()
    .single();
  if (eS) return res.status(500).json({ error: eS.message });

  const fullQuiz = await loadFullQuiz(quizId);
  sessionsMem.set(pin, { sessionId: session.id, quiz: fullQuiz, status: 'lobby', idx: -1, players: new Map(), answers: new Map() });

  res.status(201).json({ pin, sessionId: session.id });
});

app.get('/api/sessions/:id/results', requireAdmin, async (req, res) => {
  const sessionId = req.params.id;
  const { data: players, error: eP } = await supabase
    .from('players')
    .select('id,nickname,score,joined_at')
    .eq('session_id', sessionId);
  if (eP) return res.status(500).json({ error: eP.message });

  const { data: answers, error: eA } = await supabase
    .from('answers')
    .select('player_id,question_id,is_correct,time_ms,points,created_at,option_ids')
    .eq('session_id', sessionId);
  if (eA) return res.status(500).json({ error: eA.message });

  res.json({ players: players || [], answers: answers || [] });
});

app.get('/api/sessions/:id/export.csv', requireAdmin, async (req, res) => {
  const sessionId = req.params.id;
  const { data: answers, error: eA } = await supabase
    .from('answers')
    .select('player_id,question_id,is_correct,time_ms,points,created_at,option_ids')
    .eq('session_id', sessionId);
  if (eA) return res.status(500).json({ error: eA.message });

  const { data: players } = await supabase.from('players').select('id,nickname,score').eq('session_id', sessionId);

  const rows = [];
  rows.push('player_nickname,player_id,question_id,is_correct,time_ms,points,option_ids,created_at');
  for (const a of (answers || [])) {
    const p = (players || []).find(x => x.id === a.player_id);
    rows.push([
      safeCsv(p?.nickname),
      safeCsv(a.player_id),
      safeCsv(a.question_id),
      a.is_correct === true ? 'true' : a.is_correct === false ? 'false' : '',
      a.time_ms if a.time_ms is not None else '',
      a.points if a.points is not None else 0,
      safeCsv(JSON.stringify(a.option_ids || [])),
      safeCsv(a.created_at)
    ].join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.send(rows.join('
'));
});

function safeCsv(s) {
  if (s == null) return '';
  const t = String(s);
  if (/[",
]/.test(t)) return `"${t.replace(/"/g, '""')}"`;
  return t;
}

// ---- Socket.IO Echtzeit ----
io.on('connection', (socket) => {
  socket.on('session:join', async ({ pin, nickname }, cb) => {
    const mem = sessionsMem.get(pin);
    if (!mem || mem.status === 'ended') return cb?.({ ok: false, error: 'Session nicht gefunden' });
    socket.join(pin);

    // Spieler DB-Eintrag
    const { data: player, error: eP } = await supabase
      .from('players')
      .insert({ session_id: mem.sessionId, nickname, score: 0 })
      .select()
      .single();
    if (eP) return cb?.({ ok: false, error: eP.message });

    mem.players.set(socket.id, { playerId: player.id, nickname, score: 0 });
    io.to(pin).emit('player:joined', { nickname, count: mem.players.size });
    cb?.({ ok: true });
  });

  socket.on('session:start', async ({ pin }, cb) => {
    const mem = sessionsMem.get(pin);
    if (!mem || mem.status !== 'lobby') return cb?.({ ok: false });
    mem.status = 'running';
    mem.idx = 0;
    await supabase.from('sessions').update({ status: 'running' }).eq('id', mem.sessionId);
    io.to(pin).emit('question:show', showPayload(mem.quiz.questions[mem.idx]));
    mem.answers.set(mem.idx, new Map());
    cb?.({ ok: true });
  });

  socket.on('answer:submit', async ({ pin, optionIds, timeMs }, cb) => {
    const mem = sessionsMem.get(pin);
    if (!mem || mem.status !== 'running') return cb?.({ ok: false });

    const answersMap = mem.answers.get(mem.idx);
    if (!answersMap) return cb?.({ ok: false });
    if (answersMap.has(socket.id)) return cb?.({ ok: true }); // nur erste Antwort zählt

    const player = mem.players.get(socket.id);
    if (!player) return cb?.({ ok: false });

    // DB speichern (ohne Bewertung, folgt beim "next")
    const currentQ = mem.quiz.questions[mem.idx];
    await supabase.from('answers').insert({
      session_id: mem.sessionId,
      question_id: currentQ.id,
      player_id: player.playerId,
      option_ids: optionIds,
      time_ms: timeMs
    });

    answersMap.set(socket.id, { optionIds, timeMs });
    cb?.({ ok: true });
  });

  socket.on('question:next', async ({ pin }, cb) => {
    const mem = sessionsMem.get(pin);
    if (!mem || mem.status !== 'running') return cb?.({ ok: false });

    const q = mem.quiz.questions[mem.idx];
    const answersMap = mem.answers.get(mem.idx) || new Map();
    const correctSet = new Set(q.options.filter(o => o.isCorrect).map(o => o.id));

    // auswerten & Punkte vergeben
    for (const [sid, a] of answersMap.entries()) {
      const p = mem.players.get(sid);
      if (!p) continue;
      const isCorrect = a.optionIds.length === correctSet.size && a.optionIds.every(id => correctSet.has(id));
      const base = isCorrect ? 1000 : 0;
      const speed = isCorrect ? Math.max(0, 500 - Math.min(500, (a.timeMs ?? 500))) : 0;
      const points = base + speed;
      p.score += points;

      // DB: Answer updaten + Player score
      await supabase
        .from('answers')
        .update({ is_correct: isCorrect, points })
        .eq('session_id', mem.sessionId)
        .eq('question_id', q.id)
        .eq('player_id', p.playerId);

      await supabase
        .from('players')
        .update({ score: p.score })
        .eq('id', p.playerId);
    }

    io.to(pin).emit('scoreboard:update', scoreboardPayload(mem));

    // nächste Frage oder Ende
    mem.idx += 1;
    if (mem.idx < mem.quiz.questions.length) {
      io.to(pin).emit('question:show', showPayload(mem.quiz.questions[mem.idx]));
      mem.answers.set(mem.idx, new Map());
    } else {
      mem.status = 'ended';
      await supabase.from('sessions').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', mem.sessionId);
      io.to(pin).emit('session:end', scoreboardPayload(mem));
    }

    cb?.({ ok: true });
  });

  socket.on('disconnect', () => {
    for (const [pin, mem] of sessionsMem.entries()) {
      if (mem.players.delete(socket.id)) {
        io.to(pin).emit('player:left', { count: mem.players.size });
      }
    }
  });
});

function showPayload(q) {
  return { id: q.id, text: q.text, options: q.options.map(o => ({ id: o.id, text: o.text })), timeLimit: q.timeLimit || 20000 };
}
function scoreboardPayload(mem) {
  const board = [...mem.players.values()]
    .map(p => ({ nickname: p.nickname, score: p.score }))
    .sort((a,b) => b.score - a.score)
    .slice(0, 10);
  return { top: board };
}

server.listen(PORT, () => console.log(`Server listening on ${PORT}`));
