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
