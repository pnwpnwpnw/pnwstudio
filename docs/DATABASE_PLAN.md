# Database plan

> Read [SYSTEM_PLAN.md](SYSTEM_PLAN.md) first. It keeps this plan's main choice (Cloudflare D1 and sign-in in one Worker) and changes some details. Where they differ it wins: a shorter table list with no ledger, guest accounts made on the first claim instead of the first visit, LINE and Google instead of email links, 200 berries a day in total, a 300 berry import cap, berry packs on sale, and the wish sky later. The D1 Free limit is 500 MB per database, not 5 GB.

Status: plan only. Nothing is set up yet. Written Dec 9, 2026. Sized for pnw's goal of 10,000 players in 6 months.

## Why change anything

Today every visitor's progress lives in their own browser (`pnw.*` keys in localStorage): berries, the gift box, pets, room items, daily stamps, best scores and the profile. That has three limits:

1. Progress is tied to one browser. The save code works, but few people will copy and paste it.
2. Nothing is shared between visitors. The wish sky shows sample lanterns, not real ones.
3. Gift, cake and bestie links carry everything in the URL, so they are long.

A database fixes all three and gives us a safe place to record purchases if the site earns money later.

## The choice: Cloudflare D1, with Better Auth in a Worker

pnw asked to use Cloudflare for most things where it's cheap. For this site it is also the better fit, so the plan is:

- **Cloudflare D1** (SQLite) for the data.
- **One Cloudflare Worker** as the API (`/api/*`). The tech stack plan ([TECH_STACK.md](TECH_STACK.md)) already moves hosting to Workers with static assets, so the API lives in the same Worker and the same domain. No CORS, no second vendor.
- **Better Auth** (open source, runs inside the Worker, stores its tables in D1) for sign-in: anonymous accounts, Google, and email magic links.
- **Cloudflare Email Service** to send the magic link emails.
- **Turnstile** and the Workers rate-limit binding for abuse checks.

Why this over Supabase:

| | Cloudflare D1 + Worker | Supabase |
|---|---|---|
| Cost at our size | $0, or $5 a month for Workers Paid | $0, then $25 a month for Pro |
| Pauses when quiet | Never | Free projects pause after 1 week with no activity |
| Sign-in | Better Auth in our Worker (a library we set up) | Built in |
| Security rules | Checks in Worker code | Row-level security in Postgres |
| Vendors | One (Cloudflare) | Two (Cloudflare hosting + Supabase) |

Supabase's two big advantages are built-in sign-in and row-level security. Both matter less here than they look: every berry change has to go through server code with daily limits anyway, so we'd write a Worker or Postgres functions either way, and Better Auth covers anonymous, Google and email sign-in in a few dozen lines. D1 being SQLite is fine at this size: it handles thousands of small writes a minute, far above what 10,000 players make.

Supabase would be the better pick only if we wanted zero server code, or needed Postgres features such as realtime subscriptions. We don't. Sign-in data stays portable either way: D1 exports to SQL with `wrangler d1 export`.

## Sign-in

| Step | What the visitor sees | What happens |
|---|---|---|
| First visit | Nothing new | The Worker creates an anonymous Better Auth user and sets a session cookie. Local progress is imported once (see below). |
| Wants it on another phone | "Keep your studio" in the profile menu | Links Google or an email magic link to the same user. Nothing is lost. |
| Second device | "Sign in" in the profile menu | Signs in with Google or the email link and loads the same studio. |

- Providers: anonymous, Google, email magic link. No passwords to store or reset.
- The session is an `HttpOnly`, `Secure`, `SameSite=Lax` cookie on our own domain, so page scripts can't read it.
- Turnstile runs before an anonymous account is made, so scripts can't mint thousands of accounts.
- Anonymous users who never come back are deleted after 90 days of no visits (a daily Cron Trigger).
- The save code stays as an offline backup but is no longer the main way to move devices.

## Tables

One D1 database, `studio`, in the Asia-Pacific location hint (closest to Thailand). Better Auth adds its own `user`, `session`, `account` and `verification` tables. `uid` below is Better Auth's `user.id`. Every table with `uid` has `on delete cascade` from `user`.

| Table | Holds | Key columns |
|---|---|---|
| `profiles` | Name and avatar colour | `uid` (pk), `name` (≤ 24 chars), `color`, `created_at` |
| `wallets` | Current berry balance | `uid` (pk), `berries` (`check (berries >= 0)`), `updated_at` |
| `berry_ledger` | Every earn and spend, append only | `id`, `uid`, `amount`, `reason`, `game`, `day` (Bangkok date, `YYYY-MM-DD`), `created_at` |
| `rewards` | What each game may pay | `game` (pk), `per_claim_max`, `claims_per_day`, `once_ever` |
| `shop_prices` | Gift and room item prices | `item_id` (pk), `kind`, `price` |
| `inventory` | Gift box, pets, room items | `uid`, `kind` (`gift`, `pet`, `room_item`), `item_id`, `qty`, `data` JSON text (pet name, colours) |
| `game_state` | Per-game bests, streaks, last day played | pk (`uid`, `game`), `data` JSON text, `updated_at` |
| `shares` | Gift, cake, bestie and tarot links | `id` (8 random chars), `kind`, `from_uid`, `payload` JSON text, `created_at`, `opened_at` |
| `wishes` | The shared wish sky | `id`, `uid`, `text` (≤ 80 chars), `lantern` JSON text, `hidden` 0/1, `reports`, `created_at` |
| `wish_reports` | Who reported what | pk (`wish_id`, `uid`) |
| `purchases` | Later, real-money orders only | `id`, `uid`, `provider`, `provider_ref` (unique), `item_id`, `amount_thb`, `status` |

Indexes: `berry_ledger (uid, game, day)` for the daily limit check, `wishes (hidden, created_at desc)` for the sky, `shares (from_uid)`.

The catalogue (gift drawings, room item art, game list) stays in the JS files. The database only holds what it must check: `rewards` and `shop_prices`. Changing a price in JS without changing it in D1 can't be abused, because the Worker charges the D1 price.

Schema lives in `migrations/` and is applied with `wrangler d1 migrations apply`.

## Who can do what

D1 has no row-level security. The browser never talks to D1; it talks to the Worker, and the Worker is the only thing with the D1 binding. So the rules are one function in the Worker: every route reads the user from the session cookie and only ever uses that `uid` in its queries. The browser never sends a `uid`.

| Route | Who | What it checks |
|---|---|---|
| `GET /api/me` | Signed-in user | Returns own profile, wallet, inventory, game state |
| `PUT /api/profile` | Signed-in user | Name length and a word filter, colour from a list |
| `POST /api/earn` `{game, amount}` | Signed-in user | `rewards` row exists; `amount <= per_claim_max`; today's claims for that game `< claims_per_day`; then writes ledger and wallet in one `batch()` |
| `POST /api/daily` | Signed-in user | 20 berries once per Bangkok day |
| `POST /api/buy` `{item_id}` | Signed-in user | Price from `shop_prices`; balance can't go below zero (the check constraint backs this up) |
| `PUT /api/game/:game` | Signed-in user | Size limit; bests and streaks are cosmetic |
| `POST /api/share` | Signed-in user | Size limit, 30 a day; sending a gift also takes it from the inventory in the same batch |
| `GET /api/share/:id` | Anyone | One share by id; there is no way to list them |
| `GET /api/wishes` | Anyone | Newest 200 not hidden; cached at the edge for 60 seconds |
| `POST /api/wish` | Signed-in user | ≤ 80 chars, word filter, 3 a day |
| `POST /api/wish/:id/report` | Signed-in user | One report per user per wish; 3 reports hide it until pnw looks |
| `DELETE /api/me` | Signed-in user | Deletes the user; cascades to every row |
| `POST /api/pay/webhook` | Payment provider only | Signature check (later) |

D1 `batch()` runs its statements as one transaction, so "check, add ledger row, update wallet" either all happens or none does. A test file tries every route as user A against user B's data and with over-limit amounts, and must fail every time.

## Moving local progress to an account

On the first visit after launch, `account.js` packs every `pnw.*` key (the same pack the save code already makes) and posts it once to `POST /api/import`. Then it sets `pnw.migrated = <uid>` so it never runs twice. The Worker treats the pack as a claim, not as truth:

- Berries: imported up to a cap of **1,000**. That's about two weeks of honest daily play; anything above is dropped. Logged as one `Moved from this browser` ledger row.
- Gifts, pets, room items: only ids that exist in the catalogue, at most 20 of each.
- Bests, streaks, daily stamps: copied as they are (cosmetic).
- If the account already has data (they signed in on a second device that also had local progress): items are merged, berries take the larger of the two, not the sum.
- One import per account, ever.

After import, localStorage becomes a cache: the site reads it first so it loads instantly, then refreshes from `/api/me`. If the API is down, games still work and earnings queue up to send later, still subject to the same daily limits. `economy.js` keeps its `WALLET` API, so the games don't change.

## Keeping berries fair

Berries are play money, so the goal is to stop runaway cheating, not to be perfect. Anyone can call `/api/earn` from the console, so the limits live in the Worker and D1:

| Game | Per claim | Claims a day |
|---|---|---|
| Daily visit | 20 | 1 |
| Berry basket | 60 (a good round is about 40) | 5 |
| Fortune cookie | 10 (5 plus streak) | 1 |
| Tarot | 8 | 1 |
| Cake | 15 | 1 |
| Memory match | 20 | 3 |
| Wish lantern, quizzes, bestie, pet | 10 | 1 (quizzes and the lantern once ever) |

That caps an account at about 500 berries a day even with a script. Also:

- Turnstile on account creation and the Workers rate-limit binding (per IP: 10 new accounts an hour, 60 API writes a minute), so making fresh accounts to farm berries is slow.
- Berries can't be sent between accounts. Gifts are pictures, not berries, so a farmed account can't feed another.
- Paid items (later) are separate from berries. Berries can't be bought and paid items can't be bought with berries, so cheating berries never touches money.
- The daily Cron Trigger also lists accounts that hit every cap seven days running, for pnw to look at.

## Privacy note

A short `/privacy` page, linked from the footer and the profile menu. In plain words:

- **What we keep:** your studio (name, colour, berries, items, game progress), wishes you let go, and links you make. If you link Google or email, we keep that email to sign you in. Nothing else.
- **Where:** Cloudflare, stored in the Asia-Pacific region.
- **What we don't do:** no ads, no selling data, no tracking scripts. Cloudflare Web Analytics has no cookies.
- **Wishes are public** on the wish sky, without your name, email or account shown.
- **Delete:** "Delete my studio" in the profile menu removes the account and every row at once. Or email pnw.
- **Kids:** we don't ask age and don't collect anything beyond the list above. Children under 13 should link an email only with a parent's help.

This covers Thailand's PDPA and the basics of GDPR for a hobby site that collects almost nothing. If real payments come, the note gets a payments section, and the payment provider holds card data, never us.

## Size and cost for 10,000 players in 6 months

Assume the goal is met and about 2,000 people play on a busy day.

| Per busy day | Estimate | Workers Free limit |
|---|---|---|
| Rows written (about 15 per player: earns, ledger, game state) | 30,000 | 100,000 |
| Rows read (profile load, limit checks, cached wish sky) | about 600,000 | 5,000,000 |
| Worker requests (API only; static files are free) | about 30,000 | 100,000 |
| Storage after 6 months (ledger is the biggest table) | about 400 MB | 5 GB |

So the free plan fits even at the goal. The catch is that on Free, hitting a daily limit stops queries until 00:00 UTC (7 AM in Bangkok) instead of billing a little extra, and Email Service on Free can only send to addresses verified in our own account, which means magic links don't work for visitors.

**Workers Paid, $5 a month, from launch day.** It includes 10 million requests, 25 billion row reads, 50 million row writes and 3,000 emails a month, so 10,000 players stay at $5 flat, with nothing ever switched off. Until launch everything runs on Free.

For comparison, Supabase would be $0 until the project pauses on a quiet week, and $25 a month once we want it never to pause.

Backups: D1 Time Travel restores the database to any minute in the last 7 days (30 on Paid). A weekly `wrangler d1 export` to private R2 storage covers the rest.

## Moving to the Setlytics account later

This runs on pnw's personal Cloudflare account as a mock-up and moves to the Setlytics account when it's ready. The rules in [TECH_STACK.md](TECH_STACK.md) ("Moving accounts later") apply here too: the D1 binding and database name live in `wrangler.jsonc`, no account or database ids in code, secrets named in `.dev.vars.example`. For the data:

- **D1:** `wrangler d1 export` on the old account, `wrangler d1 execute --file` on the new one, with the site briefly read-only so no earns are lost in between.
- **Sign-in secret:** copy `BETTER_AUTH_SECRET` over unchanged, so existing sessions stay valid.
- **Google:** a new OAuth client in the new Google Cloud project. Google gives each person the same account id across clients from one Google account, so linked users sign in as before.
- **Email links:** the sending domain is verified again in the new account.
- **Anonymous players:** their only key is the session cookie. If the site keeps the same domain, nothing changes. If the domain changes, the old site shows a one-time "move my studio" link (a short-lived transfer code) before switching over, and nudges everyone to link Google or email first.

## Build order (later, one PR each)

1. Worker API skeleton, D1 schema in `migrations/`, `rewards` and `shop_prices` seeded, plus the cheat tests.
2. Anonymous sign-in with Turnstile, `/api/import`, and `economy.js` calling the server.
3. Real wish sky with reports.
4. Short share links (`/s/<id>`); old long links keep working.
5. "Keep your studio" with Google and email links, privacy page, delete button.
6. Launch: switch to Workers Paid, then open sign-in to everyone.
7. Payments, as a separate plan.

The site stays on GitHub Pages until step 1. The move to Cloudflare hosting in [TECH_STACK.md](TECH_STACK.md) (Vite, Workers static assets, a free workers.dev address) ships together with step 1, so the API and the site share one domain from the start.

## Decided

- **Cost (pnw, Dec 9):** nothing is paid until launch. Everything is built and tested on Workers Free. Email links work during building for addresses verified in our Cloudflare account, which is enough to test. Workers Paid ($5 a month) is switched on at launch, together with sign-in going public.

Everything else here (anonymous accounts first, wishes shown straight away with reports, the berry limits, the 1,000 import cap) is a default we can change while building.

Sources: [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [Better Auth magic link](https://better-auth.com/docs/plugins/magic-link), [Supabase pricing](https://supabase.com/docs/pricing), all read Dec 9, 2026.
