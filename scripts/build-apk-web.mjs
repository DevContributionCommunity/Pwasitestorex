import { spawn } from 'child_process';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'www');
const IMAGES_SRC = path.join(ROOT, 'src', 'assets', 'images');
const SITES_JSON = path.join(ROOT, 'src', 'data', 'sites.json');
const DEMO_VIDEO_URL =
  'https://github.com/Akhil80git/TurboHub/releases/download/788/Video.by._.the.explorer.__.DhTL-DIR5ue.mp4';
const BUILD_PORT = 3457;
const BASE_URL = `http://127.0.0.1:${BUILD_PORT}`;

const APK_PERF_CSS = `<style id="apk-perf-style">
html, body {
  -webkit-tap-highlight-color: transparent;
  overscroll-behavior-y: contain;
  scroll-behavior: smooth;
}
.header, .topbar-link {
  padding-top: env(safe-area-inset-top, 0px);
}
.detail-view, .installer-view, .app-shell {
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.tile, .shot-card, .suggest-card {
  transform: translateZ(0);
  backface-visibility: hidden;
  will-change: transform;
}
.tile {
  content-visibility: auto;
  contain-intrinsic-size: 88px 104px;
}
#openStudioBtn {
  display: none !important;
}
.apk-open-row {
  display: inline-flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>`;

const APK_HOME_SCRIPT = `<script>
window.__STATIC_APK__ = true;
(function () {
  // Handle Android hardware back button cleanly inside WebView
  function handleBack(ev) {
    var lightbox = document.getElementById('lightbox');
    if (lightbox && lightbox.classList.contains('open')) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var lbClose = document.getElementById('lightboxClose');
      if (lbClose) lbClose.click();
      return true;
    }
    var detail = document.getElementById('detailView');
    if (detail && detail.classList.contains('open')) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var dBack = document.getElementById('detailBackBtn');
      if (dBack) dBack.click();
      return true;
    }
    return false;
  }
  document.addEventListener('backbutton', handleBack, false);
  // Open PWA detail pages smoothly relative to local root
  window.addEventListener('pageshow', function () {
    document.body.style.overflow = '';
  });
})();
</script>`;

const APK_PWA_SCRIPT = `<script>
window.__STATIC_APK__ = true;
(function () {
  var installBtn = document.getElementById('installBtn');
  var openAppBtn = document.getElementById('openAppBtn');
  var statusBox = document.getElementById('statusBox');
  var installerView = document.getElementById('installerView');
  var appShell = document.getElementById('appShell');

  if (statusBox) {
    statusBox.style.display = 'none';
  }

  // In APK mode, turn primary button into instant "Open" and add "Open in Browser"
  if (installBtn && openAppBtn) {
    installBtn.style.display = 'none';
    openAppBtn.style.display = 'inline-flex';
    openAppBtn.classList.add('btn-primary');
    var row = openAppBtn.parentElement;
    if (row && typeof APP_URL === 'string' && /^https?:\\/\\//i.test(APP_URL)) {
      var ext = document.createElement('a');
      ext.href = APP_URL;
      ext.target = '_blank';
      ext.rel = 'noopener noreferrer';
      ext.className = 'btn';
      ext.textContent = 'Open in Browser';
      row.appendChild(ext);
    }
  }

  // Handle Android hardware back button cleanly
  document.addEventListener('backbutton', function (ev) {
    var lb = document.getElementById('lightbox');
    if (lb && lb.classList.contains('open')) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var lbClose = document.getElementById('lightboxClose');
      if (lbClose) lbClose.click();
      return;
    }
    if (appShell && appShell.classList.contains('active')) {
      if (ev && ev.preventDefault) ev.preventDefault();
      appShell.classList.remove('active');
      appShell.innerHTML = '';
      if (installerView) installerView.style.display = '';
      return;
    }
    if (ev && ev.preventDefault) ev.preventDefault();
    window.location.href = '/';
  }, false);
})();
</script>`;

function patchViewport(html) {
  return html.replace(
    /name="viewport"\s+content="([^"]*)"/i,
    (_m, val) =>
      val.includes('viewport-fit')
        ? `name="viewport" content="${val}"`
        : `name="viewport" content="${val}, viewport-fit=cover"`
  );
}

function patchHomeHtml(html) {
  let out = patchViewport(html);
  // Point demo video directly to GitHub release URL (no backend proxy needed)
  out = out.replace(/src="\/api\/video\/demo"/g, `src="${DEMO_VIDEO_URL}"`);
  // Add APK performance CSS + back button controller
  out = out.replace('</head>', `${APK_PERF_CSS}\n</head>`);
  out = out.replace('</body>', `${APK_HOME_SCRIPT}\n</body>`);
  return out;
}

function patchPwaHtml(html) {
  let out = patchViewport(html);
  // Remove service worker registration cleanly (APK serves all assets offline from localhost)
  out = out.replace(
    /navigator\.serviceWorker\.register\([^)]*(?:\([^)]*\)[^)]*)*\)(?:\.catch\(\s*\(\)\s*=>\s*\{\s*\}\s*\))?;?/g,
    '/* service worker disabled in offline APK bundle */'
  );
  out = out.replace('</head>', `${APK_PERF_CSS}\n</head>`);
  out = out.replace('</body>', `${APK_PWA_SCRIPT}\n</body>`);
  return out;
}

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE_URL}/api/sites`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for temporary TurboHub build server.');
}

async function main() {
  console.log('Building offline TurboHub APK web bundle...');

  // 1. Clean output directory
  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  // 2. Copy all images & sites.json directly into www/ for instant offline load
  await fs.cp(IMAGES_SRC, path.join(OUT_DIR, 'assets', 'images'), { recursive: true });
  await fs.mkdir(path.join(OUT_DIR, 'data'), { recursive: true });
  await fs.copyFile(SITES_JSON, path.join(OUT_DIR, 'data', 'sites.json'));

  // 3. Spin up server.js temporarily to snapshot exact rendered pages (zero template duplication)
  const serverProc = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
    env: { ...process.env, PORT: String(BUILD_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  serverProc.stderr.on('data', (d) => {
    serverLogs += d.toString();
  });

  try {
    await waitForServer();

    // 4. Snapshot home page (with window.__INITIAL_SITES__ already inlined!)
    const homeRes = await fetch(`${BASE_URL}/`);
    if (!homeRes.ok) throw new Error(`Failed to fetch /: ${homeRes.status}`);
    const homeHtml = patchHomeHtml(await homeRes.text());
    await fs.writeFile(path.join(OUT_DIR, 'index.html'), homeHtml, 'utf8');

    // 5. Collect all PWA ids (built-in + hasPwa sites in sites.json)
    const sitesRaw = await fs.readFile(SITES_JSON, 'utf8');
    const sites = JSON.parse(sitesRaw);
    const pwaIds = new Set(['p2pchat', 'sheryians']);
    for (const s of sites) {
      if (s && s.id && s.hasPwa) pwaIds.add(s.id);
    }

    // 6. Snapshot every /pwa/:id/ page + manifest.webmanifest statically
    let builtCount = 0;
    for (const id of pwaIds) {
      const pageRes = await fetch(`${BASE_URL}/pwa/${encodeURIComponent(id)}/`);
      if (!pageRes.ok) {
        console.warn(`Skipping /pwa/${id}/ (HTTP ${pageRes.status})`);
        continue;
      }
      const pageDir = path.join(OUT_DIR, 'pwa', id);
      await fs.mkdir(pageDir, { recursive: true });
      const pageHtml = patchPwaHtml(await pageRes.text());
      await fs.writeFile(path.join(pageDir, 'index.html'), pageHtml, 'utf8');

      const manifestRes = await fetch(`${BASE_URL}/pwa/${encodeURIComponent(id)}/manifest.webmanifest`);
      if (manifestRes.ok) {
        await fs.writeFile(
          path.join(pageDir, 'manifest.webmanifest'),
          await manifestRes.text(),
          'utf8'
        );
      }
      builtCount++;
    }

    // Copy offline fallback page (just root index)
    if (!fsSync.existsSync(path.join(OUT_DIR, 'index.html'))) {
      throw new Error('www/index.html was not generated.');
    }

    console.log(`Done! Generated www/ with inlined sites + ${builtCount} static PWA pages.`);
  } catch (err) {
    if (serverLogs) console.error('Server logs:', serverLogs);
    throw err;
  } finally {
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 200));
    if (!serverProc.killed) serverProc.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
