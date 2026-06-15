# WhatsApp AI Agent

An AI-powered operator console that connects to your WhatsApp and automatically replies to people on your behalf, mimicking your personal texting style — complete with realistic typing indicators.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `OPENAI_API_KEY` — OpenAI API key for AI reply generation

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- WhatsApp: @whiskeysockets/baileys (QR code scan, no phone app required)
- AI: OpenAI gpt-4o-mini (reply generation + style analysis)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite + Tailwind + shadcn/ui

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/db/src/schema/` — DB schema (contacts, messages, ai_settings, style_profile, activity_events)
- `artifacts/api-server/src/lib/whatsapp.ts` — WhatsApp connection + auto-reply engine
- `artifacts/api-server/src/lib/ai.ts` — AI reply generation + style analysis
- `artifacts/api-server/src/routes/` — API route handlers
- `artifacts/whatsapp-ai/src/` — React frontend dashboard
- `artifacts/api-server/data/wa-auth/` — WhatsApp session auth files (auto-created)

## Architecture decisions

- WhatsApp connection via Baileys (scans QR, no API key needed, no phone app needed)
- Style profile stored as JSON strings in Postgres (traits[], commonPhrases[])
- Typing simulation uses WPM calculation: delay = (words / wpm) * 60 * 1000, clamped to min/max
- Auto-reply checks global setting AND per-contact setting before responding
- Message history stored in DB on every incoming/outgoing message for style learning

## Product

- **Dashboard**: Stats overview, connection status, recent activity feed
- **Connect**: Scan QR code to link WhatsApp; disconnects cleanly and wipes auth
- **Contacts**: See all WhatsApp contacts, toggle auto-reply per contact
- **Messages**: Browse full conversation threads per contact
- **Style Profile**: Import WhatsApp chat exports, trigger AI style analysis, view learned traits
- **Settings**: Configure typing speed, delays, AI model, global auto-reply toggle

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `protobufjs` must be installed as a direct dep (not just Baileys transitive) because esbuild externalizes it
- WhatsApp auth session stored at `artifacts/api-server/data/wa-auth/` — delete to force fresh QR
- Style profile traits/commonPhrases stored as JSON strings — parse with `JSON.parse()` before use
- Always run `pnpm run typecheck:libs` after changing `lib/db/src/schema/` before checking api-server
- Baileys emits `connection.update` multiple times; reconnect logic uses 3s delay to avoid loops

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
