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

## Health Endpoint

- `GET /api/v1/health` — Returns service status, uptime, and MongoDB Atlas connection state.
