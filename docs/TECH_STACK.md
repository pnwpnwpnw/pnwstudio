# Berry Burrow: tech stack plan

> Read [SYSTEM_PLAN.md](SYSTEM_PLAN.md) first. It is the one plan for the backend, and where it differs from this doc it wins: no KV, 3D models as static files, static preview pictures instead of ones drawn by the Worker, Stripe berry packs instead of a tip button, LINE and Google sign-in, a domain at launch, and one build order.

Status: proposal (Dec 9, 2026). Nothing here is built yet. pnw's direction: use Cloudflare for as much as possible because it is cheap, and say where something else is clearly better. Target: **10,000 users in 6 months**. **Nothing is paid for until launch**: everything is built and tested on free tiers first. The database, sign-in, row-level security, moving local progress to an account, berry abuse limits and privacy are covered in [DATABASE_PLAN.md](DATABASE_PLAN.md); this doc covers everything around it.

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
| Database and sign-in | **Cloudflare D1 + Better Auth** in the same Worker, see [DATABASE_PLAN.md](DATABASE_PLAN.md) | Supabase |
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
- Until launch the site runs on the free `*.workers.dev` address. A custom domain (about $10 a year through Cloudflare Registrar) is optional at launch and makes share links look trustworthy.

### Build: Vite, no framework

- Vite gives hashed file names (no more `?v=` bumps), bundles Three.js from npm instead of a committed 550 KB file, splits each game into its own chunk so the home page stays light, and has a dev server with instant reload.
- Stay with **plain JavaScript**. The games are small, self-contained canvases and DOM; React or Next.js would mean rewriting all of them for little gain. TypeScript can come in file by file later through JSDoc and `checkJs` if it helps.
- The current globals (`window.ECONOMY`, `window.MINIGAMES`, ...) move to ES module imports one file at a time; nothing needs a big-bang rewrite.
- `build-preview.py` (single-file preview) can retire once PR previews exist.

### Routes and share previews

- Switch to path routes with the History API: `/play/tarot/<reading>`, `/gift/<code>`, `/bestie?...`. The Worker serves `index.html` for any page path and keeps the old `#/...` links working by redirecting them in the browser.
- For share paths, the Worker adds Open Graph tags and an image of that result (lantern, cake, tarot reading, bestie score), so a link pasted into LINE, Instagram DMs or X shows the actual card. Images are rendered at the edge with an SVG-to-PNG library and cached.
- This is the single biggest growth lever in the stack: the goal measures success by shares.

### Database and sign-in: Cloudflare D1

Everything is on Cloudflare, database included. The database is **D1** (SQLite) with **Better Auth** running in the same Worker for sign-in (anonymous guest first, then Google or an email link sent through Cloudflare Email Service). Supabase was the other option: it has sign-in and Postgres row-level security built in. But every berry and gift write goes through the Worker anyway, so row-level security would add little, and D1 keeps one vendor, one bill and a database that never pauses. Full details in DATABASE_PLAN.md.

Owned by [DATABASE_PLAN.md](DATABASE_PLAN.md). How it connects to this stack:

- The API lives at `/api/*` in the same Worker that serves the static files, with D1 as a binding. The browser never talks to the database directly.
- The Worker checks the signed-in player on every call and does all writes: awarding berries within the daily limits, redeeming a gift code once, and recording a purchase from the payment webhook.
- Secrets (auth secret, Google client secret, Stripe keys) live in Cloudflare secrets, never in the repo. This is why the hosting move comes first: the API can't run on GitHub Pages.

### 3D

- Keep **Three.js**. It already runs the hero bunny with a still-picture fallback, and the room is a single small scene, which plain Three.js handles well without a framework.
- Room items are made in **Blender**, exported as **glTF (.glb)**, and compressed with `gltf-transform` (meshopt geometry, KTX2 textures). Target: under 100 KB per item, under 2 MB for a full room.
- Each item has a flat 2D drawing too (the ones already in `ROOM_ITEMS`), used for the shop list and for devices that get the still fallback.
- Load the room scene only on the room page, the same way the hero bunny loads only on home.
- A room snapshot (render to PNG) is the room's share card.

### 3D art: where the models come from

The plan is to start with free packs so the room looks 3D this week, then hire one artist for a signature set: the bunny and the room.

Options, cheapest first:

1. **Free ready-made low-poly packs.** [Kenney](https://kenney.nl) and [Quaternius](https://quaternius.com) are free, and cozy room packs are on itch.io and Sketchfab. Check each pack's licence allows commercial use (CC0 is safest) and keep a credits list in `assets/README.md`. This is the fastest way to a big jump in look, but the style won't be unique.
2. **AI 3D tools** such as Meshy or Tripo. They turn a drawing into a model quickly, but the results usually need cleanup in Blender and can look uneven next to each other. Check their terms for commercial use too.
3. **A freelance 3D artist** for our own style. Look on Fastwork.co (Thai), ArtStation, X and Instagram (search #lowpoly, #cozyroom, #blender), and Fiverr. Simple props from Thai artists may run about 500 to 3,000 THB each, but that is a rough guess, so get quotes.
4. **Blender ourselves.** Free and slow, but useful for small tweaks later.

**Brief for a hired artist:**

- Low-poly Blender source files, exported as glTF (.glb).
- Under about 5,000 triangles per item, with simple colour textures, so phones stay fast.
- A style test first: the bunny plus 3 to 5 sample items, before ordering the full set.
- Ownership of the files and the right to use them commercially, in writing. The work must also be original, with no copied characters.

Hiring a paid artist is a cost, so it follows the "nothing paid until launch" rule unless pnw decides otherwise. Free packs fill the room until then.

### Payments, later

Only once people return on their own (see GOAL.md). In order:

1. **Tip button** linking to a Ko-fi or Stripe Payment Link. No code, no database change.
2. **Paid seasonal item packs** with **Stripe Checkout**: a Worker creates the checkout session, Stripe's webhook hits a Worker that records the purchase in D1 and unlocks the items on the account. Stripe works in Thailand and supports PromptPay and cards ([Stripe PromptPay](https://docs.stripe.com/payments/promptpay)).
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
| D1 | 5 GB, 5 million rows read and 100,000 rows written a day | well under 1 GB, a few thousand writes a day |

## Cost

| Stage | Cost |
|---|---|
| Up to the 10k goal | **$0 a month** on the free plans |
| Custom domain, at launch (optional) | about $10 a year; until then the free `*.workers.dev` address |
| At launch (recommended headroom for CPU time, requests and viral spikes) | $5 a month Workers Paid |
| Payments | Stripe fees per sale only |

## Moving accounts later

The site is a mock-up on pnw's personal accounts for now. Once it's ready it moves into the Setlytics accounts, Cloudflare included. To keep that move small:

- All Cloudflare setup lives in `wrangler.jsonc` in the repo: the Worker, static assets, D1, R2, KV and rate-limit bindings. Nothing is set up only by clicking in the dashboard.
- No account ID, database ID or URL is hard-coded in the code. The account comes from the `CLOUDFLARE_ACCOUNT_ID` deploy secret, and resource IDs live only in `wrangler.jsonc`.
- Secrets are listed by name in a `.dev.vars.example` file, so the new account knows which secrets to set.
- D1 data moves with `wrangler d1 export` on the old account and `wrangler d1 execute --file` on the new one. R2 files are copied with `rclone` or a short script.
- Google sign-in uses an OAuth client that the new account recreates, with the new domain added as a redirect URL.
- The move checklist: create resources on the new account, put their IDs in `wrangler.jsonc`, set secrets, import data, deploy, check, then switch the domain.

## Order of work

1. Vite build and Cloudflare Workers hosting, done together with the database work (pnw's pick, Dec 9): same site, same hash routes. Keep GitHub Pages live until the new URL is checked.
2. Path routes with hash redirects, then Open Graph share images for the most shared games.
3. Sign-in and player data on D1, per [DATABASE_PLAN.md](DATABASE_PLAN.md), with the berry and gift endpoints in the Worker.
4. The 3D room with glTF items.
5. Tip button, then paid packs.

## Choices for pnw

- **Hosting move:** decided Dec 9. Stay on GitHub Pages for now and move to Cloudflare together with the database and sign-in work.
- **At launch:** whether to buy a custom domain and turn on Workers Paid. Nothing is paid before then.
