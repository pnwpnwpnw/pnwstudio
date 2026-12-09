# pnw studio: tech stack plan

Status: proposal (Dec 9, 2026). Nothing here is built yet. pnw's direction: use Cloudflare for as much as possible because it is cheap, and say where something else is clearly better. Target: **10,000 users in 6 months**. The database, sign-in, row-level security, moving local progress to an account, berry abuse limits and privacy are covered in [DATABASE_PLAN.md](DATABASE_PLAN.md); this doc covers everything around it.

## Where we are today

- Static site on **GitHub Pages**, no build step: `index.html` loads about 20 plain `<script>` files, and every change means bumping a `?v=` tag by hand.
- **Hash routes** (`#/play/tarot/...`). Every share link is a hash link, so the server only ever sees `/`, and every shared result previews in chats as the same generic card.
- **Three.js** for the hero bunny, bundled once by hand with esbuild into a 550 KB file that is committed to the repo.
- All data lives in **localStorage** under `pnw.*` keys. No login, no server.

That has been right for shipping ten games in a day. It starts to pinch on three things the goal needs next: share previews (GOAL.md success metric is shares), a 3D room with real models, and money later.

## Recommended stack

| Layer | Pick | Instead of |
|---|---|---|
| Hosting | **Cloudflare Workers with static assets** (free plan) | GitHub Pages, Vercel |
| Build | **Vite**, plain JavaScript, no UI framework | hand-bumped `?v=` tags; Next.js, React |
| Routes | **Path routes** (`/play/tarot/...`), old `#/` links redirect | hash routes |
| Share previews | **Worker renders an Open Graph image per result** | one static preview for everything |
| Database and sign-in | **Supabase**, see [DATABASE_PLAN.md](DATABASE_PLAN.md) | |
| 3D | **Three.js**, room models as glTF from Blender, compressed | React Three Fiber, Babylon.js |
| Files (3D models, share images, uploads) | **Cloudflare R2** (no download fees) | storing models in the repo |
| Bot and abuse check | **Cloudflare Turnstile** on sign-in, berry claims, gift sends | reCAPTCHA |
| Cache and rate limits | **Workers KV** and the Workers rate-limit binding | |
| Analytics | **Cloudflare Web Analytics** (no cookies) | Google Analytics |
| Payments, later | **Tip button first, then Stripe Checkout** through a Worker | in-house cart |

### Hosting: Cloudflare Workers (static assets)

Why move: a static host can't answer `/play/tarot/star-moon-sun` with a preview picture of that reading, and the site will soon need a few small server endpoints (berry checks, gift codes, a payment webhook). A Worker serves the static files for free and runs those endpoints from the same project and domain. Cloudflare now points new projects at Workers rather than Pages ([migration guide](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/)). pnw already knows Workers.

- **Free plan** covers this site: static files are free and unmetered; Worker code gets 100,000 requests a day. The paid plan is $5 a month if it ever outgrows that.
- **GitHub Pages** stays fine until previews or endpoints are needed, but GitHub's terms say Pages isn't meant for running an online business, so it is not where money should live.
- **Vercel** would also work, but its free Hobby plan is for non-commercial use only ([Vercel Hobby](https://vercel.com/docs/plans/hobby)), so revenue would force the $20 a month Pro plan.
- Deploys from GitHub: every merge to `main` builds and goes live, and every PR gets a preview URL.
- A custom domain (about $10 a year through Cloudflare Registrar) is optional but makes share links look trustworthy.

### Build: Vite, no framework

- Vite gives hashed file names (no more `?v=` bumps), bundles Three.js from npm instead of a committed 550 KB file, splits each game into its own chunk so the home page stays light, and has a dev server with instant reload.
- Stay with **plain JavaScript**. The games are small, self-contained canvases and DOM; React or Next.js would mean rewriting all of them for little gain. TypeScript can come in file by file later through JSDoc and `checkJs` if it helps.
- The current globals (`window.ECONOMY`, `window.MINIGAMES`, ...) move to ES module imports one file at a time; nothing needs a big-bang rewrite.
- `build-preview.py` (single-file preview) can retire once PR previews exist.

### Routes and share previews

- Switch to path routes with the History API: `/play/tarot/<reading>`, `/gift/<code>`, `/bestie?...`. The Worker serves `index.html` for any page path and keeps the old `#/...` links working by redirecting them in the browser.
- For share paths, the Worker adds Open Graph tags and an image of that result (lantern, cake, tarot reading, bestie score), so a link pasted into LINE, Instagram DMs or X shows the actual card. Images are rendered at the edge with an SVG-to-PNG library and cached.
- This is the single biggest growth lever in the stack: the goal measures success by shares.

### Database and sign-in: the one place Cloudflare isn't clearly best

Cloudflare's database is **D1** (SQLite). It is cheap and fast, but Cloudflare has no built-in sign-in and D1 has no row-level security, so with D1 we would run our own auth library (such as Better Auth) in the Worker and check every query's owner by hand. **Supabase** gives Google and email-link sign-in plus Postgres row-level security out of the box, and its free plan (50,000 monthly users, 500 MB) comfortably covers 10k users. So for sign-in and player data Supabase is the better tool even with a Cloudflare-first rule; everything else stays on Cloudflare. If pnw would rather keep it all on one bill, D1 plus Better Auth works too, at the cost of more code to own. The final call is in DATABASE_PLAN.md.

Owned by [DATABASE_PLAN.md](DATABASE_PLAN.md) (Supabase: Postgres, Google and email-link sign-in, row-level security). How it connects to this stack:

- The browser talks to Supabase directly with the public anon key for normal reads and writes, under row-level security.
- Anything that must not be trusted to the browser goes through a Worker holding the Supabase service key: awarding berries within the daily limits, redeeming a gift code once, and recording a purchase from the payment webhook.
- The Worker and Supabase keys live in Cloudflare secrets, never in the repo.

### 3D

- Keep **Three.js**. It already runs the hero bunny with a still-picture fallback, and the room is a single small scene, which plain Three.js handles well without a framework.
- Room items are made in **Blender**, exported as **glTF (.glb)**, and compressed with `gltf-transform` (meshopt geometry, KTX2 textures). Target: under 100 KB per item, under 2 MB for a full room.
- Each item has a flat 2D drawing too (the ones already in `ROOM_ITEMS`), used for the shop list and for devices that get the still fallback.
- Load the room scene only on the room page, the same way the hero bunny loads only on home.
- A room snapshot (render to PNG) is the room's share card.

### Payments, later

Only once people return on their own (see GOAL.md). In order:

1. **Tip button** linking to a Ko-fi or Stripe Payment Link. No code, no database change.
2. **Paid seasonal item packs** with **Stripe Checkout**: a Worker creates the checkout session, Stripe's webhook hits a Worker that records the purchase in Supabase and unlocks the items on the account. Stripe works in Thailand and supports PromptPay and cards ([Stripe PromptPay](https://docs.stripe.com/payments/promptpay)).
3. If selling to buyers in many countries makes sales tax work heavy, switch the checkout to a merchant of record (Paddle, Lemon Squeezy) that files the tax for you, at a higher fee.

Purchases need accounts, so this step comes after the database plan's sign-in.

### Analytics

Cloudflare Web Analytics: free, no cookies, no consent banner needed. Add a few custom events for the goal's metrics: game finished, share tapped, gift link opened, returning visitor.

## Sizing for 10k users in 6 months

Rough load at the goal: 10,000 people who have ever played, maybe 500 to 1,500 on a busy day, each making about 20 server calls (sign-in, saves, berry claims, share images). That is about 30,000 Worker requests a day at most, and static files are not counted.

| Service | Free allowance | Our use at 10k users |
|---|---|---|
| Workers | 100,000 requests a day | about 30,000 a day |
| Static assets | unlimited, free | all page loads |
| R2 | 10 GB stored, free downloads | well under 1 GB |
| KV | 100,000 reads a day | small |
| Turnstile | free | |
| Web Analytics | free | |
| Supabase | 50,000 monthly users, 500 MB | 10,000 users, a few MB each at most |

## Cost

| Stage | Cost |
|---|---|
| Up to the 10k goal | **$0 a month** |
| Optional custom domain | about $10 a year |
| Well past the goal (over 100k Worker requests a day, or a viral spike) | $5 a month Cloudflare Workers Paid |
| If Supabase free limits are hit, or to avoid its pause after 7 idle days | $25 a month Supabase Pro |
| Payments | Stripe fees per sale only |

A note on the Supabase free plan: a project with no activity for a week gets paused. A live site with daily players never idles, so this only matters before launch.

## Order of work

1. Vite build and Cloudflare Workers hosting, same site, same hash routes. Keep GitHub Pages live until the new URL is checked.
2. Path routes with hash redirects, then Open Graph share images for the most shared games.
3. Supabase sign-in and data, per [DATABASE_PLAN.md](DATABASE_PLAN.md), with the berry and gift endpoints in the Worker.
4. The 3D room with glTF items.
5. Tip button, then paid packs.

## Choices for pnw

- **Move hosting to Cloudflare** (recommended), or stay on GitHub Pages until the database lands.
- **Buy a custom domain** or keep a `*.workers.dev` / `github.io` address for now.
