---
name: ProjectHub AI stack decisions
description: Auth, DB, codegen, and TypeScript patterns for the ProjectHub AI enterprise SaaS
---

# Key Decisions

## AuthUser type is LOCAL, not in api-zod
`AuthUser` is defined in `artifacts/api-server/src/lib/auth.ts` — it was removed from `@workspace/api-zod` because the codegen generates from OpenAPI which doesn't need it. Import from `../lib/auth`, not from `@workspace/api-zod`.

**Why:** `@workspace/api-zod` only exports what's in the OpenAPI spec. Internal server types live in the server package.

## replit-auth-web lib is NOT a composite lib
The auth hook lives directly in `artifacts/projecthub/src/hooks/use-auth.ts` (not in lib/replit-auth-web). The `lib/replit-auth-web` package is removed from root tsconfig.json references.

**Why:** `tsconfig.base.json` has `"types": []` which blocks @types/react resolution in composite libs. The app's Vite bundler handles it fine as a local file.

## GetCurrentAuthUserResponse must include isAuthenticated
The auth.ts route `/auth/user` must return `{ isAuthenticated: boolean, user: {...} | null }` — the Zod schema requires `isAuthenticated`.

**Why:** The openapi.yaml spec defines it; the generated Zod schema validates it strictly.

## Vite proxy for /api
`artifacts/projecthub/vite.config.ts` has proxy config for `/api` → `http://localhost:8080`. Without this, all API calls return 404.

## OpenAPI spec has NO query parameters
Task filtering (projectId, sprintId, status, assigneeId) is done server-side by reading `req.query` manually, NOT through spec-typed params. This avoids TS2308 Orval collisions.

## ProtectedRoute must use Redirect, not setLocation
Using `setLocation("/login")` directly inside render causes React warning. Use `<Redirect to="/login" />` from wouter instead.

## zod import in api-server
The api-server uses `import { z } from "zod"` (NOT `zod/v4`). Zod must be in api-server's `dependencies` (it isn't hoisted by default).
