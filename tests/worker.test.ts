import { describe, it, expect, vi, beforeEach } from 'vitest';
import worker, { type Env } from '../sync-worker/src/index';

const env: Env = { GITHUB_CLIENT_ID: 'Iv1.test', GITHUB_CLIENT_SECRET: 'shh', SITE_ORIGIN: 'https://alice.github.io' };
const W = 'https://primer-sync.alice.workers.dev';

function ghToken(body: Record<string, unknown>, status = 200) {
  return vi.fn(async (_url: string, init: RequestInit) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

beforeEach(() => vi.unstubAllGlobals());

describe('sync worker', () => {
  it('/login redirects to GitHub with state and sets a state cookie', async () => {
    const res = await worker.fetch(new Request(`${W}/login`), env);
    expect(res.status).toBe(302);
    const loc = new URL(res.headers.get('Location')!);
    expect(loc.origin + loc.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(loc.searchParams.get('client_id')).toBe('Iv1.test');
    expect(loc.searchParams.get('redirect_uri')).toBe(`${W}/callback`);
    const state = loc.searchParams.get('state')!;
    expect(res.headers.get('Set-Cookie')).toContain(encodeURIComponent(state));
    expect(res.headers.get('Set-Cookie')).toMatch(/HttpOnly; Secure; SameSite=Lax/);
  });

  async function loginCookie(qs = '') {
    const res = await worker.fetch(new Request(`${W}/login${qs}`), env);
    const state = new URL(res.headers.get('Location')!).searchParams.get('state')!;
    const cookie = res.headers.get('Set-Cookie')!.split(';')[0];
    return { state, cookie };
  }

  it('/callback rejects a mismatched state without calling GitHub', async () => {
    const f = ghToken({});
    vi.stubGlobal('fetch', f);
    const { cookie } = await loginCookie();
    const res = await worker.fetch(new Request(`${W}/callback?code=abc&state=WRONG`, { headers: { Cookie: cookie } }), env);
    expect(await res.text()).toContain('state mismatch');
    expect(f).not.toHaveBeenCalled();
  });

  it('/callback exchanges the code and posts tokens only to SITE_ORIGIN', async () => {
    const f = ghToken({ access_token: 'ghu_x', refresh_token: 'ghr_y', expires_in: 28800, refresh_token_expires_in: 15897600 });
    vi.stubGlobal('fetch', f);
    const { state, cookie } = await loginCookie();
    const res = await worker.fetch(new Request(`${W}/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } }), env);
    const html = await res.text();
    const body = JSON.parse((f.mock.calls[0][1] as RequestInit).body as string);
    expect(body).toMatchObject({ client_id: 'Iv1.test', client_secret: 'shh', code: 'abc' });
    expect(html).toContain('postMessage(d, "https://alice.github.io")');
    expect(html).toContain('"access_token":"ghu_x"');
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('escapes "<" in the token payload', async () => {
    vi.stubGlobal('fetch', ghToken({ error: 'bad', error_description: '</script><script>alert(1)</script>' }, 400));
    const { state, cookie } = await loginCookie();
    const html = await (await worker.fetch(new Request(`${W}/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } }), env)).text();
    expect(html).not.toContain('</script><script>alert');
  });

  it('redirect mode only returns to SITE_ORIGIN, with tokens in the fragment', async () => {
    vi.stubGlobal('fetch', ghToken({ access_token: 'ghu_x' }));
    let { state, cookie } = await loginCookie(`?mode=redirect&return=${encodeURIComponent('https://alice.github.io/primer/stats/')}`);
    let res = await worker.fetch(new Request(`${W}/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } }), env);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toMatch(/^https:\/\/alice\.github\.io\/primer\/stats\/#primer-auth=/);
    ({ state, cookie } = await loginCookie(`?mode=redirect&return=${encodeURIComponent('https://evil.example/')}`));
    res = await worker.fetch(new Request(`${W}/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } }), env);
    expect(res.status).toBe(200); // falls back to the postMessage page, never redirects elsewhere
  });

  it('/refresh enforces the CORS allowlist and refreshes tokens', async () => {
    const f = ghToken({ access_token: 'ghu_new', refresh_token: 'ghr_new', expires_in: 28800 });
    vi.stubGlobal('fetch', f);
    const bad = await worker.fetch(new Request(`${W}/refresh`, { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' }), env);
    expect(bad.status).toBe(403);
    const pre = await worker.fetch(new Request(`${W}/refresh`, { method: 'OPTIONS', headers: { Origin: env.SITE_ORIGIN } }), env);
    expect(pre.status).toBe(204);
    expect(pre.headers.get('Access-Control-Allow-Origin')).toBe(env.SITE_ORIGIN);
    const ok = await worker.fetch(new Request(`${W}/refresh`, { method: 'POST', headers: { Origin: env.SITE_ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: 'ghr_old' }) }), env);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ access_token: 'ghu_new', refresh_token: 'ghr_new' });
    expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string)).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'ghr_old' });
  });

  it('refuses to run unconfigured', async () => {
    const res = await worker.fetch(new Request(`${W}/login`), { ...env, GITHUB_CLIENT_SECRET: '' });
    expect(res.status).toBe(500);
  });
});
