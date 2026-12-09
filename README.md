# pnw studio

*A little happiness for your day.* A cozy space for fun games, creative activities, and seasonal delights.

Clickable mockup of the pnw studio website, built from the Canva design.

**Live:** https://pnwpnwpnw.github.io/pnwstudio/

## Pages

- Home
- Relaxation (`#/relaxation`)
- Gift (`#/gift`)
- Festive Activities (`#/festive`)
- Game: Gingerbread fortune cookie (`#/play/gingerbread`): decorate, bake, break it open for a December fortune. Fortunes are listed at the top of `games/gingerbread.js`.
- Game: Cozy room (`#/play/cozyroom`): pick a wall and floor, arrange furniture, turn the lights off, save a picture. Items are listed at the top of `games/cozyroom.js`.

## Run locally

Open `index.html` in a browser. To make a single shareable file, run `python3 build-preview.py`. When `styles.css` or a script changes, bump the `?v=` tag on its link in `index.html`.

## 3D bunny

The home hero shows a 3D bunny made with Three.js (`3d/hero-bunny.js`). The site loads the prebuilt `3d/hero-bunny.min.js` (about 140 KB gzipped) only on the home page, after the page has painted. Visitors with reduced motion turned on, low-memory or 2-core devices, data saver, or no WebGL keep the still hero picture instead. To change the bunny, edit `3d/hero-bunny.js`, then run `npm i three@0.187.0 esbuild` once and `npx esbuild 3d/hero-bunny.js --bundle --minify --format=esm --outfile=3d/hero-bunny.min.js`, and bump `?v=` on its import in `app.js`. The 3D bunny needs a web server (GitHub Pages or `python3 -m http.server`); opening `index.html` or the single-file preview straight from disk shows the still picture.

Images go in `assets/` (see `assets/README.md`); missing ones show a placeholder.
