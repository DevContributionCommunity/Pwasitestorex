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
.apk-open-row {
  display: inline-flex;
  gap: 8px;
  flex-wrap: wrap;
}
/* Offline APK Add App Modal */
.apk-add-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: none;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
}
.apk-add-overlay.open {
  display: flex;
}
.apk-add-sheet {
  width: 100%;
  max-width: 520px;
  max-height: 92vh;
  background: #ffffff;
  border-radius: 18px 18px 0 0;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
@media (min-width: 601px) {
  .apk-add-overlay {
    align-items: center;
    padding: 16px;
  }
  .apk-add-sheet {
    border-radius: 16px;
    border: 1px solid var(--border);
    max-height: 86vh;
  }
}
.apk-add-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.apk-add-title {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}
.apk-add-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 20px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.apk-add-body {
  padding: 14px 16px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.apk-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.apk-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
}
.apk-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  font-size: 13.5px;
  font-weight: 500;
  font-family: inherit;
}
.apk-input:focus {
  outline: none;
  background: #ffffff;
  border-color: var(--accent);
}
.apk-cats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.apk-cat-btn {
  height: 34px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface);
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.apk-cat-btn.active {
  background: #e6f4ef;
  border-color: #01875f;
  color: #01704f;
}
.apk-picker-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.apk-icon-preview {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: #01875f;
  color: #ffffff;
  display: grid;
  place-items: center;
  font-size: 16px;
  font-weight: 800;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid var(--border);
}
.apk-icon-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.apk-file-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  overflow: hidden;
}
.apk-file-btn input[type="file"] {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.apk-swatches {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.apk-swatch {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 2px solid transparent;
  cursor: pointer;
}
.apk-swatch.active {
  border-color: #16181a;
  box-shadow: 0 0 0 2px #ffffff inset;
}
.apk-shots-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.apk-shot-chip {
  position: relative;
  width: 64px;
  height: 96px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border);
  flex-shrink: 0;
  background: var(--surface);
}
.apk-shot-chip img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.apk-shot-chip button {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(15, 23, 42, 0.78);
  color: #ffffff;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.apk-add-foot {
  padding: 12px 16px;
  border-top: 1px solid var(--border);
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.apk-btn-cancel {
  height: 42px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
}
.apk-btn-save {
  flex: 1;
  height: 42px;
  border-radius: 10px;
  border: none;
  background: var(--accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
}
.apk-btn-save:disabled {
  opacity: 0.6;
}
.apk-err {
  font-size: 12px;
  font-weight: 600;
  color: #b91c1c;
  display: none;
}
.apk-delete-btn {
  margin-left: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}
.apk-toast {
  position: fixed;
  left: 50%;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%) translateY(12px);
  background: #16181a;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  padding: 9px 16px;
  border-radius: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms ease, transform 160ms ease;
  z-index: 120;
  white-space: nowrap;
}
.apk-toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
</style>`;

const APK_HOME_SCRIPT = `<script>
window.__STATIC_APK__ = true;
(function () {
  var DB_NAME = 'turbohub_custom_apps_v1';
  var STORE_NAME = 'apps';
  var COLORS = ['#01875f', '#1d4ed8', '#7c3aed', '#0f172a', '#dc2626', '#d97706'];
  var selectedCat = 'SITE';
  var selectedColor = COLORS[0];
  var pickedIcon = '';
  var pickedShots = [];
  var activeCustomId = null;

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function dbGetAll() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readonly');
        var req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      try {
        return JSON.parse(localStorage.getItem(DB_NAME) || '[]');
      } catch (e) {
        return [];
      }
    });
  }

  function dbPut(record) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      var list = [];
      try { list = JSON.parse(localStorage.getItem(DB_NAME) || '[]'); } catch (e) {}
      list = list.filter(function (x) { return x.id !== record.id; });
      list.push(record);
      localStorage.setItem(DB_NAME, JSON.stringify(list));
    });
  }

  function dbDelete(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      try {
        var list = JSON.parse(localStorage.getItem(DB_NAME) || '[]');
        localStorage.setItem(DB_NAME, JSON.stringify(list.filter(function (x) { return x.id !== id; })));
      } catch (e) {}
    });
  }

  function showToast(msg) {
    var t = document.getElementById('apkToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'apkToast';
      t.className = 'apk-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function compressImage(file, maxDim, quality) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            var ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function normalizeUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (!/^https?:\\/\\//i.test(s)) s = 'https://' + s;
    try {
      var u = new URL(s);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.toString();
    } catch (e) {
      return '';
    }
  }

  function recordToItem(rec) {
    var letters = (rec.name || 'AP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AP';
    var shots = Array.isArray(rec.shots) ? rec.shots : [];
    var actionLabel = rec.filterKey === 'APK'
      ? 'Download APK'
      : rec.filterKey === 'MP4'
      ? 'Open Video'
      : 'Open ' + rec.name;
    return {
      id: rec.id,
      name: rec.name,
      subtitle: rec.subtitle || (rec.filterKey === 'APK' ? 'Android App' : rec.filterKey === 'PWA' ? 'Web App · PWA' : rec.filterKey === 'MP4' ? 'Video' : 'Web App'),
      filterKey: rec.filterKey || 'SITE',
      icon: rec.icon || (shots[0] || ''),
      iconClass: '',
      fallback: letters,
      color: rec.color || '#01875f',
      isPwa: false,
      isCustom: true,
      isVideo: false,
      actionLabel: actionLabel,
      url: rec.url,
      shots: shots.map(function (src, i) {
        return { type: 'img', src: src, alt: rec.name + ' screenshot ' + (i + 1) };
      })
    };
  }

  // Inject Add App modal once
  var overlay = document.createElement('div');
  overlay.className = 'apk-add-overlay';
  overlay.id = 'apkAddModal';
  overlay.innerHTML =
    '<div class="apk-add-sheet" role="dialog" aria-modal="true" aria-label="Add App">' +
      '<div class="apk-add-head">' +
        '<span class="apk-add-title">Add App</span>' +
        '<button type="button" class="apk-add-close" id="apkAddClose" aria-label="Close">×</button>' +
      '</div>' +
      '<form id="apkAddForm" style="display:flex;flex-direction:column;min-height:0;flex:1;">' +
        '<div class="apk-add-body">' +
          '<div class="apk-field">' +
            '<label class="apk-label" for="apkAppName">App Name</label>' +
            '<input id="apkAppName" class="apk-input" type="text" placeholder="e.g. My App" required maxlength="60">' +
          '</div>' +
          '<div class="apk-field">' +
            '<label class="apk-label" for="apkAppUrl">Link / URL</label>' +
            '<input id="apkAppUrl" class="apk-input" type="text" inputmode="url" placeholder="https://example.com" required>' +
          '</div>' +
          '<div class="apk-field">' +
            '<span class="apk-label">Category</span>' +
            '<div class="apk-cats" id="apkCatRow">' +
              '<button type="button" class="apk-cat-btn active" data-cat="SITE">Sites</button>' +
              '<button type="button" class="apk-cat-btn" data-cat="PWA">PWA</button>' +
              '<button type="button" class="apk-cat-btn" data-cat="APK">Apps</button>' +
              '<button type="button" class="apk-cat-btn" data-cat="MP4">Video</button>' +
            '</div>' +
          '</div>' +
          '<div class="apk-field">' +
            '<label class="apk-label" for="apkAppSub">Subtitle (optional)</label>' +
            '<input id="apkAppSub" class="apk-input" type="text" placeholder="e.g. Utility, Streaming, Education" maxlength="60">' +
          '</div>' +
          '<div class="apk-field">' +
            '<span class="apk-label">Icon (optional)</span>' +
            '<div class="apk-picker-row">' +
              '<div class="apk-icon-preview" id="apkIconPreview">AP</div>' +
              '<label class="apk-file-btn">Pick Icon<input type="file" id="apkIconFile" accept="image/*"></label>' +
            '</div>' +
          '</div>' +
          '<div class="apk-field">' +
            '<span class="apk-label">Color</span>' +
            '<div class="apk-swatches" id="apkSwatches">' +
              COLORS.map(function (c, i) {
                return '<button type="button" class="apk-swatch' + (i === 0 ? ' active' : '') + '" data-color="' + c + '" style="background:' + c + '" aria-label="Color"></button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="apk-field">' +
            '<span class="apk-label">Screenshots (optional)</span>' +
            '<div class="apk-picker-row">' +
              '<label class="apk-file-btn">Add Screenshots<input type="file" id="apkShotsFile" accept="image/*" multiple></label>' +
            '</div>' +
            '<div class="apk-shots-row" id="apkShotsRow"></div>' +
          '</div>' +
          '<p class="apk-err" id="apkAddErr"></p>' +
        '</div>' +
        '<div class="apk-add-foot">' +
          '<button type="button" class="apk-btn-cancel" id="apkAddCancel">Cancel</button>' +
          '<button type="submit" class="apk-btn-save" id="apkAddSave">Save App</button>' +
        '</div>' +
      '</form>' +
    '</div>';
  document.body.appendChild(overlay);

  var form = document.getElementById('apkAddForm');
  var nameInput = document.getElementById('apkAppName');
  var urlInput = document.getElementById('apkAppUrl');
  var subInput = document.getElementById('apkAppSub');
  var iconPreview = document.getElementById('apkIconPreview');
  var iconFile = document.getElementById('apkIconFile');
  var shotsFile = document.getElementById('apkShotsFile');
  var shotsRow = document.getElementById('apkShotsRow');
  var errEl = document.getElementById('apkAddErr');
  var saveBtn = document.getElementById('apkAddSave');

  function updateIconPreview() {
    if (pickedIcon) {
      iconPreview.innerHTML = '<img src="' + pickedIcon + '" alt="Icon">';
    } else {
      var letters = (nameInput.value || 'AP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AP';
      iconPreview.style.background = selectedColor;
      iconPreview.textContent = letters;
    }
  }

  function renderPickedShots() {
    shotsRow.innerHTML = '';
    pickedShots.forEach(function (src, idx) {
      var chip = document.createElement('div');
      chip.className = 'apk-shot-chip';
      var img = document.createElement('img');
      img.src = src;
      img.alt = 'Screenshot ' + (idx + 1);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.setAttribute('aria-label', 'Remove screenshot');
      rm.addEventListener('click', function () {
        pickedShots.splice(idx, 1);
        renderPickedShots();
      });
      chip.append(img, rm);
      shotsRow.appendChild(chip);
    });
  }

  function openAddModal() {
    errEl.style.display = 'none';
    form.reset();
    pickedIcon = '';
    pickedShots = [];
    selectedCat = 'SITE';
    selectedColor = COLORS[0];
    document.querySelectorAll('#apkCatRow .apk-cat-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-cat') === 'SITE');
    });
    document.querySelectorAll('#apkSwatches .apk-swatch').forEach(function (b, i) {
      b.classList.toggle('active', i === 0);
    });
    updateIconPreview();
    renderPickedShots();
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeAddModal() {
    overlay.classList.remove('open');
    var dv = document.getElementById('detailView');
    if (!dv || !dv.classList.contains('open')) {
      document.body.style.overflow = '';
    }
  }

  // Hijack #openStudioBtn in capture phase so backend Playwright studio never opens in APK
  var addBtn = document.getElementById('openStudioBtn');
  if (addBtn) {
    addBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openAddModal();
    }, true);
  }

  document.getElementById('apkAddClose').addEventListener('click', closeAddModal);
  document.getElementById('apkAddCancel').addEventListener('click', closeAddModal);
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeAddModal();
  });

  nameInput.addEventListener('input', updateIconPreview);

  document.getElementById('apkCatRow').addEventListener('click', function (e) {
    var btn = e.target.closest('.apk-cat-btn');
    if (!btn) return;
    selectedCat = btn.getAttribute('data-cat') || 'SITE';
    document.querySelectorAll('#apkCatRow .apk-cat-btn').forEach(function (b) {
      b.classList.toggle('active', b === btn);
    });
  });

  document.getElementById('apkSwatches').addEventListener('click', function (e) {
    var btn = e.target.closest('.apk-swatch');
    if (!btn) return;
    selectedColor = btn.getAttribute('data-color') || COLORS[0];
    document.querySelectorAll('#apkSwatches .apk-swatch').forEach(function (b) {
      b.classList.toggle('active', b === btn);
    });
    updateIconPreview();
  });

  iconFile.addEventListener('change', function () {
    var f = iconFile.files && iconFile.files[0];
    if (!f) return;
    compressImage(f, 256, 0.85).then(function (dataUrl) {
      pickedIcon = dataUrl;
      updateIconPreview();
    }).catch(function () {
      showToast('Could not read icon image');
    });
  });

  shotsFile.addEventListener('change', function () {
    var files = Array.from(shotsFile.files || []).slice(0, 10 - pickedShots.length);
    if (!files.length) return;
    Promise.all(files.map(function (f) { return compressImage(f, 720, 0.78); }))
      .then(function (urls) {
        pickedShots = pickedShots.concat(urls);
        renderPickedShots();
      })
      .catch(function () {
        showToast('Could not read screenshot');
      });
  });

  // Add Delete button inside Detail View for custom apps only
  var delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.id = 'apkDeleteCustomBtn';
  delBtn.className = 'apk-delete-btn';
  delBtn.textContent = 'Delete';
  delBtn.style.display = 'none';
  if (typeof detailAction !== 'undefined' && detailAction && detailAction.parentElement) {
    detailAction.parentElement.appendChild(delBtn);
  }

  delBtn.addEventListener('click', function () {
    if (!activeCustomId) return;
    var idToRemove = activeCustomId;
    dbDelete(idToRemove).then(function () {
      var idx = ITEMS.findIndex(function (x) { return x.id === idToRemove; });
      if (idx >= 0) ITEMS.splice(idx, 1);
      activeCustomId = null;
      delBtn.style.display = 'none';
      if (typeof closeDetail === 'function') closeDetail();
      if (typeof render === 'function') render();
      showToast('App removed');
    });
  });

  // Wrap openDetail so Delete button shows strictly for custom apps
  if (typeof window.openDetail === 'function') {
    var origOpenDetail = window.openDetail;
    window.openDetail = function (item) {
      if (item && item.isCustom) {
        activeCustomId = item.id;
        delBtn.style.display = 'inline-flex';
      } else {
        activeCustomId = null;
        delBtn.style.display = 'none';
      }
      return origOpenDetail(item);
    };
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nameInput.value.trim();
    var url = normalizeUrl(urlInput.value);
    if (!name) {
      errEl.textContent = 'Enter an app name.';
      errEl.style.display = 'block';
      return;
    }
    if (!url) {
      errEl.textContent = 'Enter a valid http:// or https:// URL.';
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    var rec = {
      id: 'custom-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      url: url,
      subtitle: subInput.value.trim(),
      filterKey: selectedCat,
      icon: pickedIcon,
      color: selectedColor,
      shots: pickedShots.slice(),
      createdAt: Date.now()
    };

    dbPut(rec).then(function () {
      var item = recordToItem(rec);
      ITEMS.unshift(item);
      if (typeof render === 'function') render();
      closeAddModal();
      showToast(name + ' added!');
    }).catch(function () {
      errEl.textContent = 'Could not save app on this device.';
      errEl.style.display = 'block';
    }).finally(function () {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save App';
    });
  });

  // Load saved custom apps right on launch
  dbGetAll().then(function (rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    rows.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var existing = new Set(ITEMS.map(function (x) { return x.id; }));
    rows.forEach(function (rec) {
      if (!rec || !rec.id || existing.has(rec.id)) return;
      ITEMS.unshift(recordToItem(rec));
      existing.add(rec.id);
    });
    if (typeof render === 'function') render();
  });

  // Handle Android hardware back button cleanly inside WebView
  function handleBack(ev) {
    if (overlay.classList.contains('open')) {
      if (ev && ev.preventDefault) ev.preventDefault();
      closeAddModal();
      return true;
    }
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
