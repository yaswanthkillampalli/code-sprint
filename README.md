# Code Sprint

Online coding assessment platform with:
- Vite + React + TypeScript frontend ([frontend](frontend))
- Express + MongoDB backend ([backend](backend))

## Features

- Participant login, waiting room, and fullscreen-guarded assessment flow
- LeetCode-style resizable code editor (Monaco Editor) with multi-language support (C++, Python, Java) and terminal-style error output
- Participant progress dashboard with live countdown timer, score tracking, and testcase completion
- Admin control panel for managing assessments, question bank, test cases, code templates, and live leaderboard
- Light & dark theme toggle across all pages
- Environment-based branding for title, provider, and logo

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Monaco Editor
- **Backend**: Express, Mongoose, JWT, Judge0
- **Database**: MongoDB

## Screenshots

### Participant Assessment & Coding UI

#### Assessment Overview & Timer
![Participant Score and Question Progress](photos/score_of_user_and_details_of_completed_questions.png)

#### LeetCode-Style Code Editor & Results
![LeetCode-Style Program Editor](photos/program-editor.png)

### Admin Control Panel

#### Assessment Management
![Admin Assessment Details](photos/assessment_details.png)

#### Live Leaderboard
![Admin Live Leaderboard](photos/live_leaderboard.png)

#### Question Bank — Problem Details
![Admin Question Bank - Problem Details](photos/problem_details.png)

#### Question Bank — Test Cases
![Admin Question Bank - Test Cases](photos/test_Cases.png)

#### Question Bank — Code Templates
![Admin Question Bank - Code Templates](photos/question-list__code-templates.png)

## Project Structure

- Frontend app: [frontend/src](frontend/src)
- Backend API: [backend](backend)
- Screenshots: [photos](photos)

## Environment Setup

### 1. Frontend env

Create `frontend/.env.local` (or `frontend/.env`) if you want to override defaults:

- `VITE_APP_TITLE` (optional, default: `Code Sprint 2026`)
- `VITE_PROVIDER_NAME` (optional, default: `Dhanekula Institute of Engineering & Technology`)
- `VITE_LOGO_URL` (optional, default: `/code-sprint-logo.png`)
- `VITE_LOGO_ALT` (optional, default: `Platform logo`)
- `VITE_API_BASE_URL` (optional, default: `http://localhost:5000/api`)

### 2. Backend env

Create [backend/.env](backend/.env) using [backend/.env.example](backend/.env.example).

Required:
- `MONGODB_URI`
- `JWT_SECRET` (set explicitly; the code fallback is insecure)
- `ADMIN_ID`
- `ADMIN_PASSWORD`

Optional:
- `PORT` (default: `5000`)
- `JUDGE0_URL` (default: `http://localhost:2358`)
- `FRONTEND_URL` (default: `http://localhost:3000`)

## Local Development

### Run backend

1. Open terminal in [backend](backend)
2. Install dependencies:

```bash
npm install
```

3. Start backend in dev mode:

```bash
npm run dev
```

Backend default URL: `http://localhost:5000`

### Run frontend

1. Open terminal in [frontend](frontend)
2. Install dependencies:

```bash
npm install
```

3. Start frontend in dev mode on port `3000`:

```bash
npm run dev -- --port 3000
```

Frontend URL: `http://localhost:3000`

## Production Notes

- Set all env variables in your hosting platforms (frontend and backend separately).
- Only use `VITE_` prefix for non-sensitive frontend values.
- Never commit real secrets (JWT secret, DB URI, admin password) to git.
