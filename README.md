# Pet Clinic Manager

Owners, pets and visits. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Owners**: `name` (required), `phone` (required)
- **Pets**: `name` (required), `owner` (required) → Owner, `species` [Dog/Cat/Bird/Rabbit], `age`
- **Visits**: `pet` (required) → Pet, `date` (required), `reason` (required), `fee`

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/owners?q=` | List / search owners |
| GET | `/api/owners/:id` | Get one |
| POST | `/api/owners` | Create |
| PUT | `/api/owners/:id` | Update |
| DELETE | `/api/owners/:id` | Delete |
| GET | `/api/pets?q=` | List / search pets |
| GET | `/api/pets/:id` | Get one |
| POST | `/api/pets` | Create |
| PUT | `/api/pets/:id` | Update |
| DELETE | `/api/pets/:id` | Delete |
| GET | `/api/visits?q=` | List / search visits |
| GET | `/api/visits/:id` | Get one |
| POST | `/api/visits` | Create |
| PUT | `/api/visits/:id` | Update |
| DELETE | `/api/visits/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
