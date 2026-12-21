# sync-worker

A small Cloudflare Worker for Primer's optional GitHub sign-in. It holds
the GitHub App's client secret and swaps OAuth codes and refresh tokens for
user tokens. It has no storage and no logging. Learners' progress goes from
their browser straight to a private gist on their own GitHub account.

Deploy it with `npm run setup:sync` from the repo root (see the main README).
Tests: `npm test` (`tests/worker.test.ts`).
