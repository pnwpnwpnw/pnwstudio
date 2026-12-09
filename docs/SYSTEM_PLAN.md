# Cute Studio: the lean system plan

Status: plan only, written Dec 9, 2026. Nothing here is built yet.

This is the one plan for the backend. It builds on [TECH_STACK.md](TECH_STACK.md), [DATABASE_PLAN.md](DATABASE_PLAN.md), [MARKETING_PLAN.md](MARKETING_PLAN.md) and [GOAL.md](../GOAL.md). Where those docs disagree with this one, this one wins, and the differences are listed in [What changed in the older plans](#what-changed-in-the-older-plans).

## The short version

- **One Cloudflare Worker, one D1 database, one R2 bucket.** The Worker serves the site and a small API on the same domain. Nothing else runs.
- **The browser stays the fast copy.** Games keep working from localStorage as they do today. The server is the truth for only four things: berries, items owned, share links and purchases.
- **Berries are capped, not proven.** We can't prove someone really played a browser game, so the server pays fixed amounts within daily limits. Real money is different: it is credited only by Stripe's own message to the server, never by the browser.
- **$0 until launch, about $5 a month up to roughly 90,000 users, about $20 a month at 800,000.** The first real wall is one D1 database at about 1 million users.
- **Cloudflare is the right pick.** Nothing else is clearly better at this size. The only outside services are the ones Cloudflare doesn't offer: Stripe for payments and LINE and Google for sign-in.

## The growth curve this is sized for

10,000 users by June 2027, then three times more every quarter. A user is someone with an account who has claimed berries (the marketing plan's definition).

| When | Users | Active on a normal day | Active on a festival day |
|---|---|---|---|
| Jun 2027 | 10,000 | 1,500 | 3,000 |
| Sep 2027 | 30,000 | 4,500 | 9,000 |
| Dec 2027 | 90,000 | 13,500 | 27,000 |
| Mar 2028 | 270,000 | 40,000 | 81,000 |
| Jun 2028 | 810,000 | 121,000 | 243,000 |
| Sep 2028 | 2,400,000 | 365,000 | 730,000 |

The sizing rules behind every number below. They are estimates, set on the high side on purpose, and step 2 of the build adds the counters to replace them with real ones.

- 15% of users play on a normal day and 30% on a festival day.
- Each active player costs **10 Worker requests** a day: about 6 API calls, 3 share-link opens (people and chat preview bots) and 1 analytics call.
- Each active player writes **12 database rows** a day.
- Each user takes about **10 KB** in the database.
- Static files (pages, scripts, 3D models, pictures) are free and don't count as requests.

## The system

```
Phone browser
  |  static files: free, never touch the Worker
  |  /api/*  and  /s/*  only
  v
One Worker ("studio")
  |- D1 "studio"      players, berries, items, share links, purchases
  |- R2 "cards"       share pictures made by players, database backups
  |- Turnstile        bot check when an account is made
  |- Rate-limit binding   burst limits
  |- Analytics Engine     funnel step counts
  |- one Cron Trigger     daily clean-up
Outside: Stripe (payments, PromptPay), LINE Login, Google sign-in
```

| Service | Job | When it is added |
|---|---|---|
| Workers static assets | Hosts the site | Step 1 |
| Worker script | `/api/*` and `/s/*` | Step 1 |
| D1 | All player data | Step 2 |
| Turnstile | Stops scripts making accounts | Step 2 |
| Rate-limit binding | Burst limits per player and per IP | Step 2 |
| Analytics Engine | Funnel counts | Step 2 |
| Cron Trigger (1) | Clean-up, weekly backup | Step 2 |
| R2 | Share pictures, backups | Step 2 for backups, step 7 for pictures |
| Stripe | Berry packs | Step 6 |

Only `/api/*` and `/s/*` run Worker code. Every other path is a static file or falls back to `index.html`, which Cloudflare serves for free without starting the Worker. This is the main reason the request numbers stay small.

## Accounts

1. **Guest account, made late.** No account is made on a page view. It is made the first time the server has something to remember: the first berry claim, the first purchase with berries, or the first link sent. Someone who opens a friend's postcard and leaves costs nothing. Turnstile runs at that moment.
2. **The "sign up to claim 50 berries" popup stays as it is today**: it asks for a name only. Behind it, `FUNNEL.signUp()` makes the guest account and the server gives the 50 berries.
3. **Keep your studio**: link LINE or Google to the same account. Buying a berry pack needs this first, so paid berries can't be lost by clearing a browser.
4. **Sign in on another device** with LINE or Google.

Why LINE first: most shared links are opened inside the LINE app's own browser. Google blocks its sign-in inside in-app browsers, and a guest account made there is not visible in Safari or Chrome. LINE Login works in that browser and is free. This needs a test on real phones during step 4.

Email links are left out for now. They need a paid plan and a sending domain, and LINE and Google cover almost every Thai phone. Add them when someone asks.

Better Auth stays, as in the database plan: it has guest accounts, LINE, Google and account linking built in. One check in step 2: it must fit the free plan's 10 ms of CPU per request. If it doesn't, a guest session is a random token in an `HttpOnly` cookie and about 40 lines of our own code, and Better Auth comes in at step 4.

Guest accounts that never earned anything are deleted after 90 days. Any account that has earned berries is kept for 13 months after its last visit, so someone who joined at Christmas still has their room next Christmas. Linked accounts are kept until the owner deletes them.

## What the server holds

Seven tables of our own, plus Better Auth's four.

| Table | One row per | Notes |
|---|---|---|
| `players` | player | Name, colour, berry balance (`check (berries >= 0)`), totals earned and bought, last visit |
| `claims` | reward paid | Key (`uid`, `game`, `day`, `seq`). Daily rewards use the Bangkok date, once-ever rewards use `ever`. A trigger adds the berries to `players` |
| `inventory` | item owned | Gift, room item or pet, with where it came from and the price paid |
| `saves` | player | One blob of everything cosmetic: room layout, best scores, streaks, daily stamps. It is the save code's pack, sent as it is |
| `shares` | link sent | Short id, kind, sender, payload, open count |
| `share_opens` | link and opener | So an open pays once per person |
| `purchases` | real-money order | Stripe reference (unique), pack, amount, status. Never deleted |

What is different from the database plan, and why:

- **No ledger of every berry change.** `claims` already has every reward, `inventory` has every spend with its price, and `purchases` has every pack. Together they explain any balance, in about a third of the rows. Daily `claims` rows older than 90 days are deleted.
- **Prices and reward sizes live in one code file**, not in database tables. The site and the Worker both import the same `catalog.js`, so the price shown is the price charged and there is nothing to seed or keep in step.
- **One save blob instead of a row per game.** One write per visit instead of one per game. It is capped at 32 KB.
- **The wish sky waits.** Public text from strangers needs moderation, and it does not help the funnel. It keeps its sample wishes until after payments.

## The API

Same domain as the site, JSON, a session cookie. The browser never sends a player id; the Worker reads it from the cookie.

| Route | What it does | The check |
|---|---|---|
| `POST /api/session` | Makes a guest account | Turnstile token |
| `/api/auth/*` | LINE and Google link, sign in, sign out | Better Auth |
| `GET /api/me` | Profile, berries, items, save blob. One call per visit | |
| `PUT /api/profile` | Name and colour | Length, word filter |
| `PUT /api/save` | Stores the save blob | 32 KB, at most once a minute |
| `POST /api/import` | Moves this browser's old progress in, once | Caps below |
| `POST /api/earn` | Claims a game reward | Limits below |
| `POST /api/claim` | Claims a festival's 50 berries | Once per festival per account |
| `POST /api/buy` | Buys an item with berries | Server price, balance can't go below zero |
| `POST /api/share` | Makes a short link | Size cap, 30 a day. A gift leaves the inventory in the same step |
| `GET /s/<id>` | The page for a link, with its preview tags and its payload inside | Anyone |
| `POST /api/share/<id>/open` | Keeps the gift, pays the open reward | Once per person, not the sender, 5 paid opens a day |
| `POST /api/share/<id>/report` | Hides a link after 3 reports | One per person |
| `PUT /api/share/<id>/card` | Uploads the share picture (step 7) | Owner only, PNG or JPEG, 1200 x 630, 300 KB |
| `POST /api/checkout` | Starts a Stripe payment (step 6) | Linked account, server price, monthly limit |
| `POST /api/stripe/webhook` | Stripe tells us a payment succeeded or was refunded | Stripe signature |
| `POST /api/t` | Funnel step counts, sent in one batch per page | Rate limit |
| `DELETE /api/me` | Deletes the account and every row | |

### How the site talks to it

- `economy.js` keeps its `WALLET` calls, so the games don't change. `WALLET.earn()` shows the berries at once and sends the claim in the background. The server's answer carries the true balance, and the site shows that.
- If the server is unreachable, games still play. Claims wait in a queue and are sent later, under the same limits.
- If a claim is over the limit, the site says so plainly ("You've had today's berries from this game") and takes the berries back out of the display.
- Two devices at once: berries and items are always right, because the server holds them. The save blob is last write wins, so a best score can be lost. That is accepted.

## Keeping berries and purchases honest

Three levels, from strict to loose.

**1. Real money: strict.**

- The price comes from `catalog.js` on the server. The browser only names the pack.
- Berries from a pack are added only when Stripe's signed webhook arrives. The "thank you" page adds nothing; it waits for the balance to change.
- The Stripe payment id is unique in `purchases`, so the same message twice pays once.
- One step writes the purchase, the berries and the pack's extra item together, or none of them.
- A refund takes the berries back, down to zero, and marks the account.
- The limits already promised on the packs page are enforced on the server: 300 THB a month, and "First pack" once per account.

**2. Spending berries: strict.** Server price, and the database refuses a balance below zero, so two fast taps can't buy twice with the same berries.

**3. Earning berries: capped.** Anyone can call `/api/earn` from the console, so the amounts are the server's, not the browser's.

| Reward | Berries | Limit |
|---|---|---|
| Welcome | 30 | Once |
| Daily visit | 20 | 1 a day |
| Festival claim | 50 | Once per festival |
| Berry basket | Up to 60 a round | 3 paid rounds a day |
| Seasonal memory | 10, 15 or 20 | 3 a day |
| Fortune cookie | 5 to 10 | 1 a day |
| Tarot, cake | 8, 15 | 1 a day each |
| Quizzes, lantern, pet, bestie | 10 | Once each (bestie once per pair, 3 a day) |
| Opening a gift or postcard | 10 | 5 a day |
| **Everything together** | | **200 a day per account** |

- A normal day of play is about 40 berries, so 200 never gets in an honest player's way. A script can reach 200 a day, which is about 38 THB of pack value, on an account that can't pass berries to anyone. That is not worth chasing harder.
- A retried claim can't pay twice: each claim has a number (first, second, third today), and the database accepts each number once.
- Berries can't be sent between accounts. Gifts are items, and opening one pays a fixed 10, so many fake accounts can't feed one real one faster than the 5 a day limit.
- Old progress in a browser is imported once, with at most **300 berries** and 20 of each item kind. The site is a mock-up today, so nobody honest has more than that to lose.
- Deliberately not built: proof that a game was really played (start tokens, replays, score checks). It costs a lot and stops little in a browser game.

## Share links and previews

Today every share link keeps its data after a `#`, which no server or chat app can see. That is why every link previews as the same card.

| Kind of link | New form | Stored |
|---|---|---|
| Fixed results: quizzes, tarot, fortune cookie, memory challenge | `/s/tarot/star-moon-sun` | No. The result is in the path |
| Personal: postcard, gift, cake, lantern, bestie | `/s/k3f9x2ab` | Yes, in `shares` |

- Old `#/...` links keep working: the site reads them as before.
- `/s/...` runs the Worker, which writes the preview title ("Nok sent you a Christmas postcard"), text and picture into the page, and puts the link's data into the same page. One request per open, not two.
- Stored links are short, can be counted, can be reported and hidden, and let the server pay the open reward once.

Preview pictures, in two stages:

1. **Static pictures (step 1, free).** One picture per game and per fixed result, made at build time and served as static files. With the sender's name in the title this gets most of the value.
2. **The player's own card (step 7).** The game already draws a picture for "Save picture". The browser uploads that picture once when the link is made, to R2, and the preview uses it. Pictures are deleted after 90 days and the preview falls back to the static one; the link itself still works.

The Worker does not draw pictures. Every drawing on the site is canvas code that only runs in a browser, so drawing on the server would mean drawing everything twice, and the free plan's 10 ms of CPU per request is too little for it anyway.

Share links unopened for 12 months are deleted.

## Rate limits

Thai mobile networks put many phones behind one IP address, so limits are per account wherever there is one, and per-IP limits are loose.

| What | Limit | Where it is enforced |
|---|---|---|
| New guest accounts | Turnstile, then 20 a minute per IP | Turnstile, rate-limit binding |
| Any API write | 60 a minute per account | Rate-limit binding |
| `/api/t` | 30 a minute per IP | Rate-limit binding |
| Reward claims | The table above | D1, exact |
| Links made | 30 a day per account | D1 |
| Checkouts started | 5 an hour, 300 THB a month | D1 |
| Share picture uploads | 30 a day per account | D1 |

The rate-limit binding is fast but approximate (it counts per Cloudflare location, in 10 or 60 second windows), so it only stops bursts. Every limit that matters is a count in D1.

Also: the cookie is `HttpOnly`, `Secure`, `SameSite=Lax`; every write checks the `Origin` header; every request body has a size cap; names and notes are escaped wherever they are shown; a content security policy header goes on every page.

## Payments

Stripe Checkout, the hosted page, with PromptPay and cards. It replaces the tip button in the tech stack plan, because the packs page is already designed around it.

- **Fees** (Stripe Thailand, Dec 2026): PromptPay 1.65%. Domestic cards 3.65% plus 10 THB.
- On the 19 THB pack that is 0.31 THB by PromptPay and 10.69 THB by card, more than half the sale. So **PromptPay is offered on every pack and cards only on packs of 99 THB or more.**
- PromptPay's minimum is 10 THB, payment is confirmed at once, and it has no disputes. Refunds are possible, and the buyer has to give Stripe a bank account for them.
- PromptPay needs a **Stripe account for a business in Thailand**. Open the live account under whoever will own the site in the end (Setlytics), because a Stripe account can't simply be handed to another company later. Everything is built and tested in Stripe's free test mode first.
- Before taking money: a refund line in the terms, and a quick check with an accountant on tax for selling digital goods. This plan is not legal or tax advice.

## What it costs at each step

Prices checked Dec 9, 2026. Workers Paid is $5 a month and includes 10 million requests, 30 million CPU milliseconds, 25 billion D1 rows read, 50 million rows written and 5 GB of D1.

| When | Users | Worker requests a month | D1 rows written a month | D1 size | Share pictures in R2 | About, a month |
|---|---|---|---|---|---|---|
| Before launch | testers | | | | | **$0** |
| Jun 2027 | 10,000 | 0.5 million | 0.5 million | 0.1 GB | 2 GB | **$5** |
| Sep 2027 | 30,000 | 1.4 million | 1.6 million | 0.3 GB | 5 GB | **$5** |
| Dec 2027 | 90,000 | 4 million | 5 million | 0.9 GB | 16 GB | **$5** |
| Mar 2028 | 270,000 | 12 million | 15 million | 2.7 GB | 47 GB | **$7** |
| Jun 2028 | 810,000 | 36 million | 44 million | 8 GB | 143 GB | **$20** |
| Sep 2028 | 2,400,000 | 110 million | 131 million | 24 GB | 433 GB | **$140** |

Plus a domain at about $10 a year, and Stripe's fee on each sale. Past the included amounts the prices are: $0.30 per million requests, $1 per million rows written, $0.75 per GB of D1, about $0.02 per GB of R2.

For comparison, Supabase starts at $25 a month once it must never pause, and Vercel at $20 a month once the site earns money. Firebase bills per read and would cost more than this from about 90,000 users.

## Where each choice breaks

| Choice | Holds until | What breaks | What to do then |
|---|---|---|---|
| Workers Free | About 30,000 users, or one viral day | 100,000 requests a day and 100,000 rows written a day. When a limit is hit, the API stops until 7 AM Bangkok time | Workers Paid at launch |
| D1 on Free | About 50,000 users | 500 MB per database | Same |
| One D1 database | About 1 million users (mid 2028) | 10 GB hard limit per database. It also handles one query at a time, and a festival evening at 2.4 million users is about 300 requests a second, which is close to its ceiling | In order: shorten how long old rows are kept; move `shares` to its own database (nothing joins to it); split players across several D1 databases by account id, which works because every query is for one player. Postgres through Cloudflare Hyperdrive is the other way out. Decide at 270,000 users, one quarter ahead |
| Rewards capped, not proven | Berries can be traded or cashed out | Farming becomes worth it | Don't add trading. If it is ever wanted, earning needs real checks first |
| Guest account in a cookie | The browser's data is cleared, or the player switches between LINE's browser and Safari | The studio looks lost | Nudge to link LINE after the first purchase with berries and on the third visit |
| Save blob, last write wins | Two devices used at the same moment | A best score or a room arrangement is overwritten | Accept. Berries and items are never affected |
| Share pictures uploaded by the browser | Someone uses it to host other pictures | Bad pictures on our domain | Size and type checks, report button, 90 day life. If it gets bad, drop back to static pictures |
| Static preview pictures | Never | They are only less personal | Step 7 |
| Analytics Engine | About 270,000 users | 10 million points a month included | Count a sample of visits |
| One Worker | Does not break at this scale | | |
| Rate-limit binding | Does not break, but is never exact | | Exact limits are in D1 |

## Build order

One pull request or a few per step. Steps 1 to 4 cost nothing.

1. **Move the site.** Vite build, Worker with static assets on the free `workers.dev` address, `/s/...` links with static preview pictures. No database yet. GitHub Pages stays up as a forwarder: it sends old links to the new address and carries the visitor's local progress across in a save code, because browser storage does not follow a site to a new address.
2. **Accounts and berries.** D1, guest accounts, `/api/me`, `earn`, `claim`, `buy`, `save`, `import`, the funnel counts, the daily clean-up, and tests that try to cheat every route.
3. **Short links.** `shares`, open rewards from the server, report.
4. **Keep your studio.** LINE and Google, delete my studio, the privacy page finished.
5. **Launch.** Buy the domain, turn on Workers Paid, move to the domain, then start the first public campaign.
6. **Berry packs.** Stripe in test mode, then live.
7. **Players' own share pictures** on R2.
8. Later: the wish sky, visiting a friend's room.

The December 2026 campaign runs on today's site. Anyone who "signs up" in the popup now is carried over by the import in step 2.

**Buy the domain before the first public campaign, not after.** Each change of address cuts guest accounts loose, breaks the sign-in setup and leaves old links depending on a forwarder. `workers.dev` is fine for testers only. This is the one place the "nothing paid until launch" rule decides the order: the domain is bought on launch day, and launch comes before the campaign.

## Not building

Each of these was considered and left out on purpose.

- Workers KV, Queues, Durable Objects, a second Worker. D1 and the Cache API cover it. Durable Objects are the right tool if live shared rooms ever come.
- R2 for 3D models. They ship as static files, which are free and unlimited (up to 25 MB each).
- Pictures drawn on the server.
- A full berry ledger, and price tables in the database.
- Email and password, and email links.
- Proof of play, leaderboards (a magnet for cheating), berry transfers, trading.
- A friends list, live multiplayer, chat, push notifications, a native app.
- An admin dashboard. A few saved SQL queries run with `wrangler d1 execute` are enough until there is a team.
- A separate staging system. Pull request previews with a second small D1 database are enough.
- An ORM or a UI framework. Plain SQL and plain JavaScript.
- Our own analytics database. Cloudflare Web Analytics for page views, Analytics Engine for funnel steps.

## Moving to the Setlytics accounts

The rules in TECH_STACK.md and DATABASE_PLAN.md stand (everything in `wrangler.jsonc`, no ids in code, secrets by name, D1 export and import). Added here:

- **The domain** is bought through Cloudflare Registrar, which can move a domain between Cloudflare accounts. The address players see never changes, so guest accounts and links survive the move.
- **Stripe, LINE Login and Google sign-in** live accounts are opened under the final owner from the start. Only test keys ever sit in pnw's personal accounts.
- **R2 share pictures** don't need to move. They expire in 90 days and fall back to static pictures.

## What changed in the older plans

| Older plan said | Now | Why |
|---|---|---|
| DATABASE_PLAN.md was linked from main but only existed in an open pull request | It is included with this plan | The links were broken |
| Berries are play-only and can't be bought (GOAL.md, DATABASE_PLAN.md) | Berry packs are sold | pnw's packs page (`#/berries`) came later and is the newer decision |
| A script can earn about 500 berries a day | 200 a day in total | With packs on sale, 500 a day is about 95 THB of berries for free |
| Import up to 1,000 berries from the browser | 300 | Same reason |
| A guest account on the first visit | On the first claim, purchase or link | Visitors who leave cost nothing, and it matches the funnel |
| Guest accounts deleted after 90 days | Only ones that never earned; others kept 13 months | Festivals are months apart |
| Google and email links | LINE and Google; email later | LINE's in-app browser; email needs a paid plan and a domain |
| `berry_ledger`, `rewards`, `shop_prices`, `game_state`, `profiles`, `wallets` | `claims`, `saves`, `players`, one `catalog.js` | Fewer rows and writes |
| The wish sky is build step 3 | After payments | Moderation work, no help to the funnel |
| D1 Free has 5 GB (so 400 MB is fine) | The Free limit is 500 MB per database | Checked on Cloudflare's limits page |
| 10 new accounts an hour per IP | Turnstile, then 20 a minute per IP | The binding only has 10 and 60 second windows, and Thai mobile users share IPs |
| The Worker draws a preview picture for each result | Static pictures, then the player's own uploaded card | Canvas drawings can't run in a Worker; 10 ms CPU on Free |
| KV for cache, R2 for 3D models | No KV; models are static files | Not needed |
| Tip button first, then Stripe | Stripe berry packs | The packs page is already designed |
| A custom domain is optional at launch | Needed at launch | Guest accounts and links are tied to the address |
| Three different sizing guesses | The one table at the top | |
| "Not the goal: accounts, a backend, real money" (GOAL.md) | They are now planned, for after the games | Updated in GOAL.md |

## Choices for pnw

1. **Sign-in at launch.** Recommended: LINE and Google, no email links.
2. **At launch:** the domain (about $10 a year) and Workers Paid ($5 a month). Recommended: both, on launch day, before the first public campaign.
3. **Who owns the live Stripe account.** Recommended: Setlytics from the start.
4. **Cards only on packs of 99 THB or more.** Recommended, because of the 10 THB card fee.

Everything else in this plan is a default that can change while building.

## Sources

Read Dec 9, 2026: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [rate-limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [Analytics Engine pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [moving a Registrar domain between accounts](https://developers.cloudflare.com/registrar/account-options/inter-account-transfer/), [Stripe Thailand pricing](https://stripe.com/en-th/pricing), [Stripe PromptPay](https://docs.stripe.com/payments/promptpay), [Better Auth LINE](https://better-auth.com/docs/authentication/line), [Google's block on sign-in in embedded browsers](https://developers.googleblog.com/2021/06/upcoming-security-changes-to-googles-oauth-2.0-authorization-endpoint.html).
