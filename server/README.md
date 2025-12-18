
# Quiz Server (Express + Socket.IO + Supabase)

## ENV
- `PORT`
- `ADMIN_SECRET` (für Admin-Routen)
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`

## Start lokal
```bash
cp .env.example .env
npm install
npm run dev
```

## Admin-API
- POST `/api/quizzes` (Header: `x-admin-secret: ADMIN_SECRET`)
- GET `/api/quizzes` (Header: `x-admin-secret`)
- GET `/api/quizzes/:id`
- GET `/api/sessions` (Header: `x-admin-secret`) → Liste der Sessions
- POST `/api/sessions` (Header: `x-admin-secret`) → { pin, sessionId }
- GET `/api/sessions/:id/results` (Header: `x-admin-secret`)
- GET `/api/sessions/:id/export.csv` (Header: `x-admin-secret`)

## Socket Events
- `session:join` → { pin, nickname }
- `session:start` → { pin }
- `answer:submit` → { pin, optionIds, timeMs }
- `question:next` → { pin }

## Hinweise
- Ergebnisse werden in der DB gespeichert und sind später abrufbar/exportierbar.
- Für ~60 Teilnehmende reicht die Render Free-Instanz aus (kurzer „Aufwach“-Delay möglich).
