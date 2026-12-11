# LedgerMind Architecture

## Overview

LedgerMind uses a two-service TypeScript architecture (`backend/` and `frontend/`) backed by **MongoDB Atlas** (primary database and Atlas Vector Search), **Google Gemini API** (document extraction, embeddings, and reasoning), **LangChain.js / LangGraph.js** (RAG and human-approved financial workflows), and **Cloudinary** (original invoice/receipt storage).

## Core Principles

1. **Deterministic Financial Math**: All totals, taxes, balances, reconciliations, and analytics are computed strictly in deterministic TypeScript services. LLMs never perform independent financial arithmetic.
2. **Strict Multi-Tenant Isolation**: Every tenant-scoped document stores `organizationId` (derived solely from the verified JWT `req.auth.organizationId`, never from client input).
3. **Human-in-the-Loop Controls**: Extracted documents require review before posting, and sensitive LangGraph workflow actions pause for explicit human approval.

## Phase 1 Foundation (`backend/`)

- `src/config/env.ts`: Zod-validated environment configuration (fail-fast on startup for invalid/missing config).
- `src/config/db.ts`: MongoDB Atlas Mongoose connection manager with connection state reporting and graceful shutdown.
- `src/config/logger.ts`: Structured Pino logger with automatic redaction of authorization headers, cookies, passwords, and tokens.
- `src/middleware/validate.middleware.ts`: Zod request body/query/params validation middleware.
- `src/middleware/error.middleware.ts`: Centralized error mapping for `AppError`, Zod validation errors, Mongoose validation/duplicate-key errors, and unexpected failures.
- `src/models/`: `Organization`, `User`, and `RefreshToken` Mongoose models with strict validation and indexes.
- `src/routes/v1/health.routes.ts`: `GET /api/v1/health` health-check endpoint.

## Phase 2 Authentication & Multi-Tenant Security

- `src/utils/authTokens.ts`: `bcryptjs` password hashing, short-lived JWT access token signing/verification, high-entropy refresh tokens (`SHA-256` hashed in DB), and `HttpOnly` cookie configuration (`SameSite=None; Secure` in production).
- `src/middleware/auth.middleware.ts`: Bearer JWT verification populating `req.auth` (`userId`, `organizationId`, `role`).
- `src/middleware/rbac.middleware.ts`: `requireRoles(...)` (`OWNER`, `ADMIN`, `MEMBER`) and `getTenantContext(req)` helper.
- `src/services/auth.service.ts`: Atomic Mongoose-transactional organization + owner registration, login with generic `401` errors, refresh-token rotation with reuse detection (revoking the entire `familyId` on replay), logout revocation, and profile lookup.
- `src/services/organization.service.ts`: Tenant-isolated organization settings and member management (`GET/PATCH /api/v1/organizations/current`, `GET/POST /api/v1/organizations/members`, `PATCH /api/v1/organizations/members/:memberId/role`), ignoring any client-supplied `organizationId`.

## Phase 3 SaaS Dashboard (`frontend/` + Backend Overview)

- Backend `GET /api/v1/dashboard/overview`: Aggregates real organization-scoped KPIs (`totalInvoices`, `totalExpenses`, `pendingPayments`, `reconciliationIssues`), 6-month revenue/expense series, top vendor overview, and `ActivityLog` events directly from MongoDB Atlas.
- Backend `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:notificationId/read`, `POST /api/v1/notifications/read-all`: Organization-scoped in-app notifications.
- Frontend (`frontend/`): Next.js App Router + TypeScript + Tailwind CSS dark-navy SaaS interface (`#050914` / `#091022` with `#3B82F6` blue accents), in-memory JWT access token + single-flight `HttpOnly` cookie refresh (`src/lib/apiClient.ts`), responsive sidebar & topbar (`DashboardShell`), Recharts trend visualization (`RevenueExpenseChart`), organization settings, member management, user profile, and logout.
