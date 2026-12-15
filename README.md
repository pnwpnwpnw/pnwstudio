# Berry Burrow

*A little happiness for your day.* A cozy space for fun games, creative activities, and seasonal delights.

Clickable mockup of the Berry Burrow website, built from the Canva design.

**Live:** https://pnwpnwpnw.github.io/pnwstudio/

## Pages

- Home
- Relaxation (`#/relaxation`)
- Gift (`#/gift`)
- Festive Activities (`#/festive`)
- Game: Gingerbread fortune cookie (`#/play/gingerbread`): decorate, bake, break it open for a December fortune. Fortunes are listed at the top of `games/gingerbread.js`.
- My burrow (`#/mystudio`): your own page with your berries, the mini games below, the gift shop and your gift box. Linked from the top bar and the berry count.
- Game: Berry basket (`#/play/berrybasket`): catch falling strawberries for 45 seconds. Every berry caught goes to your wallet.
- Game: Bunny fortune cookie (`#/play/bunnycookie`): one cookie a day. Tap it three times for a fortune, lucky colour and lucky number, plus 5 berries (up to 10 on a daily streak). Save the card or share the link (`#/play/bunnycookie/<fortune>-<colour>-<number>`). Fortunes and colours are at the top of `games/bunnycookie.js`.
- Quiz: Which little gift are you? (`#/quiz`): seven questions, a result card to save, and a share link (`#/quiz/<result>`). Questions and results are at the top of `quiz.js`.
- Quiz: Which room are you? (`#/play/roomquiz`): six questions, a result card, a share link (`#/play/roomquiz/<result>`), and a room decoration unlocked for the future 3D room. Unlocked ids are saved in localStorage `pnw.room.unlocked`; names and drawings are in `window.ROOM_ITEMS` (`games/roomquiz.js`).
- Gift shop (`#/shop`): spend berries on gifts, keep them in your gift box, and send one to a friend as a link (`#/opengift/<code>`).
- Game: Wish lantern (`#/play/wishlantern`): decorate a paper lantern, write a wish, and watch it float up with other wishes. Ends in a picture to save and a link (`#/play/wishlantern/<code>`) that shows your lantern to a friend. The wishes in the sky are samples in `SKY_WISHES` at the top of `games/wishlantern.js`, plus your own earlier lanterns. +10 berries the first time.
- Game: Tarot bunny draw (`#/play/tarot`): pick three face-down cards for love, work and luck, then save a reading card or share a link (`#/play/tarot/<love>-<work>-<luck>`). +8 berries for the first reading each day. The twelve cards and their words are at the top of `games/tarot.js`.
- Game: Cozy room (`#/play/cozyroom`): pick a wall and floor, arrange furniture, turn the lights off, save a picture. Items are listed at the top of `games/cozyroom.js`.
- Game: Bestie test (`#/play/bestie`): answer 8 questions, send the link to a friend, both get a bestie score card. Answers travel in the link (`?bestie=<code>&b=<code>`), no server. Questions are listed at the top of `games/bestie.js`.

## Berries (the in-site economy)

Berries are play-only: earned in games and with a daily bonus, spent in the gift shop. There is no real money and no server; the wallet lives in the browser's localStorage (`economy.js`). Gift prices and drawings are in `GIFTS` in `economy.js`. A sent gift is just a link that holds the gift, names and note, so copying it gives no berries away.

## Berries (the in-site economy)

Berries are play-only: earned in games and with a daily bonus, spent in the gift shop. There is no real money and no server; the wallet lives in the browser's localStorage (`economy.js`). Gift prices and drawings are in `GIFTS` in `economy.js`. A sent gift is just a link that holds the gift, names and note, so copying it gives no berries away.

## Plans

[GOAL.md](GOAL.md) is what the site is for. [docs/SYSTEM_PLAN.md](docs/SYSTEM_PLAN.md) is the backend plan (one Cloudflare Worker, D1, R2, Stripe later), with the details in [docs/TECH_STACK.md](docs/TECH_STACK.md) and [docs/DATABASE_PLAN.md](docs/DATABASE_PLAN.md). [docs/MARKETING_PLAN.md](docs/MARKETING_PLAN.md) is the festival funnel.

## Run locally

Open `index.html` in a browser. To make a single shareable file, run `python3 build-preview.py`. When `styles.css` or a script changes, bump the `?v=` tag on its link in `index.html`.

## 3D bunny

The home hero shows a 3D bunny made with Three.js (`3d/hero-bunny.js`). The site loads the prebuilt `3d/hero-bunny.min.js` (about 140 KB gzipped) only on the home page, after the page has painted. Visitors with reduced motion turned on, low-memory or 2-core devices, data saver, or no WebGL keep the still hero picture instead. To change the bunny, edit `3d/hero-bunny.js`, then run `npm i three@0.187.0 esbuild` once and `npx esbuild 3d/hero-bunny.js --bundle --minify --format=esm --outfile=3d/hero-bunny.min.js`, and bump `?v=` on its import in `app.js`. The 3D bunny needs a web server (GitHub Pages or `python3 -m http.server`); opening `index.html` or the single-file preview straight from disk shows the still picture.

Images go in `assets/` (see `assets/README.md`); missing ones show a placeholder.

## My room (3D, phone first)

`#/room` puts you inside your own 3D room. Drag to look around (or tap Tilt on a phone to look by moving it, then touch and hold the screen to walk forward), tap the floor to walk, pinch to zoom, and tap things to see them. On a computer, arrow keys or WASD also walk. A new room is empty apart from the TV (Mini games) and the doors. Things you own stand in it as little cut-outs: decorations from the decor shop, items from Which room are you?, gifts friends sent and adopted pets. Arrange switches to a dollhouse view you can turn all the way round (drag the floor) and zoom (pinch or scroll), where you drag things around, or put them away. The TV opens Mini games, and the doors to the living room, kitchen and balcony say "coming soon".

- Page and data: `myroom.js`. Room size and owned spaces live in `pnw.home.v1` through `window.HOME` (`HOME.set({ size: 'medium', spaces: ['bedroom', 'kitchen'] })`); sizes are small 5 m, medium 6.5 m, large 8 m. Where things stand is `pnw.room.layout.v1`.
- Loading: a "Building your room" screen shows real download progress (the 3D file is fetched by hand and counted against `ROOM_BYTES` in `myroom.js`; update it when the bundle changes), then "Putting your things in place" while the room is built. If loading fails it offers Try again or a list of your things.
- 3D: edit `3d/room.js` (it reuses the bunny from `3d/hero-bunny.js`), then `npx esbuild 3d/room.js --bundle --minify --format=esm --outfile=3d/room.min.js` and bump `?v=` on its import in `myroom.js`. About 145 KB gzipped, loaded only on this page. No WebGL means a flat list of your things instead.
- Shading: afternoon sun through the balcony glass casts soft shadows (furniture, the bunny and your things; walls and doors don't cast), with soft corner shading and a warm sun patch painted into textures. Devices with under 4 GB memory, fewer than 4 cores or data saver skip the real-time shadows and keep the painted shading, and any device that runs slowly in its first few seconds drops them too.
- Phones get a bottom tab bar (Home, My room, Games, Gift shop, Burrow) and open in the room when there is no link path. `manifest.webmanifest` and the `assets/icon-*.png` icons let people add it to their home screen.

## Decor shop

`#/decor` (`decor.js`) sells things for your room with berries: twelve decorations from 20 to 150 berries, cheapest first. What you buy is kept in `pnw.room.decor.v1` and shows up in My room straight away, where Arrange moves it. Add a decoration by adding an entry to `ITEMS` in `decor.js` (a label, price, one line of text, an optional `size` for tall things, and a `draw` function in a 200 x 200 space with the origin at the bottom centre). The gift shop, My burrow and the room's Shop button all link here.
