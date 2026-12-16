# AGENTS.md

Guide for AI agents working on this repository.

## What this is

Pacni is a free QR code generator that runs entirely in the visitor's browser. The code contains the visitor's data itself, never a redirect, so it cannot expire, be tracked or be switched off. The interface is Hungarian and must be usable by a 10-year-old and by a 60-year-old who has never made a QR code.

Status: planned, no application code yet.

## Rules that must not be broken

1. **No data leaves the browser.** No backend, analytics, third-party scripts, remote fonts or CDN. The production CSP has `connect-src 'none'`.
2. **No redirects.** Never add "dynamic" codes, short links, accounts, ads or watermarks.
3. **Nothing unreadable gets downloaded silently.** Every styled code is decoded from its rendered pixels and compared with the input before download.
4. **Text is encoded as UTF-8 bytes.** Do not use the automatic mode of `lean-qr` for text that is not purely numeric or alphanumeric: it mixes in Shift-JIS, and decoders returned corrupted text for Hungarian + emoji + kanji input.
5. **No header, no footer, at most 3 colours** in the interface. The QR code itself may have any colour the readability check accepts.
6. **Secrets are not remembered by default.** Wi-Fi passwords, 2FA secrets and bank details enter the history only if the visitor turns it on.

## Stack

Next.js (App Router, `output: 'export'`), React, TypeScript strict, Tailwind v4, bun, Biome, Vitest, Playwright. `lean-qr` encodes, `qr/decode.js` decodes. The output is static files; no Node process runs in production.

## Layout (planned)

- `src/core/`: framework-free logic. `payloads/` (one file per data type), `encode.ts`, `render/` (SVG is the single source, PNG and PDF derive from it), `verify.ts`, `history.ts`
- `src/app/`, `src/components/`: interface only, no encoding logic
- `tests/`: unit tests and the readability matrix; `e2e/`: Playwright

## Conventions

- English identifiers and commits, Hungarian interface text and test names
- Conventional commits, no attribution lines
- Every data type needs: escaping tests, a round-trip test (encode, render, decode, compare) and the specification link in its test file
- Never build SVG or HTML from unescaped input; never use `dangerouslySetInnerHTML` with user data
