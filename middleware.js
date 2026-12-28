/**
 * Password gate for /vision. Vercel runs this before it serves any file under that path.
 *
 * The password is not stored here. The cookie holds sha256("vision-access:" + password), and CHECK is the
 * sha256 of that cookie, so this public file is not enough to forge a cookie.
 * To change the password, replace CHECK with the output of:
 *   printf '%s' 'vision-access:NEW' | shasum -a 256 | cut -d' ' -f1 | tr -d '\n' | shasum -a 256
 */
export const config = { matcher: ['/vision', '/vision/:path*'] };

const CHECK = 'fbe5a1b3b5fafa9aaa4a07f2086fb92313f84ba11eb2a75c31618237de0e276e';
const COOKIE = 'vision_access';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request) {
  const found = (request.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return found ? found.slice(COOKIE.length + 1) : '';
}

export default async function middleware(request) {
  const token = readCookie(request);
  if (token && (await sha256(token)) === CHECK) return undefined;

  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const next = await sha256(`vision-access:${String(form?.get('password') ?? '').trim()}`);
    if ((await sha256(next)) !== CHECK) return page(true);
    return new Response(null, {
      status: 303,
      headers: {
        location: new URL(request.url).pathname,
        'set-cookie': `${COOKIE}=${next}; Path=/vision; Max-Age=${THIRTY_DAYS}; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    });
  }
  return page(false);
}

function page(wrong) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Vision</title>
<style>
:root { --bg: oklch(0.975 0.004 90); --surface: oklch(1 0 0); --ink: oklch(0.24 0.01 80); --muted: oklch(0.52 0.01 80); --line: rgb(0 0 0 / 0.14); --accent: oklch(0.52 0.16 255); --bad: oklch(0.54 0.17 30); color-scheme: light; }
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { min-height: 100dvh; display: grid; place-content: center; padding: 24px 24px 12dvh; background: var(--bg); color: var(--ink); font: 400 16px/1.45 system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { width: min(340px, calc(100vw - 48px)); }
.mark { display: flex; align-items: center; gap: 8px; margin-bottom: 28px; font-weight: 600; }
.mark svg { width: 20px; height: 20px; }
h1 { font-size: 26px; line-height: 1.15; font-weight: 600; letter-spacing: -0.02em; }
form { display: grid; gap: 10px; margin-top: 20px; }
label { color: var(--muted); font-size: 15px; }
input { width: 100%; height: 46px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: inherit; font: inherit; }
input[aria-invalid] { border-color: var(--bad); animation: shake 360ms ease-out; }
button { height: 46px; margin-top: 4px; border: 0; border-radius: 12px; background: var(--ink); color: var(--surface); font: inherit; font-weight: 500; cursor: pointer; transition: scale 150ms ease-out; }
button:active { scale: 0.97; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
input[aria-invalid]:focus-visible { outline-color: var(--bad); }
.error { color: var(--bad); font-size: 15px; }
@keyframes shake { 0% { transform: translateX(0); } 16% { transform: translateX(-10px); } 33% { transform: translateX(10px); } 50% { transform: translateX(-6px); } 66% { transform: translateX(6px); } 83% { transform: translateX(-3px); } 100% { transform: translateX(0); } }
@media (prefers-reduced-motion: reduce) { input[aria-invalid] { animation: none; } }
</style>
</head>
<body>
<main>
<p class="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#2563c9" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 20V11l9-7 9 7v9"/></svg>Vision</p>
<h1>Enter the password</h1>
<form method="post">
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="error"' : ''}>
${wrong ? '<p class="error" id="error" role="alert">That password isn’t right. Try again.</p>' : ''}
<button type="submit">Open Vision</button>
</form>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 401,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}
