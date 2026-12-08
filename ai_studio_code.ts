import express from 'express';
import type { Request, Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_XTREAM_ACTIONS = new Set([
  'auth',
  'get_live_categories',
  'get_live_streams',
  'get_vod_categories',
  'get_vod_streams',
  'get_series_categories',
  'get_series',
  'get_series_info',
  'get_short_epg',
]);

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > 2048) {
    throw new Error('Invalid URL length.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Malformed URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS protocols are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Local or internal hostnames are blocked.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Private IP addresses are blocked.');
    return parsed;
  }
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses || addresses.length === 0) {
    throw new Error('Unable to resolve target hostname.');
  }
  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('Target hostname resolves to a restricted network address.');
    }
  }
  return parsed;
}

async function fetchWithTimeout(url: string, timeoutMs = 15000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'JamRunIPTV/1.0', Accept: '*/*' },
    });
    if (response.url) {
      await assertSafeExternalUrl(response.url);
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

function rewriteM3u8Manifest(manifest: string, baseUrl: string): string {
  return manifest
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return trimmed.replace(/URI="([^"]+)"/g, (_match, uriValue: string) => {
          try {
            const abs = new URL(uriValue, baseUrl).toString();
            return `URI="/api/proxy/stream?url=${encodeURIComponent(abs)}"`;
          } catch {
            return `URI="${uriValue}"`;
          }
        });
      }
      try {
        const resolved = new URL(trimmed, baseUrl).toString();
        return `/api/proxy/stream?url=${encodeURIComponent(resolved)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/proxy/m3u', async (req: Request, res: Response) => {
    try {
      const { url } = req.body as { url?: unknown };
      if (typeof url !== 'string') {
        res.status(400).json({ error: 'Playlist URL is required.' });
        return;
      }
      const safeUrl = await assertSafeExternalUrl(url);
      const upstream = await fetchWithTimeout(safeUrl.toString(), 20000);
      if (!upstream.ok) {
        res.status(502).json({ error: `Upstream server responded with status ${upstream.status}.` });
        return;
      }
      const text = await upstream.text();
      if (text.length > 20 * 1024 * 1024) {
        res.status(413).json({ error: 'Playlist content exceeds the 20MB limit.' });
        return;
      }
      res.json({ content: text, finalUrl: upstream.url || safeUrl.toString() });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to fetch playlist.' });
    }
  });

  app.post('/api/xtream', async (req: Request, res: Response) => {
    try {
      const { serverUrl, username, password, action, seriesId, streamId } = req.body as {
        serverUrl?: unknown;
        username?: unknown;
        password?: unknown;
        action?: unknown;
        seriesId?: unknown;
        streamId?: unknown;
      };
      if (typeof serverUrl !== 'string' || typeof username !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Server URL, username, and password are required.' });
        return;
      }
      if (typeof action !== 'string' || !ALLOWED_XTREAM_ACTIONS.has(action)) {
        res.status(400).json({ error: 'Unsupported Xtream action.' });
        return;
      }
      const safeBase = await assertSafeExternalUrl(serverUrl);
      const endpoint = new URL('/player_api.php', safeBase);
      endpoint.searchParams.set('username', username.trim());
      endpoint.searchParams.set('password', password.trim());
      if (action !== 'auth') endpoint.searchParams.set('action', action);
      if (action === 'get_series_info' && (typeof seriesId === 'string' || typeof seriesId === 'number')) {
        endpoint.searchParams.set('series_id', String(seriesId));
      }
      if (action === 'get_short_epg' && (typeof streamId === 'string' || typeof streamId === 'number')) {
        endpoint.searchParams.set('stream_id', String(streamId));
      }
      const upstream = await fetchWithTimeout(endpoint.toString(), 15000);
      if (!upstream.ok) {
        res.status(502).json({ error: `Xtream server responded with status ${upstream.status}.` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to reach Xtream server.' });
    }
  });

  app.get('/api/proxy/stream', async (req: Request, res: Response) => {
    try {
      const rawUrl = req.query.url;
      if (typeof rawUrl !== 'string') {
        res.status(400).json({ error: 'Missing stream URL.' });
        return;
      }
      const safeUrl = await assertSafeExternalUrl(rawUrl);
      const upstream = await fetchWithTimeout(safeUrl.toString(), 20000);
      if (!upstream.ok) {
        res.status(upstream.status).send('Upstream stream error.');
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const isM3u8 =
        safeUrl.pathname.toLowerCase().endsWith('.m3u8') ||
        contentType.toLowerCase().includes('mpegurl') ||
        contentType.toLowerCase().includes('m3u');

      if (isM3u8) {
        const text = await upstream.text();
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(rewriteM3u8Manifest(text, upstream.url || safeUrl.toString()));
        return;
      }

      res.setHeader('Content-Type', contentType);
      if (!upstream.body) {
        res.status(204).end();
        return;
      }
      const reader = upstream.body.getReader();
      req.on('close', () => {
        void reader.cancel().catch(() => {});
      });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      res.end();
    } catch (error) {
      if (!res.headersSent) {
        res.status(400).json({ error: error instanceof Error ? error.message : 'Stream proxy error.' });
      } else {
        res.end();
      }
    }
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JamRun IPTV listening on http://localhost:${PORT}`);
  });
}

void startServer();