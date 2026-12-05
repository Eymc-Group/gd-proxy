// ─────────────────────────────────────────────────────
// GD Webport Proxy Worker
// Works for: login (account), game data, and fallback
// URL format: https://your-worker.workers.dev/?url=<encoded_boomlings_url>
// ─────────────────────────────────────────────────────

export default {
  async fetch(request, env, ctx) {

    // ── CORS preflight ──────────────────────────────────
    if (request.method === 'OPTIONS') {
      return respond(null, 204);
    }

    // ── Parse ?url= parameter ───────────────────────────
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get('url');

    if (!raw) {
      return respond('Missing ?url= parameter', 400);
    }

    // ── Validate the target URL ──────────────────────────
    let target;
    try {
      target = new URL(decodeURIComponent(raw));
    } catch {
      return respond('Invalid URL', 400);
    }

    // ── Security: only allow boomlings.com ──────────────
    if (!target.hostname.endsWith('boomlings.com')) {
      return respond('Only boomlings.com targets are allowed', 403);
    }

    // ── Forward the request to boomlings.com ────────────
    try {
      const proxied = await fetch(target.toString(), {
        method: request.method,
        headers: {
          'Content-Type': request.headers.get('Content-Type')
                          || 'application/x-www-form-urlencoded',
          'User-Agent': 'GDWebport/1.0',
        },
        body: (request.method !== 'GET' && request.method !== 'HEAD')
              ? request.body
              : undefined,
      });

      const body        = await proxied.text();
      const contentType = proxied.headers.get('Content-Type') || 'text/plain';

      return respond(body, proxied.status, { 'Content-Type': contentType });

    } catch (err) {
      return respond('Proxy error: ' + err.message, 502);
    }
  }
};

// ── Helper: build a response with CORS headers ────────
function respond(body, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin':  '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age':       '86400',
      ...extra,
    },
  });
}
