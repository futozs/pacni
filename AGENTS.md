# AGENTS.md

Guide for AI agents working on this repository.

## What this is

Pacni (https://qr.futozs.hu) is a free QR code and barcode generator that runs in the visitor's browser. A code contains the visitor's data itself, so it cannot expire or be tracked. One opt-in type, "Módosítható", goes through a redirect on our server, because only that can be edited after printing. The interface is Hungarian and must be usable by a 10-year-old and by a 60-year-old who has never made a QR code.

## Rules that must not be broken

1. **Data stays in the browser**, except the target link of the editable type, which the visitor sends with a button. No analytics, third-party scripts, remote fonts or CDN. The CSP has `connect-src 'self'`, and the end-to-end tests fail on any external request or console error.
2. **Static by default.** Never turn another type into a redirect. No accounts, ads, watermarks, scan logs or scan counters.
3. **Nothing unreadable gets downloaded silently.** Every code is read back from its rendered pixels and compared with the input before download.
4. **Text is encoded as UTF-8 bytes.** Do not use the automatic mode of `lean-qr`: it mixes in Shift-JIS, and decoders returned corrupted text for Hungarian + emoji + kanji input.
5. **No header, no footer, at most 3 colours** in the interface: paper, ink, pen, and tints of ink (`src/app/globals.css`). Pen is only for errors and warnings. The QR code itself may have any colour the readability check accepts.
6. **Secrets are not remembered by default.** Wi-Fi passwords, 2FA secrets, locked messages and bank details enter the history only if the visitor turns it on.
7. **Short, ordinary copy.** No explaining, no selling. Say „QR-kód”, never a bare „kód” (an end-to-end test checks it).
8. **The right column never moves.** Its rows have a fixed height, and the last check result stays visible while the next one runs.

## Stack

Next.js (App Router, `output: 'export'`, React Compiler), React, TypeScript strict, Tailwind v4, bun, Biome, Vitest, Playwright. `lean-qr` encodes, `qr/decode.js` decodes, `fflate` zips, `lucide-react` draws the icons. Vercel serves the static files and runs `api/links.ts` on Neon Postgres.

## Commands

- `bun run dev`: development server, without the CSP, the service worker and `/api`
- `bun run build` then `bun run start`: the production build with the headers of `vercel.json` and an in-memory Postgres (PGlite) behind `/api`
- `bun run ci`: everything the CI runs (lint, typecheck, tests, build, size limit, end-to-end)
- `bun scripts/icons.ts`: regenerates `public/icon*` from the blot generator

## Layout

- `src/core/`: framework-free logic, no DOM. `detect.ts` and `payloads/` turn input into a payload, `source.ts` ties them together, `encode.ts` makes the matrix, `barcode.ts` makes GS1 barcodes, `style.ts` holds the style limits, `render/` draws, `verify.ts` reads back, `sealed.ts` encrypts locked messages, `history.ts`, `templates.ts` and `batch.ts` are pure functions
- `src/core/render/scene.ts` is the only place that knows what a QR code looks like. `svg.ts`, `pdf.ts` and `eps.ts` only serialize the scene; PNG, JPG and WebP are rasterized from the SVG
- `src/lib/`: browser glue (canvas, downloads, worker, stores in localStorage, client of `/api`)
- `src/components/`: interface. `Studio.tsx` owns the state. `Hosted.tsx` is the `/m` page that shows link pages and locked messages; their content travels after the `#`, which never reaches the server
- `src/workers/`: decoding runs here and stops after 30 idle seconds
- `server/`: the editable links, written against a `query` function, so tests run it on PGlite. `schema.sql` is applied by `scripts/migrate.mjs` during the Vercel build and must stay repeatable
- `scripts/postbuild.mjs`: CSP hashes and `sw.js`. The other headers are in `vercel.json`
- `tests/readability.test.ts`: every style × payload length, read by two decoders, also through a simulated weak camera. `tests/barcode.test.ts` does the same for barcodes

## Pitfalls

- Style limits (dot radius, eye roundness, logo size, contrast) are measured, not chosen. Change one only together with a green `tests/readability.test.ts`.
- Barcode sizes come from the GS1 General Specifications 26.0 (sections 5.2, 5.3, 5.12). Do not scale them freely.
- `SITE` in `src/core/site.ts` is printed on paper by visitors. Changing it breaks every editable, locked and link-page QR code in the world.
- Imports in `api/` and between files in `server/` need the `.js` ending: Vercel runs them as plain Node modules, without bundling.
- `server/schema.sql` is split at `;`, so no statement may contain one inside.
- The code object checked by `useReading` must keep its identity between renders (`useMemo` in `Studio.tsx`), otherwise the check restarts forever. Do not leave this to the React Compiler, which silently skips components it cannot compile.
- The blot follows the size of the card (`cardWidth`, `blotPoints` in `src/core/blot.ts`) and must always reach past its corners. An end-to-end test measures it.
- Inline `style` attributes in server-rendered HTML are blocked by the CSP and fail the build. Set them through refs, as `Stage.tsx` does.
- The service worker must answer with a copied `Response`; otherwise the decoder worker loses the `#params` its Turbopack bootstrap needs. It must never touch `/api` and `/r`.
- `buildForintTransfer` (HCT, Hungarian instant transfer) is tested but not offered in the interface. It follows the 2019 MNB guide and must first be tried with real banking apps.

## Conventions

- English identifiers and commits, Hungarian interface text and test names
- Work directly on `main`, no other branches. Every push to `main` goes live on https://qr.futozs.hu through Vercel, so run `bun run ci` first. Conventional commits, no attribution lines
- New data types follow `.claude/skills/uj-adattipus/SKILL.md`
- Never build SVG or HTML from unescaped input; never use `dangerouslySetInnerHTML`
