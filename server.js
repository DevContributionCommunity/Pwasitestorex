import crypto from 'crypto';
import dns from 'dns/promises';
import express from 'express';
import fsSync from 'fs';
import fs from 'fs/promises';
import JSZip from 'jszip';
import net from 'net';
import path from 'path';
import { chromium } from 'playwright-core';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '256kb' }));

const ALLOWED_VIDEO_URL =
  'https://github.com/Akhil80git/TurboHub/releases/download/788/Video.by._.the.explorer.__.DhTL-DIR5ue.mp4';

const IMAGES_DIR = path.join(__dirname, 'src', 'assets', 'images');
const SITES_IMAGES_DIR = path.join(IMAGES_DIR, 'sites');
const SITES_JSON_PATH = path.join(__dirname, 'src', 'data', 'sites.json');
const RAW_HOME_HTML_PATH = path.join(__dirname, 'index.html');

// Allowlisted web apps / PWAs with verified real icons & metadata
const PWA_APPS = {
  p2pchat: {
    id: 'p2pchat',
    name: 'P2PChat',
    shortName: 'P2PChat',
    subtitle: 'Direct Peer Chat & Calls · PWA',
    fileSlug: 'P2PChat-PWA',
    description:
      'Instant peer-to-peer WebRTC chat and HD calls opened directly by scanning a QR code or username.',
    url: 'https://p2pchat-lake.vercel.app/',
    iconFile: 'real_p2pchat_pwa.png',
    iconExt: 'png',
    iconMime: 'image/png',
    iconSize: '512x512',
    themeColor: '#07070a',
    bgColor: '#07070a',
    screenshots: [
      { type: 'img', src: '/assets/images/shots/p2p_qr.jpg', alt: 'P2PChat main chats screen' },
      { type: 'img', src: '/assets/images/shots/p2p_6_online.jpg', alt: 'P2PChat global users' },
      { type: 'img', src: '/assets/images/shots/p2p_calls.jpg', alt: 'P2PChat HD calls screen' },
      { type: 'img', src: '/assets/images/shots/p2p_5_requests.jpg', alt: 'P2PChat message requests' },
      { type: 'img', src: '/assets/images/shots/p2p_7_ext.jpg', alt: 'P2PChat extension browser' },
      { type: 'img', src: '/assets/images/shots/p2p_4_profile.jpg', alt: 'P2PChat create profile' },
      { type: 'img', src: '/assets/images/shots/p2p_settings.jpg', alt: 'P2PChat settings screen' },
      { type: 'img', src: '/assets/images/shots/p2p_9_light.jpg', alt: 'P2PChat light theme' },
      { type: 'img', src: '/assets/images/shots/p2p_10_selfchat.jpg', alt: 'P2PChat self chat notes' },
    ],
  },
  sheryians: {
    id: 'sheryians',
    name: 'Sheryians Coding School',
    shortName: 'Sheryians',
    subtitle: 'Learn Coding & Development · Educational',
    fileSlug: 'Sheryians-Coding-School-PWA',
    description:
      'Learn coding with Sheryians Coding School. Explore web development, data science, and job-ready programs in India.',
    url: 'https://sheryians.com/',
    iconFile: 'real_sheryians.jpg',
    iconExt: 'jpg',
    iconMime: 'image/jpeg',
    iconSize: '1440x1440',
    themeColor: '#000000',
    bgColor: '#000000',
    screenshots: [
      { type: 'img', src: '/assets/images/shots/sheryians_1.jpg', alt: 'Sheryians Coding School home' },
      { type: 'img', src: '/assets/images/shots/sheryians_2.jpg', alt: 'Sheryians community & start learning' },
      { type: 'img', src: '/assets/images/shots/sheryians_3.jpg', alt: 'Sheryians courses overview' },
      { type: 'img', src: '/assets/images/shots/sheryians_4.jpg', alt: 'Sheryians campus events & reviews' },
      { type: 'img', src: '/assets/images/shots/sheryians_5.jpg', alt: 'Sheryians YouTube tutorials' },
      { type: 'img', src: '/assets/images/shots/sheryians_6.jpg', alt: 'Sheryians live AI cohorts' },
      { type: 'img', src: '/assets/images/shots/sheryians_7.jpg', alt: 'Why Sheryians comparison' },
    ],
  },
};

const BASE_SUGGESTION_APPS = [
  {
    id: 'dca-portal',
    name: 'DCA Portal',
    subtitle: 'Education',
    icon: '/assets/images/thumbs/dca.jpg',
    iconClass: 'icon-dca-real',
    fallback: 'DC',
    color: '#1d4ed8',
    href: '/?open=dca-portal',
  },
  {
    id: 'pikashow',
    name: 'Pikashow',
    subtitle: 'Streaming',
    icon: '/assets/images/thumbs/pikashow.jpg',
    iconClass: 'icon-pikashow-real',
    fallback: 'PK',
    color: '#3d3e42',
    href: '/?open=pikashow',
  },
  {
    id: 'blinkqr',
    name: 'BlinkQR',
    subtitle: 'Utility',
    icon: '/assets/images/thumbs/blinkqr.jpg',
    iconClass: 'icon-blinkqr-real',
    fallback: 'BQ',
    color: '#0a0a12',
    href: '/?open=blinkqr',
  },
  {
    id: 'p2p-chat',
    name: 'P2P Chat',
    subtitle: 'Social',
    icon: '/assets/images/thumbs/p2p_chat.jpg',
    iconClass: '',
    fallback: 'P2',
    color: '#01875f',
    href: '/?open=p2p-chat',
  },
  {
    id: 'p2pchat',
    name: 'P2PChat',
    subtitle: 'PWA',
    icon: '/assets/images/thumbs/p2pchat.jpg',
    iconClass: 'icon-blinkqr-real',
    fallback: 'PC',
    color: '#07070a',
    href: '/pwa/p2pchat/',
  },
  {
    id: 'sheryians',
    name: 'Sheryians',
    subtitle: 'Educational',
    icon: '/assets/images/thumbs/sheryians.jpg',
    iconClass: 'icon-sheryians-real',
    fallback: 'SC',
    color: '#000000',
    href: '/pwa/sheryians/',
  },
  {
    id: 'p2p-web-app',
    name: 'P2P Web App',
    subtitle: 'ZIP',
    icon: '/assets/images/thumbs/p2p_pwa.jpg',
    iconClass: '',
    fallback: 'PW',
    color: '#334155',
    href: '/?open=p2p-web-app',
  },
  {
    id: 'demo-video',
    name: 'Demo Video',
    subtitle: 'Video',
    icon: '/assets/images/thumbs/video.jpg',
    iconClass: '',
    fallback: '▶',
    color: '#0f172a',
    href: '/?open=demo-video',
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashString(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getCategoryKey(subtitle) {
  return String(subtitle || 'Web App').split('·')[0].trim().toLowerCase();
}

function rotateArray(arr, seed) {
  if (arr.length <= 1) return arr;
  const offset = seed % arr.length;
  return arr.slice(offset).concat(arr.slice(0, offset));
}

// Load pre-verified catalog of live user-provided sites & PWAs (strict allowlist)
let EXTRA_SITES = [];
try {
  const raw = fsSync.readFileSync(SITES_JSON_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) EXTRA_SITES = parsed;
} catch {
  EXTRA_SITES = [];
}

let EXTRA_SITES_BY_ID = Object.create(null);
let ALL_SUGGESTION_APPS = [...BASE_SUGGESTION_APPS];
let SITES_JSON_STR = '[]';
let SITES_JSON_BUF = Buffer.from('[]', 'utf8');
let SITES_JSON_GZ = zlib.gzipSync(SITES_JSON_BUF, { level: 6 });
let HOME_HTML_BUF = null;
let HOME_HTML_GZ = null;

// In-memory cache of pre-gzipped /pwa/:id/ HTML for instant repeat loads
const pwaHtmlCache = new Map();

function rebuildCatalogCaches() {
  const nextById = Object.create(null);
  const nextSuggestions = [...BASE_SUGGESTION_APPS];
  const seenIds = new Set(BASE_SUGGESTION_APPS.map((a) => a.id));

  for (const s of EXTRA_SITES) {
    if (!s || !s.id || PWA_APPS[s.id]) continue;
    const shotList = Array.isArray(s.shots) && s.shots.length ? s.shots : s.shot ? [s.shot] : [];
    const iconSrc = s.icon || shotList[0] || '/assets/images/thumbs/p2pchat.jpg';
    const letters = (s.name || 'AP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AP';
    nextById[s.id] = {
      id: s.id,
      name: s.fullName || s.name,
      shortName: s.name,
      subtitle: s.subtitle || 'Web App',
      description: s.desc || s.fullName || s.name,
      url: s.url,
      iconSrc,
      iconMime: iconSrc.endsWith('.png') ? 'image/png' : iconSrc.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg',
      iconSize: s.icon ? '512x512' : '390x844',
      themeColor: s.themeColor || s.color || '#01875f',
      bgColor: s.color || '#0f172a',
      frameBlocked: Boolean(s.frameBlocked),
      screenshots: shotList.map((src, i) => ({ type: 'img', src, alt: `${s.name} screenshot ${i + 1}` })),
    };

    if (
      !seenIds.has(s.id) &&
      s.url !== 'https://p2pchat-lake.vercel.app/' &&
      s.url !== 'https://sheryians.com/'
    ) {
      seenIds.add(s.id);
      nextSuggestions.push({
        id: s.id,
        name: s.name,
        subtitle: s.subtitle || 'Web App',
        icon: iconSrc,
        iconClass: s.icon ? '' : 'icon-site-shot',
        fallback: letters,
        color: s.color || '#0f172a',
        href: s.hasPwa ? `/pwa/${s.id}/` : `/?open=${encodeURIComponent(s.id)}`,
      });
    }
  }

  EXTRA_SITES_BY_ID = nextById;
  ALL_SUGGESTION_APPS = nextSuggestions;
  SITES_JSON_STR = JSON.stringify(EXTRA_SITES);
  SITES_JSON_BUF = Buffer.from(SITES_JSON_STR, 'utf8');
  SITES_JSON_GZ = zlib.gzipSync(SITES_JSON_BUF, { level: 6 });
  const safeInlineSites = SITES_JSON_STR.replace(/</g, '\\u003c');

  try {
    const rawHome = fsSync.readFileSync(RAW_HOME_HTML_PATH, 'utf8');
    const inlined = rawHome.replace(
      '<!--__INLINE_SITES__-->',
      () => `<script>window.__INITIAL_SITES__=${safeInlineSites};</script>`
    );
    HOME_HTML_BUF = Buffer.from(inlined, 'utf8');
    HOME_HTML_GZ = zlib.gzipSync(HOME_HTML_BUF, { level: 6 });
  } catch {
    HOME_HTML_BUF = null;
    HOME_HTML_GZ = null;
  }

  pwaHtmlCache.clear();
}

rebuildCatalogCaches();

function buildSuggestionsForApp(currentId, currentSubtitle) {
  const seed = hashString(currentId);
  const targetCat = getCategoryKey(currentSubtitle);
  const sameCat = [];
  const others = [];
  for (const appItem of ALL_SUGGESTION_APPS) {
    if (appItem.id === currentId) continue;
    if (targetCat && getCategoryKey(appItem.subtitle) === targetCat) {
      sameCat.push(appItem);
    } else {
      others.push(appItem);
    }
  }
  return rotateArray(sameCat, seed).concat(rotateArray(others, seed));
}

function sendCompressed(req, res, contentType, rawBuf, gzBuf, cacheControl) {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Vary', 'Accept-Encoding');
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  const accept = req.headers['accept-encoding'] || '';
  if (gzBuf && /\bgzip\b/i.test(accept)) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(gzBuf.length));
    return res.send(gzBuf);
  }
  res.setHeader('Content-Length', String(rawBuf.length));
  return res.send(rawBuf);
}

function getPwaItem(id) {
  if (Object.prototype.hasOwnProperty.call(PWA_APPS, id)) return PWA_APPS[id];
  if (Object.prototype.hasOwnProperty.call(EXTRA_SITES_BY_ID, id)) return EXTRA_SITES_BY_ID[id];
  return null;
}

// Read-only allowlisted site catalog for home grid (pre-gzipped)
app.get('/api/sites', (req, res) => {
  return sendCompressed(req, res, 'application/json; charset=utf-8', SITES_JSON_BUF, SITES_JSON_GZ, 'no-cache');
});

// Serve generated & extracted visual assets with aggressive browser caching
app.use(
  '/assets/images',
  express.static(IMAGES_DIR, {
    maxAge: '30d',
    etag: true,
    dotfiles: 'deny',
  })
);

// Lightweight service worker enabling native PWA install prompts for /pwa/:id/
app.get('/pwa/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/pwa/');
  res.setHeader('Cache-Control', 'no-cache');
  res.send(`self.addEventListener('install', (e) => {
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`);
});

// Real W3C Web App Manifest for each TurboHub-wrapped PWA
app.get('/pwa/:id/manifest.webmanifest', (req, res) => {
  const item = getPwaItem(req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'App not found' });
  }
  const iconHref = item.iconFile ? `/assets/images/${item.iconFile}` : item.iconSrc;
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.json({
    id: `/pwa/${item.id}/`,
    name: item.name,
    short_name: item.shortName,
    description: item.description,
    start_url: `/pwa/${item.id}/`,
    scope: `/pwa/${item.id}/`,
    display: 'standalone',
    background_color: item.bgColor,
    theme_color: item.themeColor,
    icons: [
      {
        src: iconHref,
        sizes: item.iconSize,
        type: item.iconMime,
        purpose: 'any',
      },
      {
        src: iconHref,
        sizes: item.iconSize,
        type: item.iconMime,
        purpose: 'maskable',
      },
    ],
  });
});

// Standalone installable PWA installer & launcher hosted right on TurboHub
// Does NOT open the external website during install — only loads full-screen once installed (standalone mode) or explicitly launched.
app.get(['/pwa/:id', '/pwa/:id/'], (req, res) => {
  const item = getPwaItem(req.params.id);
  if (!item) {
    return res.status(404).send('App not found');
  }

  const cachedPage = pwaHtmlCache.get(item.id);
  if (cachedPage) {
    return sendCompressed(req, res, 'text/html; charset=utf-8', cachedPage.raw, cachedPage.gz, 'public, max-age=300');
  }

  const safeName = escapeHtml(item.name);
  const safeShort = escapeHtml(item.shortName);
  const safeSub = escapeHtml(item.subtitle || '');
  const safeDesc = escapeHtml(item.description);
  const safeIcon = escapeHtml(item.iconFile ? `/assets/images/${item.iconFile}` : item.iconSrc);
  const safeSiteUrl = escapeHtml(item.url);

  const shotsHtml = (item.screenshots || [])
    .map((s, idx) => {
      if (s.type === 'img') {
        const loadAttrs = idx < 4 ? 'decoding="async" fetchpriority="high"' : 'loading="lazy" decoding="async"';
        return (
          `<button type="button" class="shot-card" data-zoom="${escapeHtml(s.src)}" data-alt="${escapeHtml(s.alt)}" aria-label="Preview ${escapeHtml(s.alt)}">` +
          `<img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.alt)}" ${loadAttrs} referrerpolicy="no-referrer">` +
          `</button>`
        );
      }
      let middle = '';
      if (s.qr) {
        middle = `<div class="mini-qr-box"><svg width="54" height="54" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-2 2h2v2h-2v-2zm4-4h2v6h-2v-6zm-4 6h4v2h-4v-2z"/></svg></div>`;
      } else if (s.call) {
        middle = `<div class="mini-call-avatar">${escapeHtml(s.call)}</div><div class="mini-call-actions"><span class="mini-call-dot">M</span><span class="mini-call-dot">V</span><span class="mini-call-dot end">×</span></div>`;
      } else if (s.rows) {
        const rowsHtml = s.rows
          .map(([k, v]) => `<div class="mini-row"><span>${escapeHtml(k)}</span><span style="opacity:.65">${escapeHtml(v)}</span></div>`)
          .join('');
        const barHtml = typeof s.bar === 'number'
          ? `<div class="mini-bar"><span style="width:${s.bar}%"></span></div>`
          : '';
        middle = `<div class="mini-block">${rowsHtml}${barHtml}</div>`;
      }
      const btnHtml = s.btn ? `<div class="mini-btn">${escapeHtml(s.btn)}</div>` : '';
      return (
        `<div class="shot-card mini-card ${escapeHtml(s.theme || 'mini-dark')}">` +
        `<div class="mini-head"><span>${escapeHtml(s.headLeft)}</span><span>${escapeHtml(s.headRight)}</span></div>` +
        `<div class="mini-title">${escapeHtml(s.title)}</div>` +
        `<div class="mini-sub">${escapeHtml(s.sub)}</div>` +
        middle +
        btnHtml +
        `</div>`
      );
    })
    .join('');

  const initialShotCount = (item.screenshots || []).filter((s) => s.type === 'img').length;
  const suggestionList = buildSuggestionsForApp(item.id, item.subtitle);
  const suggestionsHtml = suggestionList
    .map(
      (s) =>
        `<a class="suggest-item" href="${escapeHtml(s.href)}">` +
        `<div class="suggest-icon ${escapeHtml(s.iconClass || '')}">` +
        `<img src="${escapeHtml(s.icon)}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('failed')">` +
        `<span class="suggest-fallback" style="background:${escapeHtml(s.color || '#0f172a')}">${escapeHtml(s.fallback || 'AP')}</span>` +
        `</div>` +
        `<span class="suggest-name">${escapeHtml(s.name)}</span>` +
        `</a>`
    )
    .join('');

  const pageHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="${escapeHtml(item.themeColor)}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${safeShort}">
<meta name="description" content="${safeDesc}">
<title>${safeName} — Install App</title>
<link rel="icon" type="${escapeHtml(item.iconMime)}" href="${safeIcon}">
<link rel="apple-touch-icon" href="${safeIcon}">
<link rel="manifest" href="/pwa/${item.id}/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    min-height: 100%;
    font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
    background: #ffffff;
    color: #16181a;
    -webkit-font-smoothing: antialiased;
  }
  .installer-view {
    min-height: 100vh;
    min-height: 100dvh;
    background: #ffffff;
  }
  .detail-inner {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 14px 16px 40px;
  }
  .topbar-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    color: #666c74;
    text-decoration: none;
    font-size: 13.5px;
    font-weight: 600;
    margin-bottom: 12px;
  }
  .topbar-link:hover { color: #16181a; }
  .detail-head {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 18px;
  }
  .icon {
    width: 66px;
    height: 66px;
    border-radius: 16px;
    object-fit: cover;
    background: ${escapeHtml(item.bgColor)};
    border: 1px solid rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
  }
  .detail-meta { min-width: 0; flex: 1; }
  .title {
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: #16181a;
    margin-bottom: 4px;
    text-wrap: balance;
  }
  .subtitle {
    font-size: 13px;
    font-weight: 500;
    color: #666c74;
    line-height: 1.35;
  }
  .btn-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 24px;
  }
  .btn {
    width: 100%;
    height: 44px;
    padding: 0 16px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 700;
    border: 1px solid #e6e8eb;
    background: #f5f6f8;
    color: #16181a;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    text-decoration: none;
    transition: background-color 140ms ease, transform 120ms ease;
  }
  .btn:hover { background: #eceef1; }
  .btn:active { transform: scale(0.98); }
  .btn-primary {
    background: #01875f;
    border-color: #01875f;
    color: #ffffff;
  }
  .btn-primary:hover { background: #01704f; }
  .btn-primary:disabled { background: #6b7280; border-color: #6b7280; cursor: default; }
  .status-box {
    margin: -14px 0 22px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f5f6f8;
    border: 1px solid #e6e8eb;
    font-size: 12.5px;
    color: #4a4f55;
    line-height: 1.45;
    display: none;
  }
  .status-box.show { display: block; }
  .status-box.ok { background: #e6f4ef; border-color: #b7e1d1; color: #0b5d44; }
  .section-title {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: #16181a;
    margin-bottom: 12px;
  }
  .shots-strip {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    padding: 2px 2px 10px;
    margin: 0 -2px 20px;
    scrollbar-width: thin;
    scrollbar-color: #d1d5db transparent;
  }
  .shots-strip::-webkit-scrollbar { height: 5px; }
  .shots-strip::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 999px; }
  .shot-card {
    flex: 0 0 162px;
    aspect-ratio: 9 / 16;
    scroll-snap-align: start;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid #e6e8eb;
    background: #f5f6f8;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    padding: 0;
    cursor: zoom-in;
    display: block;
    text-align: left;
    transition: transform 150ms ease;
  }
  .shot-card:hover { transform: translateY(-2px); }
  .shot-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .shot-card.mini-card {
    cursor: default;
    padding: 12px 11px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .shot-card.mini-card:hover { transform: none; }
  .mini-dark { background: #0d1016; color: #f3f4f6; border-color: #1f2430; }
  .mini-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 700;
    opacity: 0.9;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  }
  .mini-title { font-size: 13px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; }
  .mini-sub { font-size: 10px; line-height: 1.4; opacity: 0.72; }
  .mini-block {
    border-radius: 9px;
    padding: 9px;
    background: rgba(148, 163, 184, 0.14);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .mini-row { display: flex; align-items: center; justify-content: space-between; font-size: 10px; font-weight: 600; }
  .mini-bar { height: 5px; border-radius: 999px; background: rgba(148, 163, 184, 0.28); overflow: hidden; }
  .mini-bar > span { display: block; height: 100%; border-radius: 999px; background: #01875f; }
  .mini-btn {
    margin-top: auto;
    height: 30px;
    border-radius: 8px;
    background: #01875f;
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .mini-qr-box {
    width: 82px;
    height: 82px;
    margin: 8px auto;
    border-radius: 12px;
    background: #ffffff;
    border: 2px solid #01875f;
    display: grid;
    place-items: center;
    color: #0f172a;
  }
  .mini-call-avatar {
    width: 60px;
    height: 60px;
    border-radius: 999px;
    margin: 18px auto 6px;
    background: linear-gradient(135deg, #01875f, #0ea5e9);
    display: grid;
    place-items: center;
    color: #ffffff;
    font-size: 18px;
    font-weight: 800;
  }
  .mini-call-actions { margin-top: auto; display: flex; justify-content: center; gap: 10px; }
  .mini-call-dot {
    width: 30px;
    height: 30px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    display: grid;
    place-items: center;
    font-size: 11px;
  }
  .mini-call-dot.end { background: #dc2626; }
  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }
  .section-head .section-title { margin-bottom: 0; }
  .section-count {
    font-size: 12px;
    font-weight: 600;
    color: #666c74;
  }
  .suggest-wrap {
    padding-top: 18px;
    border-top: 1px solid #e6e8eb;
    text-align: left;
  }
  .suggest-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px 2px;
  }
  .suggest-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 8px 4px;
    border-radius: 12px;
    color: inherit;
    text-decoration: none;
    content-visibility: auto;
    contain-intrinsic-size: 72px 86px;
    transition: background-color 130ms ease;
  }
  .suggest-item:hover { background: #f5f6f8; }
  .suggest-icon {
    position: relative;
    width: 54px;
    height: 54px;
    border-radius: 14px;
    overflow: hidden;
    background: #f5f6f8;
    border: 1px solid rgba(0, 0, 0, 0.07);
    margin: 0 auto 6px;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
  }
  .suggest-icon img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .suggest-icon.icon-site-shot img { object-position: top center; }
  .suggest-icon.icon-dca-real { background: #0f172a; }
  .suggest-icon.icon-dca-real img { transform: scale(1.36); }
  .suggest-icon.icon-pikashow-real { background: #3d3e42; }
  .suggest-icon.icon-pikashow-real img { transform: scale(1.26); }
  .suggest-icon.icon-blinkqr-real { background: #0a0a12; }
  .suggest-icon.icon-blinkqr-real img { transform: scale(1.04); }
  .suggest-icon.icon-sheryians-real { background: #000000; }
  .suggest-fallback {
    display: none;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    color: #ffffff;
    font-weight: 800;
    font-size: 15px;
  }
  .suggest-icon.failed img { display: none; }
  .suggest-icon.failed .suggest-fallback { display: flex; }
  .suggest-name {
    font-size: 11.5px;
    font-weight: 600;
    color: #16181a;
    width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(9, 11, 16, 0.88);
    backdrop-filter: blur(6px);
  }
  .lightbox.open { display: flex; }
  .lightbox img { max-width: 100%; max-height: 88vh; border-radius: 14px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5); display: block; }
  .lightbox-close {
    position: fixed;
    top: 16px;
    right: 16px;
    width: 38px;
    height: 38px;
    border-radius: 999px;
    border: none;
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 22px;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .lightbox-nav {
    position: fixed;
    top: 50%;
    transform: translateY(-50%);
    width: 40px;
    height: 40px;
    border-radius: 999px;
    border: none;
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    z-index: 2;
  }
  .lightbox-prev { left: 12px; }
  .lightbox-next { right: 12px; }
  .lightbox-count {
    position: fixed;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 12px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.9);
    background: rgba(0, 0, 0, 0.45);
    padding: 4px 10px;
    border-radius: 999px;
  }
  .app-shell {
    position: fixed;
    inset: 0;
    background: ${escapeHtml(item.bgColor)};
    display: none;
    flex-direction: column;
  }
  .app-shell.active { display: flex; }
  .app-shell iframe { flex: 1; width: 100%; border: 0; background: #ffffff; }
  @media (min-width: 640px) {
    .detail-inner { padding: 24px 24px 56px; }
    .icon { width: 72px; height: 72px; }
    .title { font-size: 24px; }
    .shot-card { flex: 0 0 192px; }
    .suggest-grid {
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 10px 8px;
    }
    .suggest-icon { width: 60px; height: 60px; }
  }
  @media (display-mode: standalone) {
    .installer-view { display: none !important; }
    .lightbox { display: none !important; }
    .app-shell { display: flex !important; }
  }
</style>
</head>
<body>
<main class="installer-view" id="installerView">
  <div class="detail-inner">
    <a href="/" class="topbar-link">← TurboHub</a>
    <div class="detail-head">
      <img src="${safeIcon}" alt="${safeName}" class="icon" referrerpolicy="no-referrer">
      <div class="detail-meta">
        <h1 class="title">${safeName}</h1>
        <p class="subtitle">${safeSub}</p>
      </div>
    </div>
    <div class="btn-row">
      ${item.frameBlocked
        ? `<a href="${safeSiteUrl}" class="btn btn-primary" target="_blank" rel="noopener noreferrer">Open ${safeShort}</a>`
        : `<button type="button" class="btn btn-primary" id="installBtn">Install ${safeShort}</button><button type="button" class="btn" id="openAppBtn" style="display:none;">Open ${safeShort}</button>`
      }
    </div>
    <div class="status-box" id="statusBox" role="status" aria-live="polite"></div>

    <div class="section-head">
      <h2 class="section-title">Screenshots</h2>
      <span class="section-count" id="shotsCount">${initialShotCount}</span>
    </div>
    <div class="shots-strip" id="shotsStrip">${shotsHtml}</div>

    <div class="suggest-wrap">
      <div class="section-head">
        <h2 class="section-title">More apps</h2>
        <span class="section-count">${suggestionList.length}</span>
      </div>
      <div class="suggest-grid">${suggestionsHtml}</div>
    </div>
  </div>
</main>

<div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot preview">
  <button type="button" class="lightbox-close" id="lightboxClose" aria-label="Close">×</button>
  <button type="button" class="lightbox-nav lightbox-prev" id="lightboxPrev" aria-label="Previous">‹</button>
  <img id="lightboxImg" src="" alt="Screenshot preview">
  <button type="button" class="lightbox-nav lightbox-next" id="lightboxNext" aria-label="Next">›</button>
  <div class="lightbox-count" id="lightboxCount"></div>
</div>

<div class="app-shell" id="appShell"></div>

<script>
  const APP_URL = ${JSON.stringify(item.url)};
  const APP_NAME = ${JSON.stringify(item.name)};
  const APP_SHORT = ${JSON.stringify(item.shortName)};

  let deferredPrompt = null;
  let autoPrompted = false;
  const installBtn = document.getElementById('installBtn');
  const openAppBtn = document.getElementById('openAppBtn');
  const statusBox = document.getElementById('statusBox');
  const installerView = document.getElementById('installerView');
  const appShell = document.getElementById('appShell');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  const lightboxCount = document.getElementById('lightboxCount');

  const zoomCards = Array.from(document.querySelectorAll('.shot-card[data-zoom]'));
  let zoomIndex = 0;

  function showLightbox(idx) {
    if (!zoomCards.length) return;
    zoomIndex = (idx + zoomCards.length) % zoomCards.length;
    const card = zoomCards[zoomIndex];
    lightboxImg.src = card.getAttribute('data-zoom');
    lightboxImg.alt = card.getAttribute('data-alt') || 'Screenshot preview';
    lightboxCount.textContent = (zoomIndex + 1) + ' / ' + zoomCards.length;
    lightboxPrev.style.display = zoomCards.length > 1 ? 'grid' : 'none';
    lightboxNext.style.display = zoomCards.length > 1 ? 'grid' : 'none';
    lightbox.classList.add('open');
    if (zoomCards.length > 1) {
      const nextSrc = zoomCards[(zoomIndex + 1) % zoomCards.length].getAttribute('data-zoom');
      const prevSrc = zoomCards[(zoomIndex - 1 + zoomCards.length) % zoomCards.length].getAttribute('data-zoom');
      if (nextSrc) { const p = new Image(); p.src = nextSrc; }
      if (prevSrc) { const p = new Image(); p.src = prevSrc; }
    }
  }

  zoomCards.forEach((card, i) => {
    card.addEventListener('click', () => showLightbox(i));
  });

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightboxImg.src = '';
  }

  lightboxPrev.addEventListener('click', (e) => { e.stopPropagation(); showLightbox(zoomIndex - 1); });
  lightboxNext.addEventListener('click', (e) => { e.stopPropagation(); showLightbox(zoomIndex + 1); });
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showLightbox(zoomIndex - 1);
    if (e.key === 'ArrowRight') showLightbox(zoomIndex + 1);
  });

  function mountAppIframe() {
    if (appShell.querySelector('iframe')) return;
    const frame = document.createElement('iframe');
    frame.src = APP_URL;
    frame.title = APP_NAME;
    frame.setAttribute('allow', 'camera; microphone; clipboard-read; clipboard-write; fullscreen; display-capture; geolocation');
    appShell.appendChild(frame);
  }

  function showStatus(msg, ok = false) {
    statusBox.textContent = msg;
    statusBox.className = 'status-box show' + (ok ? ' ok' : '');
  }

  // Only load the external site when launched as an installed standalone app
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) {
    mountAppIframe();
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/pwa/sw.js', { scope: '/pwa/' }).catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    if (!installBtn) return;
    e.preventDefault();
    deferredPrompt = e;
    installBtn.disabled = false;
    installBtn.textContent = 'Install ' + APP_SHORT;

    // Trigger native install popup immediately when browser allows active gesture (skips the extra click)
    const canAutoPrompt =
      !autoPrompted &&
      !isStandalone &&
      navigator.userActivation &&
      navigator.userActivation.isActive;

    if (canAutoPrompt) {
      autoPrompted = true;
      deferredPrompt.prompt().then(() => deferredPrompt.userChoice).then((result) => {
        if (result.outcome === 'accepted') {
          if (installBtn) {
            installBtn.textContent = 'Installed';
            installBtn.disabled = true;
          }
          if (openAppBtn) openAppBtn.style.display = 'inline-flex';
          showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
        }
        deferredPrompt = null;
      }).catch(() => {});
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) {
      installBtn.textContent = 'Installed';
      installBtn.disabled = true;
    }
    if (openAppBtn) openAppBtn.style.display = 'inline-flex';
    showStatus(APP_SHORT + ' is now installed on your home screen / apps menu.', true);
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === 'accepted') {
          installBtn.textContent = 'Installed';
          installBtn.disabled = true;
          if (openAppBtn) openAppBtn.style.display = 'inline-flex';
          showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
        } else {
          showStatus('Install cancelled. Tap Install again whenever you are ready.');
        }
        deferredPrompt = null;
      } else {
        showStatus('In your browser menu (⋮ or Share), tap "Install app" or "Add to Home screen" to install ' + APP_SHORT + ' directly on this device.');
      }
    });
  }

  if (openAppBtn) {
    openAppBtn.addEventListener('click', () => {
      mountAppIframe();
      installerView.style.display = 'none';
      appShell.classList.add('active');
    });
  }
</script>
</body>
</html>`;

  const rawBuf = Buffer.from(pageHtml, 'utf8');
  const gzBuf = zlib.gzipSync(rawBuf, { level: 6 });
  pwaHtmlCache.set(item.id, { raw: rawBuf, gz: gzBuf });
  return sendCompressed(req, res, 'text/html; charset=utf-8', rawBuf, gzBuf, 'public, max-age=300');
});

// Downloadable self-contained PWA package (.zip) generated right from TurboHub
app.get('/api/pwa/:id/download', async (req, res) => {
  const item = PWA_APPS[req.params.id];
  if (!item) {
    return res.status(404).send('App not found');
  }

  try {
    const iconBytes = await fs.readFile(path.join(IMAGES_DIR, item.iconFile));
    const iconName = `icon.${item.iconExt}`;
    const zip = new JSZip();

    zip.file(iconName, iconBytes);
    zip.file(
      'manifest.webmanifest',
      JSON.stringify(
        {
          name: item.name,
          short_name: item.shortName,
          description: item.description,
          start_url: './index.html',
          display: 'standalone',
          background_color: item.bgColor,
          theme_color: item.themeColor,
          icons: [
            {
              src: `./${iconName}`,
              sizes: item.iconSize,
              type: item.iconMime,
              purpose: 'any maskable',
            },
          ],
        },
        null,
        2
      )
    );
    zip.file(
      'sw.js',
      `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`
    );
    zip.file(
      'index.html',
      `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="${escapeHtml(item.themeColor)}">
<title>${escapeHtml(item.name)}</title>
<link rel="icon" type="${escapeHtml(item.iconMime)}" href="./${iconName}">
<link rel="apple-touch-icon" href="./${iconName}">
<link rel="manifest" href="./manifest.webmanifest">
<style>
  html, body, iframe { margin: 0; padding: 0; width: 100%; height: 100%; border: 0; background: ${escapeHtml(item.bgColor)}; }
</style>
</head>
<body>
<iframe src="${escapeHtml(item.url)}" title="${escapeHtml(item.name)}" allow="camera; microphone; clipboard-read; clipboard-write; fullscreen; display-capture"></iframe>
<script>
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
</script>
</body>
</html>
`
    );
    zip.file(
      'README.txt',
      `${item.name} — TurboHub PWA Package
====================================

Source App: ${item.url}

Option 1 (Quick Open):
Open index.html directly in your browser to launch ${item.name}.

Option 2 (Install as Standalone PWA):
Serve this folder over localhost or HTTPS (for example: npx serve .),
then click "Install app" in Chrome or Edge.

Packaged by TurboHub.
`
    );

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${item.fileSlug}.zip"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build PWA package:', err);
    res.status(500).send('Unable to generate PWA package');
  }
});

// Stream the allowlisted demo MP4 with video/mp4 content type and HTTP Range support
app.get('/api/video/demo', async (req, res) => {
  try {
    const upstreamHeaders = {};
    if (req.headers.range) {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetch(ALLOWED_VIDEO_URL, {
      headers: upstreamHeaders,
      redirect: 'follow',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Video unavailable');
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    if (req.method === 'HEAD' || !upstream.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    req.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err) {
    console.error('Failed to stream demo video:', err);
    if (!res.headersSent) {
      res.status(502).send('Unable to load video stream');
    }
  }
});

// ============================================================================
// Interactive Site Screenshot Capture Studio (Headless Chromium + SSRF Guard)
// ============================================================================

const STUDIO_VIEWPORT = { width: 360, height: 740 };
const STUDIO_MAX_SESSIONS = 2;
const STUDIO_MAX_SHOTS = 24;
const STUDIO_IDLE_MS = 5 * 60 * 1000;
const STUDIO_SESSION_ID_RE = /^[a-f0-9]{48}$/;
const STUDIO_SHOT_ID_RE = /^[a-f0-9]{16}$/;
const STUDIO_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const STUDIO_BLOCKED_TRACKER_RE =
  /(^|\.)(hotjar\.com|clarity\.ms|fullstory\.com|logrocket\.com|doubleclick\.net|googlesyndication\.com|google-analytics\.com|googletagmanager\.com|connect\.facebook\.net|snap\.licdn\.com|analytics\.tiktok\.com)$/i;

const studioSessions = new Map();
const safeHostCache = new Map();
let studioBrowserPromise = null;

function clampStudioViewport(raw) {
  const w = Math.round(Number(raw?.width) || STUDIO_VIEWPORT.width);
  const h = Math.round(Number(raw?.height) || STUDIO_VIEWPORT.height);
  return {
    width: Math.max(320, Math.min(520, w)),
    height: Math.max(420, Math.min(920, h)),
  };
}

function withTimeout(promise, ms, label = 'timeout') {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]);
}

function isPrivateOrReservedIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(rawIp) {
  const ip = String(rawIp || '').trim().toLowerCase();
  const ver = net.isIP(ip);
  if (ver === 4) return isPrivateOrReservedIpv4(ip);
  if (ver === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith('ff')) return true;
    return false;
  }
  return true;
}

async function isPublicHostname(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return false;
  }

  const cached = safeHostCache.get(host);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.safe;
  }

  const unbracketed = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (net.isIP(unbracketed)) {
    const safe = !isPrivateOrReservedIp(unbracketed);
    safeHostCache.set(host, { safe, expiresAt: Date.now() + 60_000 });
    return safe;
  }

  try {
    const addrs = await dns.lookup(host, { all: true, verbatim: true });
    if (!addrs.length) return false;
    const safe = addrs.every((entry) => !isPrivateOrReservedIp(entry.address));
    safeHostCache.set(host, { safe, expiresAt: Date.now() + 60_000 });
    return safe;
  } catch {
    return false;
  }
}

async function normalizeAndValidateHttpUrl(input) {
  let raw = String(input || '').trim();
  if (!raw || raw.length > 2048) {
    return { ok: false, error: 'Please enter a valid website URL.' };
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
    raw = 'https://' + raw;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }
  const safe = await isPublicHostname(parsed.hostname);
  if (!safe) {
    return { ok: false, error: 'Private or local network URLs are not allowed.' };
  }
  return { ok: true, url: parsed.toString(), parsed };
}

function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const fwdHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
    const reqHost = String(req.headers.host || '').trim().toLowerCase();
    return (fwdHost && originHost === fwdHost) || (reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

function requireSameOrigin(req, res, next) {
  if (!isSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  return next();
}

function findChromiumExecutable() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  ].filter(Boolean);

  for (const c of candidates) {
    if (fsSync.existsSync(c)) return c;
  }

  try {
    const root = '/ms-playwright';
    for (const entry of fsSync.readdirSync(root)) {
      const p1 = path.join(root, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fsSync.existsSync(p1)) return p1;
      const p2 = path.join(root, entry, 'chrome-linux', 'chrome');
      if (fsSync.existsSync(p2)) return p2;
    }
  } catch {
    // ignore
  }
  return undefined;
}

async function getStudioBrowser() {
  if (studioBrowserPromise) {
    try {
      const existing = await studioBrowserPromise;
      if (existing && existing.isConnected()) return existing;
    } catch {
      studioBrowserPromise = null;
    }
  }
  const execPath = findChromiumExecutable();
  studioBrowserPromise = chromium.launch({
    ...(execPath ? { executablePath: execPath } : {}),
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-software-rasterizer',
      '--disable-background-networking',
      '--disable-default-apps',
      '--disable-extensions',
      '--mute-audio',
    ],
  });
  return studioBrowserPromise;
}

async function closeStudioSession(sessionId) {
  const s = studioSessions.get(sessionId);
  if (!s) return;
  studioSessions.delete(sessionId);
  clearTimeout(s.metaTimer);
  clearInterval(s.pingTimer);
  for (const res of s.sseClients) {
    try { res.end(); } catch {}
  }
  s.sseClients.clear();
  try {
    if (s.cdp) {
      await s.cdp.send('Page.stopScreencast').catch(() => {});
    }
  } catch {}
  try {
    await s.context.close();
  } catch {
    // already closed
  }
}

function broadcastSse(session, event, data) {
  if (!session.sseClients.size) return;
  const payload = `event: ${event}\ndata: ${data}\n\n`;
  for (const res of session.sseClients) {
    try {
      // Drop stale frames on slow connections so user always sees the live edge
      if (event === 'frame' && res.writableLength > 262144) continue;
      res.write(payload);
    } catch {
      session.sseClients.delete(res);
    }
  }
}

async function readPageMeta(page) {
  try {
    return await page.evaluate(() => {
      const active = document.activeElement;
      let activeInput = null;
      if (active) {
        const tag = (active.tagName || '').toLowerCase();
        const isEditable =
          tag === 'textarea' ||
          (tag === 'input' &&
            !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'image', 'hidden', 'range', 'color'].includes(
              String(active.type || 'text').toLowerCase()
            )) ||
          active.isContentEditable;
        if (isEditable) {
          activeInput = {
            tag,
            type: tag === 'input' ? String(active.type || 'text').toLowerCase() : 'text',
            placeholder: String(active.getAttribute('placeholder') || active.getAttribute('aria-label') || '').slice(0, 80),
          };
        }
      }
      const themeEl = document.querySelector('meta[name="theme-color"]');
      return {
        url: location.href,
        title: document.title || '',
        themeColor: themeEl && themeEl.content ? themeEl.content : '',
        activeInput,
      };
    });
  } catch {
    return { url: page.url(), title: '', themeColor: '', activeInput: null };
  }
}

function scheduleMetaPush(session, delayMs = 120) {
  clearTimeout(session.metaTimer);
  session.metaTimer = setTimeout(async () => {
    if (!studioSessions.has(session.id)) return;
    const meta = await readPageMeta(session.page);
    session.lastMeta = meta;
    broadcastSse(session, 'meta', JSON.stringify(meta));
  }, delayMs);
}

function runInSessionQueue(session, fn) {
  const next = session.queue.then(fn, fn);
  session.queue = next.catch(() => {});
  return next;
}

function serializeShotList(session) {
  return session.shots.map((shot, idx) => ({
    id: shot.id,
    seq: idx + 1,
    url: `/api/studio/session/${session.id}/shot/${shot.id}`,
    bytes: shot.buffer.length,
    pageUrl: shot.pageUrl,
    capturedAt: shot.capturedAt,
  }));
}

async function getPageStateAndFrame(page) {
  let info = {
    url: page.url(),
    title: '',
    favicon: '',
    themeColor: '',
    activeInput: null,
    scrollY: 0,
  };
  try {
    info = await page.evaluate(() => {
      const active = document.activeElement;
      let activeInput = null;
      if (active) {
        const tag = (active.tagName || '').toLowerCase();
        const isEditable =
          tag === 'textarea' ||
          (tag === 'input' &&
            !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'image', 'hidden', 'range', 'color'].includes(
              String(active.type || 'text').toLowerCase()
            )) ||
          active.isContentEditable;
        if (isEditable) {
          activeInput = {
            tag,
            type: tag === 'input' ? String(active.type || 'text').toLowerCase() : 'text',
            placeholder: String(active.getAttribute('placeholder') || active.getAttribute('aria-label') || '').slice(0, 80),
            value: typeof active.value === 'string' ? active.value.slice(0, 200) : '',
          };
        }
      }
      const iconEl =
        document.querySelector('link[rel="apple-touch-icon"]') ||
        document.querySelector('link[rel="icon"]') ||
        document.querySelector('link[rel="shortcut icon"]');
      const themeEl = document.querySelector('meta[name="theme-color"]');
      return {
        url: location.href,
        title: document.title || '',
        favicon: iconEl && iconEl.href ? iconEl.href : '',
        themeColor: themeEl && themeEl.content ? themeEl.content : '',
        activeInput,
        scrollY: Math.round(window.scrollY || 0),
      };
    });
  } catch {
    // page may be navigating
  }

  let frameDataUrl = '';
  try {
    const buf = await page.screenshot({
      type: 'jpeg',
      quality: 72,
      scale: 'css',
      timeout: 8000,
    });
    frameDataUrl = 'data:image/jpeg;base64,' + buf.toString('base64');
  } catch {
    // transient frame error
  }

  return {
    ...info,
    frame: frameDataUrl,
  };
}

function getValidSession(req, res) {
  const id = String(req.params.id || '');
  if (!STUDIO_SESSION_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid session id.' });
    return null;
  }
  const session = studioSessions.get(id);
  if (!session) {
    res.status(404).json({ error: 'Capture session expired. Open Add again.' });
    return null;
  }
  session.lastUsedAt = Date.now();
  return session;
}

function sanitizeSlug(input) {
  const clean = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean || 'app';
}

function pickUniqueSiteId(name, urlStr) {
  let base = sanitizeSlug(name);
  if (base === 'app' && urlStr) {
    try {
      const host = new URL(urlStr).hostname.replace(/^www\./, '').split('.')[0];
      base = sanitizeSlug(host);
    } catch {
      // keep default
    }
  }
  const used = new Set(EXTRA_SITES.map((s) => s.id));
  Object.keys(PWA_APPS).forEach((k) => used.add(k));
  BASE_SUGGESTION_APPS.forEach((a) => used.add(a.id));

  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`)) counter++;
  return `${base}-${counter}`;
}

function pickAccentColor(id, themeColor) {
  if (/^#[0-9a-fA-F]{6}$/.test(String(themeColor || '').trim())) {
    return String(themeColor).trim();
  }
  const palette = ['#01875f', '#1d4ed8', '#0f766e', '#334155', '#b45309', '#be123c', '#0369a1'];
  return palette[hashString(id) % palette.length];
}

// Cleanup idle capture sessions every 60s
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of studioSessions.entries()) {
    if (now - session.lastUsedAt > STUDIO_IDLE_MS) {
      closeStudioSession(id).catch(() => {});
    }
  }
}, 60_000).unref();

// Create a new interactive mobile capture session
app.post('/api/studio/session', requireSameOrigin, async (req, res) => {
  try {
    if (studioSessions.size >= STUDIO_MAX_SESSIONS) {
      // Evict oldest idle session
      let oldestId = null;
      let oldestTs = Infinity;
      for (const [id, s] of studioSessions.entries()) {
        if (s.lastUsedAt < oldestTs) {
          oldestTs = s.lastUsedAt;
          oldestId = id;
        }
      }
      if (oldestId) await closeStudioSession(oldestId);
    }

    const viewport = clampStudioViewport(req.body);
    const browser = await getStudioBrowser();
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
      userAgent: STUDIO_USER_AGENT,
      ignoreHTTPSErrors: false,
      javaScriptEnabled: true,
    });
    // Kill heavy CSS animations, smooth-scroll lag, and autoplay video decoding on software CPU
    await context.addInitScript(() => {
      const injectFastCss = () => {
        if (document.getElementById('__th_fast_css')) return;
        const s = document.createElement('style');
        s.id = '__th_fast_css';
        s.textContent =
          'html,body,*{scroll-behavior:auto!important;}' +
          '*,*::before,*::after{animation-duration:0.001ms!important;animation-iteration-count:1!important;transition-duration:0.001ms!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}';
        (document.head || document.documentElement).appendChild(s);
      };
      if (document.head || document.documentElement) injectFastCss();
      else document.addEventListener('DOMContentLoaded', injectFastCss, { once: true });

      try {
        HTMLMediaElement.prototype.play = function () {
          try { this.pause(); } catch {}
          return Promise.resolve();
        };
      } catch {}
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);

    // Block private/local/metadata addresses, non-HTTP(S), autoplay videos, and heavy trackers
    await page.route('**/*', async (route) => {
      const reqObj = route.request();
      const reqUrl = reqObj.url();
      if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:') || reqUrl.startsWith('about:')) {
        return route.continue();
      }
      try {
        const u = new URL(reqUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          return route.abort('blockedbyclient');
        }
        const resType = reqObj.resourceType();
        if (resType === 'media') {
          return route.abort('blockedbyclient');
        }
        if (STUDIO_BLOCKED_TRACKER_RE.test(u.hostname)) {
          return route.abort('blockedbyclient');
        }
        const safe = await isPublicHostname(u.hostname);
        if (!safe) {
          return route.abort('blockedbyclient');
        }
        return route.continue();
      } catch {
        return route.abort('blockedbyclient');
      }
    });

    // Keep popups / target=_blank links inside the same interactive viewport
    page.on('popup', async (popup) => {
      try {
        const target = popup.url();
        await popup.close();
        if (target && /^https?:\/\//i.test(target)) {
          const check = await normalizeAndValidateHttpUrl(target);
          if (check.ok) {
            await page.goto(check.url, { waitUntil: 'commit', timeout: 15000 }).catch(() => {});
          }
        }
      } catch {
        // ignore popup close error
      }
    });

    const cdp = await context.newCDPSession(page);
    const id = crypto.randomBytes(24).toString('hex');
    const session = {
      id,
      context,
      page,
      cdp,
      viewport,
      shots: [],
      sseClients: new Set(),
      latestFrame: '',
      lastBroadcastAt: 0,
      burstUntil: 0,
      scrolling: false,
      lastMeta: { url: 'about:blank', title: '', themeColor: '', activeInput: null },
      metaTimer: null,
      pingTimer: null,
      lastUsedAt: Date.now(),
      queue: Promise.resolve(),
    };

    // Always ack immediately so compositor never stalls; throttle SSE broadcast so heavy sites don't flood mobile
    cdp.on('Page.screencastFrame', (ev) => {
      session.latestFrame = ev.data;
      cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
      if (session.scrolling) return;
      const now = Date.now();
      const minGap = now < session.burstUntil ? 120 : 280;
      if (now - session.lastBroadcastAt < minGap) return;
      session.lastBroadcastAt = now;
      broadcastSse(session, 'frame', ev.data);
    });

    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 72,
      maxWidth: viewport.width * 2,
      maxHeight: viewport.height * 2,
      everyNthFrame: 4,
    });

    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        session.burstUntil = Date.now() + 2800;
        scheduleMetaPush(session, 80);
      }
    });
    page.on('domcontentloaded', () => {
      session.burstUntil = Date.now() + 2200;
      scheduleMetaPush(session, 60);
    });
    page.on('load', () => {
      session.burstUntil = Date.now() + 1000;
      scheduleMetaPush(session, 100);
    });

    session.pingTimer = setInterval(() => {
      for (const client of session.sseClients) {
        try { client.write(': ping\n\n'); } catch { session.sseClients.delete(client); }
      }
    }, 15_000);
    session.pingTimer.unref();

    studioSessions.set(id, session);
    return res.json({ sessionId: id, viewport });
  } catch (err) {
    console.error('Failed to create studio session:', err);
    return res.status(500).json({ error: 'Unable to start browser preview right now.' });
  }
});

// Resize Chromium viewport dynamically to fill the user's phone/tablet screen cleanly
app.post('/api/studio/session/:id/resize', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;
  const vp = clampStudioViewport(req.body);
  if (vp.width === session.viewport.width && vp.height === session.viewport.height) {
    return res.json({ ok: true, viewport: session.viewport });
  }
  try {
    session.viewport = vp;
    await withTimeout(session.page.setViewportSize(vp), 2500, 'resize-timeout');
    session.burstUntil = Date.now() + 900;
    return res.json({ ok: true, viewport: vp });
  } catch {
    return res.json({ ok: false, viewport: session.viewport });
  }
});

// Live SSE stream pushing real-time CDP frames and page metadata with zero polling
app.get('/api/studio/session/:id/stream', (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  session.sseClients.add(res);
  res.write(': connected\n\n');
  if (session.latestFrame) {
    res.write(`event: frame\ndata: ${session.latestFrame}\n\n`);
  }
  if (session.lastMeta && session.lastMeta.url && session.lastMeta.url !== 'about:blank') {
    res.write(`event: meta\ndata: ${JSON.stringify(session.lastMeta)}\n\n`);
  }

  req.on('close', () => {
    session.sseClients.delete(res);
  });
});

// Load a URL inside the interactive viewport (streams frames immediately as page paints)
app.post('/api/studio/session/:id/navigate', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const check = await normalizeAndValidateHttpUrl(req.body?.url);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }

  try {
    session.burstUntil = Date.now() + 4000;
    // Navigate asynchronously so SSE streams frames immediately as it paints
    session.page
      .goto(check.url, { waitUntil: 'commit', timeout: 22000 })
      .then(() => {
        session.burstUntil = Date.now() + 3000;
        scheduleMetaPush(session, 150);
        setTimeout(() => scheduleMetaPush(session, 100), 800);
      })
      .catch(() => {});

    // Reply quickly with confirmed URL; live frames stream via SSE
    const fastMeta = { url: check.url, title: '', themeColor: '', activeInput: null };
    session.lastMeta = fastMeta;
    return res.json({ ok: true, ...fastMeta });
  } catch (err) {
    console.error('Studio navigate failed:', err);
    return res.status(502).json({ error: 'Could not open that URL.' });
  }
});

// Read latest cached frame (fallback when SSE isn't connected yet)
app.get('/api/studio/session/:id/frame', async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;
  try {
    if (session.latestFrame) {
      const meta = await withTimeout(readPageMeta(session.page), 1200, 'meta-timeout').catch(() => session.lastMeta);
      return res.json({
        ...meta,
        frame: 'data:image/jpeg;base64,' + session.latestFrame,
      });
    }
    const result = await withTimeout(getPageStateAndFrame(session.page), 4500, 'frame-timeout');
    return res.json(result);
  } catch {
    return res.status(500).json({ error: 'Frame unavailable.' });
  }
});

async function captureLiveHdFrame(session, quality = 74, optimizeForSpeed = true, timeoutMs = 2800, knownScrollPos = null) {
  const vp = session.viewport || STUDIO_VIEWPORT;
  const scrollPos =
    knownScrollPos ||
    (await withTimeout(
      session.page.evaluate(() => ({
        x: Math.max(0, Math.round(window.scrollX || 0)),
        y: Math.max(0, Math.round(window.scrollY || 0)),
      })),
      900,
      'hd-scrollpos-timeout'
    ).catch(() => ({ x: 0, y: 0 })));

  try {
    return await withTimeout(
      session.cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality,
        optimizeForSpeed,
        clip: { x: scrollPos.x, y: scrollPos.y, width: vp.width, height: vp.height, scale: 2 },
      }),
      timeoutMs,
      'hd-shot-timeout'
    );
  } catch {
    return await withTimeout(
      session.cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality,
        optimizeForSpeed,
      }),
      timeoutMs,
      'hd-fallback-timeout'
    );
  }
}

// Sharp 2x Retina binary JPEG endpoint with cached fallback so slow sites never blank out
app.get('/api/studio/session/:id/frame.jpg', async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;
  const wantCached = req.query.cached === '1';
  if (wantCached && session.latestFrame) {
    const buf = Buffer.from(session.latestFrame, 'base64');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(buf.length));
    return res.send(buf);
  }
  try {
    const shot = await captureLiveHdFrame(session, 74, true, 2800);
    session.latestFrame = shot.data;
    const buf = Buffer.from(shot.data, 'base64');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(buf.length));
    return res.send(buf);
  } catch {
    if (session.latestFrame) {
      const buf = Buffer.from(session.latestFrame, 'base64');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(buf.length));
      return res.send(buf);
    }
    return res.status(504).end();
  }
});

// Ultra-fast direct CDP tap/click with timeout guard
app.post('/api/studio/session/:id/tap', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const rawX = Number(req.body?.x);
  const rawY = Number(req.body?.y);
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) {
    return res.status(400).json({ error: 'Invalid tap coordinates.' });
  }
  const vp = session.viewport || STUDIO_VIEWPORT;
  const x = Math.max(0, Math.min(vp.width - 1, Math.round(rawX)));
  const y = Math.max(0, Math.min(vp.height - 1, Math.round(rawY)));

  try {
    session.burstUntil = Date.now() + 1800;
    await withTimeout(
      (async () => {
        await session.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
        await session.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await session.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      })(),
      2500,
      'tap-timeout'
    );
    scheduleMetaPush(session, 140);
    return res.json({ ok: true });
  } catch {
    return res.status(504).json({ error: 'Tap timed out.' });
  }
});

// Instant DOM scroll (with mouseWheel fallback for scroll-jacked sites) + bounded screenshot
app.post('/api/studio/session/:id/scroll', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const vp = session.viewport || STUDIO_VIEWPORT;
  const deltaX = Math.max(-2400, Math.min(2400, Math.round(Number(req.body?.deltaX) || 0)));
  const deltaY = Math.max(-3600, Math.min(3600, Math.round(Number(req.body?.deltaY) || 0)));
  const x = Math.max(0, Math.min(vp.width - 1, Math.round(Number(req.body?.x) || vp.width / 2)));
  const y = Math.max(0, Math.min(vp.height - 1, Math.round(Number(req.body?.y) || vp.height / 2)));

  session.scrolling = true;
  let scrollY = 0;
  try {
    const moved = await withTimeout(
      session.page.evaluate(
        ({ dx, dy, px, py }) => {
          const canScrollY = (el) => el && el.scrollHeight > el.clientHeight + 2 && /(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY);
          const canScrollX = (el) => el && el.scrollWidth > el.clientWidth + 2 && /(auto|scroll|overlay)/.test(getComputedStyle(el).overflowX);
          let el = document.elementFromPoint(px, py);
          let scrolled = false;
          while (el && el !== document.body && el !== document.documentElement) {
            const sy = dy !== 0 && canScrollY(el);
            const sx = dx !== 0 && canScrollX(el);
            if (sy || sx) {
              const beforeY = el.scrollTop;
              const beforeX = el.scrollLeft;
              el.scrollBy({ left: sx ? dx : 0, top: sy ? dy : 0, behavior: 'instant' });
              if (el.scrollTop !== beforeY || el.scrollLeft !== beforeX) {
                scrolled = true;
                break;
              }
            }
            el = el.parentElement;
          }
          if (!scrolled) {
            const bY = window.scrollY || 0;
            const bX = window.scrollX || 0;
            window.scrollBy({ left: dx, top: dy, behavior: 'instant' });
            scrolled = (window.scrollY || 0) !== bY || (window.scrollX || 0) !== bX;
          }
          // Wait one compositor frame so fixed/sticky top navbars stay pinned solidly before snapshot
          return new Promise((resolve) => {
            requestAnimationFrame(() => {
              resolve({
                sy: Math.max(0, Math.round(window.scrollY || 0)),
                sx: Math.max(0, Math.round(window.scrollX || 0)),
                scrolled,
              });
            });
          });
        },
        { dx: deltaX, dy: deltaY, px: x, py: y }
      ),
      2000,
      'scroll-eval-timeout'
    ).catch(() => ({ sy: 0, sx: 0, scrolled: false }));

    scrollY = moved.sy;
    let knownPos = { x: moved.sx, y: moved.sy };
    if (!moved.scrolled && (Math.abs(deltaY) > 4 || Math.abs(deltaX) > 4)) {
      await withTimeout(
        session.cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseWheel',
          x,
          y,
          deltaX,
          deltaY,
        }),
        1200,
        'wheel-timeout'
      ).catch(() => {});
      knownPos = null;
    }

    const shot = await captureLiveHdFrame(session, 74, true, 2800, knownPos);
    session.latestFrame = shot.data;
    session.lastBroadcastAt = Date.now();
    const buf = Buffer.from(shot.data, 'base64');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Scroll-Y', String(scrollY));
    res.setHeader('Content-Length', String(buf.length));
    return res.send(buf);
  } catch {
    if (session.latestFrame) {
      const buf = Buffer.from(session.latestFrame, 'base64');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Scroll-Y', String(scrollY));
      res.setHeader('X-Scroll-Fallback', '1');
      res.setHeader('Content-Length', String(buf.length));
      return res.send(buf);
    }
    return res.status(504).end();
  } finally {
    session.scrolling = false;
  }
});

// Instant CDP text input into focused field
app.post('/api/studio/session/:id/type', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const text = String(req.body?.text ?? '').slice(0, 500);
  const submit = Boolean(req.body?.submit);
  const replace = Boolean(req.body?.replace);

  try {
    if (replace) {
      await session.page.keyboard.press('Control+A').catch(() => {});
      await session.page.keyboard.press('Backspace').catch(() => {});
    }
    if (text) {
      await session.cdp.send('Input.insertText', { text });
    }
    if (submit) {
      await session.page.keyboard.press('Enter').catch(() => {});
    }
    scheduleMetaPush(session, 180);
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Typing failed.' });
  }
});

// Non-blocking history / reload / key actions
app.post('/api/studio/session/:id/action', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const action = String(req.body?.action || '');
  const allowedKeys = new Set(['Enter', 'Backspace', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  try {
    if (action === 'back') {
      session.page.goBack({ waitUntil: 'commit', timeout: 12000 }).catch(() => {});
      scheduleMetaPush(session, 180);
    } else if (action === 'forward') {
      session.page.goForward({ waitUntil: 'commit', timeout: 12000 }).catch(() => {});
      scheduleMetaPush(session, 180);
    } else if (action === 'reload') {
      session.page.reload({ waitUntil: 'commit', timeout: 18000 }).catch(() => {});
      scheduleMetaPush(session, 220);
    } else if (action === 'key') {
      const key = String(req.body?.key || '');
      if (allowedKeys.has(key)) {
        await session.page.keyboard.press(key).catch(() => {});
      }
    }
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Action failed.' });
  }
});

// Capture high-resolution portrait screenshot and append in strict #1..#N order
app.post('/api/studio/session/:id/shot', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  if (session.shots.length >= STUDIO_MAX_SHOTS) {
    return res.status(400).json({ error: `Maximum ${STUDIO_MAX_SHOTS} screenshots per app.` });
  }

  try {
    const captured = await runInSessionQueue(session, async () => {
      const currentUrl = session.page.url();
      if (!currentUrl || currentUrl === 'about:blank') {
        return null;
      }
      const capShot = await captureLiveHdFrame(session, 92, false, 6500);
      const buffer = Buffer.from(capShot.data, 'base64');
      const shotId = crypto.randomBytes(8).toString('hex');
      const shot = {
        id: shotId,
        buffer,
        pageUrl: currentUrl,
        capturedAt: Date.now(),
      };
      session.shots.push(shot);
      return shot;
    });

    if (!captured) {
      return res.status(400).json({ error: 'Open a website first before taking a screenshot.' });
    }

    const shots = serializeShotList(session);
    return res.json({
      shot: shots[shots.length - 1],
      shots,
    });
  } catch (err) {
    console.error('Studio shot failed:', err);
    return res.status(500).json({ error: 'Failed to capture screenshot.' });
  }
});

// Serve a captured session screenshot in memory
app.get('/api/studio/session/:id/shot/:shotId', (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const shotId = String(req.params.shotId || '');
  if (!STUDIO_SHOT_ID_RE.test(shotId)) {
    return res.status(400).send('Invalid shot id');
  }
  const shot = session.shots.find((s) => s.id === shotId);
  if (!shot) {
    return res.status(404).send('Screenshot not found');
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('Content-Length', String(shot.buffer.length));
  return res.send(shot.buffer);
});

// Delete a captured shot while preserving exact chronological order of remaining shots
app.delete('/api/studio/session/:id/shot/:shotId', requireSameOrigin, (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  const shotId = String(req.params.shotId || '');
  if (!STUDIO_SHOT_ID_RE.test(shotId)) {
    return res.status(400).json({ error: 'Invalid shot id.' });
  }
  const idx = session.shots.findIndex((s) => s.id === shotId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Screenshot not found.' });
  }
  session.shots.splice(idx, 1);
  return res.json({ shots: serializeShotList(session) });
});

// Save captured site & strictly ordered screenshots (#1..#N) into TurboHub
app.post('/api/studio/session/:id/save', requireSameOrigin, async (req, res) => {
  const session = getValidSession(req, res);
  if (!session) return;

  if (!session.shots.length) {
    return res.status(400).json({ error: 'Capture at least 1 screenshot before saving.' });
  }

  const rawUrl = req.body?.url || session.shots[0].pageUrl || session.page.url();
  const urlCheck = await normalizeAndValidateHttpUrl(rawUrl);
  if (!urlCheck.ok) {
    return res.status(400).json({ error: urlCheck.error });
  }

  const rawName = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
  const fallbackName = (() => {
    try {
      return urlCheck.parsed.hostname.replace(/^www\./, '').split('.')[0] || 'New App';
    } catch {
      return 'New App';
    }
  })();
  const name = (rawName || fallbackName).slice(0, 48);
  const fullName = String(req.body?.fullName || name).trim().slice(0, 100) || name;
  const hasPwa = Boolean(req.body?.hasPwa);
  const subtitle =
    String(req.body?.subtitle || '').trim().slice(0, 60) ||
    (hasPwa ? 'Web App · PWA' : 'Site · Web App');
  const rawTheme = String(req.body?.themeColor || '').trim();

  const siteId = pickUniqueSiteId(name, urlCheck.url);
  const color = pickAccentColor(siteId, rawTheme);

  try {
    await fs.mkdir(SITES_IMAGES_DIR, { recursive: true });
    const baseDir = path.resolve(SITES_IMAGES_DIR);
    const savedShotPaths = [];

    // Save strictly in capture order: first captured -> index 0 -> #1
    for (let i = 0; i < session.shots.length; i++) {
      const fileName = i === 0 ? `${siteId}.jpg` : `${siteId}_${i + 1}.jpg`;
      const absTarget = path.resolve(baseDir, fileName);
      if (!absTarget.startsWith(baseDir + path.sep)) {
        throw new Error('Unsafe file path rejected');
      }
      await fs.writeFile(absTarget, session.shots[i].buffer);
      savedShotPaths.push(`/assets/images/sites/${fileName}`);
    }

    const newEntry = {
      id: siteId,
      name,
      fullName,
      subtitle,
      desc: fullName,
      url: urlCheck.url,
      icon: '',
      shot: savedShotPaths[0],
      color,
      themeColor: /^#[0-9a-fA-F]{6}$/.test(rawTheme) ? rawTheme : '#ffffff',
      hasPwa,
      frameBlocked: false,
      shots: savedShotPaths,
    };

    EXTRA_SITES.unshift(newEntry);
    await fs.writeFile(SITES_JSON_PATH, JSON.stringify(EXTRA_SITES, null, 2) + '\n', 'utf8');
    rebuildCatalogCaches();

    await closeStudioSession(session.id);
    return res.json({ site: newEntry });
  } catch (err) {
    console.error('Failed to save studio app:', err);
    return res.status(500).json({ error: 'Unable to save app right now.' });
  }
});

// Close & dispose capture session cleanly
app.delete('/api/studio/session/:id', requireSameOrigin, async (req, res) => {
  const id = String(req.params.id || '');
  if (!STUDIO_SESSION_ID_RE.test(id)) {
    return res.status(400).json({ error: 'Invalid session id.' });
  }
  await closeStudioSession(id);
  return res.json({ ok: true });
});

function serveHome(req, res) {
  if (HOME_HTML_BUF) {
    return sendCompressed(req, res, 'text/html; charset=utf-8', HOME_HTML_BUF, HOME_HTML_GZ, 'no-cache');
  }
  return res.sendFile(RAW_HOME_HTML_PATH);
}

app.get('/', serveHome);

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.includes('.')) {
    return serveHome(req, res);
  }
  res.status(404).send('Not found');
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`TurboHub running at http://0.0.0.0:${PORT}`);
});

async function shutdown() {
  for (const id of Array.from(studioSessions.keys())) {
    await closeStudioSession(id);
  }
  if (studioBrowserPromise) {
    try {
      const b = await studioBrowserPromise;
      await b.close();
    } catch {
      // ignore
    }
  }
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
