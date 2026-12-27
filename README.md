# Tulsi admin

The website where the shop is managed (Next.js). What a login may do is decided by the backend, not here.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev -- -p 3002   # needs the backend
npm run typecheck && npm run lint && npm test
npm run test:browser     # builds the admin and presses every button against a practice shop (needs ../Backend)
npm run test:browser -- --no-build orders    # only files with "orders" in the name, with the last build
```

## Where things are

| Folder | What |
|---|---|
| `app/admin` | One folder per page. |
| `components/admin` | Menu, top bar, logins, recycle bin, link picker. |
| `components/ui` | Building blocks such as buttons and windows. |
| `lib/api-client.ts` | Every call to the backend goes through `apiFetch`, which adds the login. |

Every action tells in a message whether it worked, and every deletion asks first. `tests/browser/controls.spec.ts` checks this for each button on each page; add a new page to `tests/browser/pages.ts`.

## Release

Push to `main`. The GitHub check `verify` runs, and Vercel puts the version live only when it passes. Release the backend and the admin together.
