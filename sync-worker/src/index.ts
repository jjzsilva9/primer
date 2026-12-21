// Primer sync worker: the only server-side piece of GitHub sign-in.
// It holds the GitHub App's client secret and exchanges OAuth codes and
// refresh tokens for user access tokens. It stores nothing and logs nothing.
//
// Routes
//   GET  /login     -> redirect to GitHub's authorize page (state in a short-lived cookie)
//   GET  /callback  -> exchange ?code for tokens, hand them to the site:
//                      popup: postMessage to window.opener, restricted to SITE_ORIGIN
//                      redirect mode: 302 to the site (SITE_ORIGIN only) with tokens in the URL fragment
//   POST /refresh   -> { refresh_token } -> fresh tokens (CORS: SITE_ORIGIN only)
export interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  /** e.g. "https://alice.github.io" (scheme + host, no path) */
  SITE_ORIGIN: string;
}

const GH_AUTHORIZE = 'https://github.com/login/oauth/authorize';
const GH_TOKEN = 'https://github.com/login/oauth/access_token';
const STATE_COOKIE = 'primer_oauth';

const sec = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

function cors(env: Env, req: Request): Record<string, string> | null {
  const origin = req.headers.get('Origin');
  if (origin !== env.SITE_ORIGIN) return null;
  return { 'Access-Control-Allow-Origin': env.SITE_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' };
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...sec, ...extra } });

function readCookie(req: Request, name: string) {
  const c = req.headers.get('Cookie') ?? '';
  const m = c.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function randomState() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]!);
}

function validReturn(env: Env, ret: string | null) {
  if (!ret) return null;
  try {
    const u = new URL(ret);
    return u.origin === env.SITE_ORIGIN ? u.origin + u.pathname + u.search : null;
  } catch {
    return null;
  }
}

async function exchange(env: Env, params: Record<string, string>) {
  const res = await fetch(GH_TOKEN, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'primer-sync-worker' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, ...params }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.error || !data.access_token) return { error: String(data.error_description ?? data.error ?? `GitHub returned ${res.status}`) };
  const pick = (k: string) => (data[k] === undefined ? undefined : data[k]);
  return { access_token: String(data.access_token), refresh_token: pick('refresh_token'), expires_in: pick('expires_in'), refresh_token_expires_in: pick('refresh_token_expires_in'), token_type: 'bearer' };
}

function handoffPage(env: Env, payload: Record<string, unknown>) {
  const nonce = randomState();
  // JSON inside <script>: escape "<" so the payload can't close the tag.
  const data = JSON.stringify({ type: 'primer-auth', ...payload }).replace(/</g, '\\u003c');
  const target = JSON.stringify(env.SITE_ORIGIN);
  const html = `<!doctype html><meta charset="utf-8"><title>Signing in…</title><meta name="viewport" content="width=device-width">
<body style="font:16px system-ui;padding:2rem"><p id="m">Finishing sign-in…</p>
<script nonce="${nonce}">
  (function () {
    var d = ${data};
    if (window.opener) { window.opener.postMessage(d, ${target}); window.close(); }
    document.getElementById('m').textContent = d.error ? 'Sign-in failed: ' + d.error : 'Signed in. You can close this window.';
  })();
</script></body>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'`,
      'Set-Cookie': `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
      ...sec,
    },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.SITE_ORIGIN) return json({ error: 'worker not configured' }, 500);

    if (url.pathname === '/login' && req.method === 'GET') {
      const state = randomState();
      const ret = validReturn(env, url.searchParams.get('return'));
      const cookieVal = JSON.stringify({ s: state, r: url.searchParams.get('mode') === 'redirect' ? ret : null });
      const auth = new URL(GH_AUTHORIZE);
      auth.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
      auth.searchParams.set('redirect_uri', `${url.origin}/callback`);
      auth.searchParams.set('state', state);
      return new Response(null, {
        status: 302,
        headers: { Location: auth.toString(), 'Set-Cookie': `${STATE_COOKIE}=${encodeURIComponent(cookieVal)}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`, ...sec },
      });
    }

    if (url.pathname === '/callback' && req.method === 'GET') {
      let saved: { s?: string; r?: string | null } = {};
      try { saved = JSON.parse(readCookie(req, STATE_COOKIE) ?? '{}'); } catch { /* bad cookie */ }
      const state = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      if (!state || !saved.s || state !== saved.s) return handoffPage(env, { error: 'state mismatch — please try signing in again' });
      if (!code) return handoffPage(env, { error: url.searchParams.get('error_description') ?? 'no code returned' });
      const tokens = await exchange(env, { code, redirect_uri: `${url.origin}/callback` });
      const ret = validReturn(env, saved.r ?? null);
      if (ret && !('error' in tokens && tokens.error)) {
        const frag = encodeURIComponent(JSON.stringify(tokens));
        return new Response(null, { status: 302, headers: { Location: `${ret}#primer-auth=${frag}`, 'Set-Cookie': `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, ...sec } });
      }
      return handoffPage(env, tokens);
    }

    if (url.pathname === '/refresh') {
      const h = cors(env, req);
      if (!h) return json({ error: 'origin not allowed' }, 403);
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, ...sec } });
      if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405, h);
      const body = (await req.json().catch(() => ({}))) as { refresh_token?: unknown };
      if (typeof body.refresh_token !== 'string' || !body.refresh_token) return json({ error: 'refresh_token required' }, 400, h);
      const tokens = await exchange(env, { grant_type: 'refresh_token', refresh_token: body.refresh_token });
      return json(tokens, 'error' in tokens && tokens.error ? 401 : 200, h);
    }

    if (url.pathname === '/' ) return new Response('Primer sync worker. It only exchanges GitHub sign-in codes for tokens.', { headers: { 'Content-Type': 'text/plain', ...sec } });
    return json({ error: 'not found' }, 404);
  },
};
