# Marketing plan: festival games as the way in

Goal: **10,000 users in 6 months** (Dec 2026 to Jun 2027). A user is someone who claimed berries, which today means they named their local profile, and later means they have a real account.

## The funnel

Every festival game follows the same five steps:

1. **A friend sends a link.** Most visitors arrive from a link a friend shared, not from search.
2. **Play right away.** No sign-up, no gate, no pop-up before playing. The first screen is the game.
3. **Finish (1 to 3 minutes).** The player ends with something they made: a postcard, a cookie, a score.
4. **"You earned 50 berries. Sign up to claim."** One popup, after they finish, never before. 50 berries once per festival per device.
5. **Into the studio.** Claimed berries land in the wallet, and "Go to my room" opens their empty 3D room, ready for the first decorations.

Then the loop: every finished game ends with **Send to a friend**, which starts step 1 for someone new.

### Christmas and New Year: the postcard

The lead game for December and January is the **Christmas and New Year postcard** (`#/play/postcard`).

- You pick a front, write to someone you love, add a stamp and send the link.
- The person who opens it sees an envelope addressed to them, opens it, reads the card, and gets the popup: "Nok sent you 50 berries. Sign up to claim them."
- So each postcard sent is a personal invitation, which converts far better than a public post. The sender also gets 50 berries (once) for sending.
- "Write one back" fills in the sender's name, so replies keep the loop going.

The gingerbread fortune cookie and the Christmas memory tiles use the same popup. Loy Krathong and Songkran plug in the same way when their games ship (`FUNNEL.offer('loykrathong')`, `FUNNEL.offer('songkran')`).

## Festival calendar

| When | Festival | Game | Notes |
| --- | --- | --- | --- |
| Dec 2026 | Christmas | Postcard, gingerbread cookie, Christmas memory | Launch the funnel |
| Late Dec to Jan 2027 | New Year | Postcard (New Year front) | Biggest sending week of the year |
| Feb 2027 | Chinese New Year, Valentine's Day | Postcard fronts for both | Same game, new fronts: cheap to make |
| Apr 13 to 15, 2027 | Songkran | Songkran game (to build) + Songkran memory | Build by mid March |
| May to Jun 2027 | No big festival | Daily games, gifts, room | Keep people who joined |
| Nov 2027 | Loy Krathong | Krathong maker (to build) + Loy Krathong memory | The reference format pnw started from |

Rule of thumb: a new festival front or game is live **two weeks before** the day, because people send things in the days leading up to it.

## What to measure

`funnel.js` counts each step per festival in the browser (`FUNNEL.stats()`), and `FUNNEL.onTrack(fn)` is the one place to send them to analytics later (Cloudflare Web Analytics or a Worker endpoint, no third-party trackers).

| Step | Event | What good looks like |
| --- | --- | --- |
| Arrived from a shared link | `arrive` | Grows week over week |
| Started playing | `start` | 70%+ of arrivals |
| Finished | `finish` | 60%+ of starts |
| Saw the popup | `popup` | Same as finishes on first play |
| Signed up | `signup` | 40%+ of popups |
| Claimed berries | `claim` | Same as sign-ups |
| Went to their room | `room` | 50%+ of claims |
| Shared or sent | `share` | 1 share per claim or more |

The number that matters most is **shares per new user**. Above 1, growth runs on its own. To reach 10k in 6 months we need about 1,700 new users a month: for example 50 seed shares a day with 1.2 shares per new user.

## Channels

- **LINE** (main channel in Thailand): postcards and gifts are made to be sent in a chat. The share button opens the phone's share sheet, so LINE is one tap. Later: LINE stickers of the bunny, and a LINE Official Account for festival reminders.
- **Instagram**: Save picture makes a picture of both sides of the card, ready for Stories. Post each new festival front as a Reel, with the link in bio.
- **TikTok**: short screen recordings of making a postcard or cracking a cookie, with the link in bio. One video per new festival front.
- **Friends and family first**: pnw and early users send the first postcards. Every postcard is an invite.

## Before launch (needs the database work)

- Real accounts: swap `FUNNEL.signUp()` for the Worker call (invisible account first, then Google or email). Nothing else in the games changes.
- Count steps on the server, not only in the browser.
- Share previews: an Open Graph image per postcard so the link looks good in LINE (needs the Cloudflare move in `docs/TECH_STACK.md`).
