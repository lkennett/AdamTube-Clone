# AdamTube — Private YouTube Clone

## Overview

Full-stack YouTube clone for a private friend group, branded as AdamTube.

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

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
- **Auth**: Clerk (`@clerk/react`, `@clerk/express`)
- **File storage**: Object Storage (GCS-compatible) via `@workspace/object-storage-web`
- **Frontend**: React + Vite + Tailwind CSS v4

## Architecture

```
artifacts/adamtube/       # React frontend (Vite)
artifacts/api-server/     # Express API server
lib/api-spec/             # OpenAPI spec (source of truth)
lib/api-client-react/     # Generated React Query hooks (from codegen)
lib/api-zod/              # Generated Zod schemas (from codegen)
lib/db/                   # Drizzle ORM schema + migrations
lib/object-storage-web/   # Object storage client + upload utilities
```

## Features

- Home feed — grid of all uploaded videos
- Trending page — ranked by views with site-wide stats
- Watch page — video player, like button, comment thread, suggested videos
- Upload page — drag-and-drop video upload with title/description/thumbnail
- Channel page — per-user video grid with avatar + stats
- Sign in / Sign up — Clerk authentication (Google + email)
- YouTube-identical UI design, red branding as "AdamTube"

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Environment Variables

- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk publishable key (frontend)
- `VITE_CLERK_PROXY_URL` — Clerk proxy URL (leave empty in dev)
- `SESSION_SECRET` — Express session secret
- `DATABASE_URL` — PostgreSQL connection string
- `DEFAULT_OBJECT_STORAGE_BUCKET_ID` — Object storage bucket ID

## API Routes

All routes mounted under `/api`:
- `GET /api/videos` — list videos (supports `?userId=`, `?search=`, `?limit=`)
- `POST /api/videos` — create video record after upload
- `GET /api/videos/:id` — get single video
- `POST /api/videos/:id/view` — increment view count
- `POST /api/videos/:id/like` — toggle like
- `GET /api/videos/:id/comments` — list comments
- `POST /api/videos/:id/comments` — add comment
- `GET /api/trending` — top videos by views
- `GET /api/stats` — feed-wide stats (videos, views, likes, members)
- `POST /api/storage/upload-url` — request pre-signed upload URL
- `GET /api/storage/*` — serve stored objects

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
