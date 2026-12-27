# Ren 2027 — Living Digital Planner

[![checks](https://github.com/reem-jo/Ren2027/actions/workflows/ci.yml/badge.svg)](https://github.com/reem-jo/Ren2027/actions/workflows/ci.yml)

> No predefined path. Just my own algorithm.

A planner that treats the year as a case file. Goals are open cases, each day hands you three clues, and a red thread ties them together as you finish. After a few weeks it starts showing the patterns in how *you* work.

A personal planner built for one person, Ren. There are no accounts and no sign-up.

Arabic, right-to-left, installable on Android, iPhone, iPad and desktop. It works offline.

| Today | Investigation board | Weekly report | My Algorithm |
|---|---|---|---|
| ![Today page](docs/today.png) | ![Investigation board](docs/board.png) | ![Weekly report](docs/week.png) | ![My Algorithm](docs/algorithm.png) |

The screenshots use invented data.

## What works today (v0.2)

- **Interview:** goals, reasons, dates, minutes a day, habits, reminders and an optional passphrase.
- **Today, on one page:** three steps, schedule, reminders, water, mood, sleep, movement, meals, habits, notes and gratitude.
- **Goal engine:** 12-week cycles in three stages. Steps fit the daily time budget, the main goal always gets one, and postponed steps come back.
- **Weekly report, month view and streaks.**
- **My Algorithm:** rules such as `if (sleep >= 7h) → steps 87%`, shown only with at least 5 days on each side and a clear gap. They are patterns, not proof of cause.
- **Investigation board:** photos, notes, labels and goals pinned to a wall and tied with red thread. Drag, pinch, turn, arrange in one tap, or search it with a flashlight.
- **Undo** for swaps, postponed steps and deletions.

**Not built yet:** stickers, drawing, cover studio, English interface, sync between devices, push notifications.

## Privacy

There is no server, account, analytics or third-party script. Data stays in the browser on the device.

| Protection | How |
|---|---|
| Encryption at rest (optional passphrase) | AES-256-GCM, key from PBKDF2-SHA256 with 600,000 iterations, fresh nonce for every save |
| Photos | Redrawn on the device before saving, which removes location and other metadata; each one is encrypted on its own |
| No way to send data out | Content Security Policy with `connect-src 'none'` |
| Auto-lock | Clears the key and the page after time in the background |
| Backups | Always encrypted; restored files are type-checked field by field |
| Calendar export | Hides reminder names by default, because phone calendars often sync |
| Repository | `npm run check:privacy` looks for secrets, backups and network calls |

**Limits, stated plainly**

- A forgotten passphrase cannot be recovered.
- Without a passphrase, data is stored unencrypted.
- Encryption does not protect against malware, a hostile browser extension, or someone using the planner while it is unlocked.
- After encryption is turned on, traces of older unencrypted data may remain on the disk until the browser clears them. Setting the passphrase during the interview avoids this.
- Clearing browser data deletes the planner. Keep a backup.
- Text typed in the last fraction of a second before the browser is killed may be lost.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev        # local server
npm test           # core logic and encryption
npm run test:e2e   # real browser (first: npx playwright install chromium)
npm run typecheck
npm run build      # dist/app, ready for any static host with HTTPS
npm run demo       # dist/demo, one file with invented data
```

Every push to `main` is built and published by Cloudflare, using `wrangler.jsonc`.

## Decisions

- **Local first.** A diary should not need a server. Sync can come later, encrypted, and only if chosen.
- **Two runtime dependencies**, React and React DOM. Less outside code means less to trust.
- **No external fonts.** Loading them would tell another company each time the planner opens.
- **Photos are stored one by one**, so typing a note never rewrites the pictures.
- **One window at a time.** The window opened last takes over; the other saves, clears itself and steps aside, so two windows cannot overwrite each other.

## Structure

```
src/lib   engine, encryption, storage, validation, My Algorithm (no UI)
src/hooks loading, saving, undo, locking, photos, clock
src/ui    React screens, one folder each for the daily page, the board and settings
tests     core tests (Node's runner) and browser tests (Playwright)
scripts   build and privacy check
```

## Credits and use

- Inspired by the 2027 planner by @bysaraaqaysi. The code, artwork and case-file concept here are original.
- Concept direction and product decisions by Ren. Code written with Claude, Anthropic's AI assistant.
- This is a personal project, shared so the code can be read. All rights reserved.
