# Berry Burrow API (the big wish tree)

A Cloudflare Worker with one D1 database. It runs on the Workers Free plan. For now it only serves the
shared Christmas wish tree (`#/play/wishtree`). It is the first piece of the backend in
`docs/SYSTEM_PLAN.md`.

- One guest account per browser: `POST /api/session` returns a token. The site keeps it in
  localStorage under `pnw.api.token` (so the save code carries it). No sign-in yet. LINE and Google sign-in come later.
- One decoration per account per tree: `PUT /api/tree/christmas-2026/mine` hangs it or replaces it,
  and `DELETE` takes it down.
- Wishes show at once. A Thai and English word filter (`src/filter.js`) blocks swearing, links,
  handles and phone numbers. Each account can report a wish once, and 3 reports hide it.
- Review page: `#/wishreview` on the site, with the `ADMIN_KEY` secret. Hide keeps a wish hidden even
  after it is edited. Show puts it back and clears its reports.
- "I hope it comes true": `POST /api/tree/christmas-2026/hope/:id` leaves one sticker per person on someone
  else's wish. Your own wish shows how many people hoped for it.

Until `config.js` has the Worker's address, the site shows a preview with sample wishes, and your own
decoration is kept on your device.

## Deploy (about 10 minutes, free)

Run these in `server/` on your Mac:

```sh
npm install
npx wrangler login                       # opens Cloudflare in the browser
npx wrangler d1 create cute-studio       # prints a database_id
```

Paste the `database_id` into `wrangler.toml`, then:

```sh
npm run db:remote                        # creates the tables
npx wrangler secret put ADMIN_KEY        # type a long random password for the review page
npm run deploy                           # prints https://cute-studio-api.<you>.workers.dev
```

Put that address in `config.js` at the root of the site:

```js
window.CUTE_API = 'https://cute-studio-api.<you>.workers.dev';
```

Commit and push. GitHub Pages serves the new `config.js`, and the tree is live.

If the site moves off `pnwpnwpnw.github.io`, add the new origin to `ALLOWED_ORIGINS` in `wrangler.toml`
and deploy again.

### Optional: Turnstile (bot check)

Create a Turnstile widget in the Cloudflare dashboard. Put the site key in `config.js`
(`window.CUTE_TURNSTILE`) and the secret with `npx wrangler secret put TURNSTILE_SECRET`. Without it,
new accounts are limited to 20 a minute per IP address.

## Run it locally

```sh
npm install
echo 'ADMIN_KEY="local-review-key-123456"' > .dev.vars
npm run db:local
npm run dev                              # http://localhost:8787
npm test                                 # 17 API checks against the local Worker
```

Then open the site with `?api=http://localhost:8787`, for example
`http://localhost:8765/?api=http://localhost:8787#/play/wishtree`. That override only works on localhost.

## Free plan limits

Each tree load reads up to 600 rows from D1. D1 Free allows 5 million row reads a day, so that is
about 8,000 tree loads a day once the tree is full (the page reloads it every 30 seconds while open).
Workers Free allows 100,000 requests a day. When the tree gets busy, move to Workers Paid ($5 a month)
as planned for launch, or make the refresh less frequent.
