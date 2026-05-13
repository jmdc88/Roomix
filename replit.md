# Roomix

A real-time browser-based social entertainment platform where friends can watch and listen to media together in synchronized private rooms with voice/video chat.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/roomix run dev` — run the frontend (port 25740)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Wouter, TanStack Query, Framer Motion, Tailwind v4, shadcn/ui, Lucide React
- Real-time: Socket.IO (client + server)
- Voice/Video: PeerJS (WebRTC, cloud PeerJS server)
- Torrent streaming: WebTorrent (loaded via CDN in index.html to avoid Vite bundling issues)
- API: Express 5
- Validation: Zod (`zod/v4`)
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/roomix/` — React + Vite frontend
  - `src/pages/home.tsx` — landing page with Create Room CTA
  - `src/pages/room.tsx` — main room page (loads RoomProvider)
  - `src/contexts/RoomContext.tsx` — Socket.IO + PeerJS integration, room state reducer
  - `src/components/room/` — VideoPlayer, ChatPanel, Sidebar, QueuePanel, VoteModal, WebcamGrid, UsernameModal
  - `src/lib/types.ts` — shared frontend types
- `artifacts/api-server/` — Express 5 backend
  - `src/lib/roomManager.ts` — in-memory room/user/queue/voting state
  - `src/lib/socketServer.ts` — full Socket.IO server (join/leave, chat, playback sync, queue, voting, WebRTC signaling, host controls)
  - `src/routes/rooms.ts` — REST room endpoints (POST /rooms, GET /rooms/:roomId)
- `lib/api-spec/` — OpenAPI spec (source of truth for REST endpoints)
- `lib/api-zod/` — generated Zod schemas
- `lib/api-client-react/` — generated React Query hooks

## Architecture decisions

- **In-memory room state only** — no database needed for MVP; rooms expire when server restarts.
- **WebTorrent via CDN (browser-side)** — magnet links are handled entirely in the browser using `window.WebTorrent` (CDN script in `index.html`). WebRTC data channels + WebSocket trackers (`wss://`) connect to other browser peers without needing inbound TCP — which Replit's sandbox would block. Server-side Node.js WebTorrent (`webtorrent` npm package, `artifacts/api-server`) is retained for potential future server features but is NOT used for playback.
- **PeerJS cloud server** — no self-hosted TURN/STUN needed for MVP; uses the public PeerJS cloud.
- **Socket.IO path `/socket.io`** — served by the API server on the same domain, routed by the shared proxy alongside `/api`.
- **Dark mode only** — CSS vars set dark palette in `:root`; `App.tsx` adds the `dark` class to `<html>` on mount; `@custom-variant dark` in CSS for component-level dark utilities.

## Product

- **Create a room** — one click, no account required, gets a room with a fun generated name.
- **Share the link** — the room URL is the invite link; anyone with it can join.
- **Chat** — real-time chat with system messages (join/leave), typing indicators, and slash commands (`/pause`, `/skip`, `/sync`).
- **Synchronized playback** — paste a direct video URL or magnet link into the queue. The host (or anyone in shared mode) can play, pause, seek, and skip.
- **Queue** — add/remove items to the watch queue; media plays in order.
- **Voice/video** — toggle mic and camera; WebRTC peer connections for up to 4 webcam tiles.
- **Host controls** — control mode (shared / host-only / vote), room lock, kick/mute users, transfer host.
- **Voting** — start a vote for pause/skip/sync; passes by majority within a time limit.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- **WebTorrent** must stay as a CDN script, not a Vite import — it uses Node.js-only modules at runtime.
- **Socket.IO** path must be `/socket.io` — both the Vite dev server and the shared proxy route it to the API server.
- Do not add leaf workspace packages to the root `tsconfig.json` references.
- Run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec change before editing frontend or backend.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
