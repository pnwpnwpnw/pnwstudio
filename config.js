// Site settings. After deploying the API (server/README.md), put its address here.
//   CUTE_API        the Worker address, e.g. https://cute-studio-api.<your-subdomain>.workers.dev
//                   Empty: the big wish tree runs as a preview with sample wishes, saved on this device.
//   CUTE_TURNSTILE  optional Turnstile site key; set it together with the TURNSTILE_SECRET on the Worker.
window.CUTE_API = '';
window.CUTE_TURNSTILE = '';

// Testing only: ?api=http://localhost:8787 points the page at a local Worker (localhost addresses only).
(() => {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(q)) window.CUTE_API = q;
})();
