# AGENTS.md

Guide for AI agents working on this repository.

## What this is

Pacni is a free QR code generator that runs entirely in the visitor's browser. The code contains the visitor's data itself, never a redirect, so it cannot expire, be tracked or be switched off. The interface is Hungarian and must be usable by a 10-year-old and by a 60-year-old who has never made a QR code.

## Rules that must not be broken

1. **No data leaves the browser.** No backend, analytics, third-party scripts, remote fonts or CDN. The production CSP has `connect-src 'none'`, and the end-to-end tests fail on any external request or console error.
2. **No redirects.** Never add "dynamic" codes, short links, accounts, ads or watermarks.
3. **Nothing unreadable gets downloaded silently.** Every code is decoded from its rendered pixels and compared with the input before download.
4. **Text is encoded as UTF-8 bytes.** Do not use the automatic mode of `lean-qr`: it mixes in Shift-JIS, and decoders returned corrupted text for Hungarian + emoji + kanji input.
5. **No header, no footer, at most 3 colours** in the interface: paper, ink, pen, and tints of ink (`src/app/globals.css`). The QR code itself may have any colour the readability check accepts.
6. **Secrets are not remembered by default.** Wi-Fi passwords, 2FA secrets and bank details enter the history only if the visitor turns it on.

## Stack

Next.js (App Router, `output: 'export'`, React Compiler), React, TypeScript strict, Tailwind v4, bun, Biome, Vitest, Playwright. `lean-qr` encodes, `qr/decode.js` decodes, `fflate` zips. The output is static files; no Node process runs in production.

## Commands

- `bun run dev`: development server, without the CSP and the service worker
- `bun run build` then `bun run start`: the production build with its real headers
- `bun run ci`: everything the CI runs (lint, typecheck, tests, build, size limit, end-to-end)
- `bun scripts/icons.ts`: regenerates `public/icon*` from the blot generator

## Layout

- `src/core/`: framework-free logic, no DOM. `detect.ts` and `payloads/` turn input into a payload, `source.ts` ties them together, `encode.ts` makes the matrix, `style.ts` holds the style limits, `render/` draws it, `verify.ts` reads it back, `history.ts` and `batch.ts` are pure functions
- `src/core/render/scene.ts` is the only place that knows what a code looks like. `svg.ts` and `pdf.ts` only serialize the scene; PNG, JPG and WebP are rasterized from the SVG
- `src/lib/`: browser glue (canvas, downloads, worker, localStorage hook)
- `src/components/`: interface. `Studio.tsx` owns the state
- `src/workers/`: decoding runs here and stops after 30 idle seconds
- `scripts/postbuild.mjs`: CSP hashes, `sw.js` and `_headers`
- `tests/readability.test.ts`: every style × payload length, read by two decoders, also through a simulated weak camera

## Pitfalls

- Style limits (dot radius, eye roundness, logo size, contrast) are measured, not chosen. Change one only together with a green `tests/readability.test.ts`.
- Inline `style` attributes in server-rendered HTML are blocked by the CSP and fail the build. Set them through refs, as `Stage.tsx` does.
- The service worker must answer with a copied `Response`; otherwise the decoder worker loses the `#params` its Turbopack bootstrap needs.
- `buildForintTransfer` (HCT, Hungarian instant transfer) is tested but not offered in the interface. It follows the 2019 MNB guide and must first be tried with real banking apps.

## Conventions

- English identifiers and commits, Hungarian interface text and test names
- Conventional commits, no attribution lines
- New data types follow `.claude/skills/uj-adattipus/SKILL.md`
- Never build SVG or HTML from unescaped input; never use `dangerouslySetInnerHTML`
