# Sankara Fellowship Exam System

## Overview

Full-stack fellowship entrance examination and candidate management system for Sankara Eye Hospital, Bangalore. Manages the complete selection process: candidate intake → MCQ exam → interview evaluation → ranking → seat allocation.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind + shadcn/ui

## Artifacts

- `artifacts/api-server` — Express API server, serves `/api/*`
- `artifacts/sankara-exam` — React+Vite SPA, serves `/`
- `lib/api-spec` — OpenAPI YAML spec + Orval codegen config
- `lib/api-client-react` — Generated React Query hooks + Zod schemas
- `lib/db` — Drizzle ORM schema + migration config

## User Roles

1. **Super Admin** — full system control, create/reset staff users
2. **Admin / Coordinator** — manage candidates, create exams, monitor, interview panels
3. **Doctor** — view assigned candidates, enter interview marks
4. **Student** — login with Reg No + password, write MCQ exam only

## Database Schema

Tables: `users`, `programs`, `candidates`, `candidate_programs`, `exams`, `exam_candidates`, `questions`, `exam_sessions`, `proctoring_alerts`, `screenshots`, `interview_panels`, `panel_candidates`, `interview_marks`, `rankings`

## Key Routes (API)

- `POST /api/auth/login` — staff (email+password+userType:staff) or student (regNo+password+userType:student)
- `GET /api/auth/me` — current session user
- `GET/POST /api/candidates` — candidate management, approval, rejection
- `POST /api/candidates/sync` — Google Sheets sync (needs API credentials)
- `GET/POST /api/exams` — exam CRUD
- `POST /api/sessions/start` — start MCQ exam session (student only)
- `POST /api/sessions/submit` — submit exam answers
- `GET/POST /api/interviews/panels` — interview panel management
- `GET/POST /api/interviews/marks` — interview scoring
- `GET /api/interviews/my-candidates` — doctor's assigned candidates
- `GET /api/rankings` — program-wise rankings
- `POST /api/rankings/generate` — calculate and save rankings

## Seed Data

- Super Admin: `admin@sankara.com` / `Admin@123`
- Sample doctors: `priya@sankara.com`, `rajesh@sankara.com` / `Doctor@123` (must change on first login)
- Coordinator: `coordinator@sankara.com` / `Doctor@123` (must change on first login)
- 5 Programs: Retina, Anterior Segment, Glaucoma, Cornea, Pediatric Ophthalmology

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
