# Buzzy

Mobile-first quiz with buzzers. Live at https://buzzy.trythis.one.

Buzzy runs as one Cloudflare Worker, `buzzy-rooms` (network-kit 0.22.0 in `vendor/network-kit/`):

- the pages, built from `app/` and `src/` into `dist-worker/` (`npm run build:worker`), with security headers in `_headers`;
- the rooms, with Buzzy's game rules in `rooms/rules.js` and room options in `rooms/options.js`.

Firebase was used until 2026-11-30 (#408). Its code is in the history before the tag `fore-g3`; the notes for the earlier Firebase pilot are in `legacy-generator/README-firebase-pilot-288.md`.

## Commands (Node 24)

```sh
npm ci
npm run test:config      # rules in Node, page build, question library, network-kit smoke test
npm test                 # all browser tests against a local room server (wrangler dev)
npm run test:production  # the built pages and rooms from one local Worker
npm run dev              # pages at http://127.0.0.1:5173 (start `npm run rooms` alongside)
```

Browser tests need Chromium (`CHROMIUM_PATH`) and the Inter font for the layout tests.

## Publishing

Pushing `main` to the `release` branch runs `.github/workflows/deploy-rooms.yml`: the whole test suite, then `wrangler deploy` to buzzy.trythis.one and buzzy-rooms.trythis.one. See `docs/HANDOFF.md` and `docs/WORKING_AGREEMENTS.md`.
