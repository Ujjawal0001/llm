# LedgerMind – AI-Powered Financial Operations Agent

LedgerMind is a multi-tenant SaaS financial operations platform for small and medium-sized businesses, built with **Next.js**, **Express.js**, **TypeScript**, **MongoDB Atlas**, **Gemini API**, **LangChain.js**, and **LangGraph.js**.

## Repository Structure

```text
ledgerMind/
├── backend/     # Express + TypeScript REST API, Mongoose models, deterministic services, AI workflows
├── frontend/    # Next.js App Router SaaS dashboard (added in Phase 3)
└── docs/        # Architecture and phase documentation
```

## Phase 1 Quick Start (Backend)

1. Navigate to `backend/`:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in your values (including your online MongoDB Atlas `MONGO_URI`):
   ```bash
   cp .env.example .env
   ```
4. Run checks and start development server:
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run dev
   ```

## API Endpoints (Phase 1 & Phase 2)

- `GET /api/v1/health` — Service status, uptime, and MongoDB Atlas connection state.
- `POST /api/v1/auth/register` — Register an organization and initial `OWNER` user (sets `HttpOnly` refresh cookie).
- `POST /api/v1/auth/login` — Authenticate and receive JWT access token + `HttpOnly` refresh cookie.
- `POST /api/v1/auth/refresh` — Rotate refresh token cookie with replay/reuse detection.
- `POST /api/v1/auth/logout` — Revoke token family and clear refresh cookie.
- `GET /api/v1/auth/me` — Authenticated user profile and organization.
- `GET / PATCH /api/v1/organizations/current` — View/update current organization (`OWNER`/`ADMIN` for updates).
- `GET / POST /api/v1/organizations/members` — List/create organization members (`OWNER`/`ADMIN`).
- `PATCH /api/v1/organizations/members/:memberId/role` — Update member role (`OWNER` only).
- `GET /api/v1/dashboard/overview` — Live MongoDB Atlas KPIs, 6-month trend series, vendor overview, and recent activity.
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:notificationId/read`, `POST /api/v1/notifications/read-all` — In-app organization notifications.

## Frontend Quick Start (Phase 3)

1. Copy `frontend/.env.example` to `frontend/.env.local` and set `NEXT_PUBLIC_API_URL=http://localhost:5000`.
2. Install dependencies and run the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
