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
.studio-view {
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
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
</style>`;

// Replaces ONLY the backend Playwright initStudio() inside www/index.html,
// keeping the EXACT original #studioView, #studioShotModal, and #studioSaveModal UI verbatim.
const NATIVE_STUDIO_CONTROLLER = `// ============================================================================
// Native Android Studio Controller (uses window.TurboStudio + IndexedDB)
// ============================================================================
window.__STATIC_APK__ = true;
(function initNativeStudio() {
  const DB_NAME = "turbohub_custom_apps_v1";
  const STORE_NAME = "apps";
  const hasNative = () =>
    typeof window.TurboStudio === "object" && window.TurboStudio !== null;

  const openBtn = document.getElementById("openStudioBtn");
  const view = document.getElementById("studioView");
  const closeBtn = document.getElementById("studioCloseBtn");
  const urlForm = document.getElementById("studioUrlForm");
  const urlInput = document.getElementById("studioUrlInput");
  const goBtn = document.getElementById("studioGoBtn");
  const saveOpenBtn = document.getElementById("studioSaveOpenBtn");
  const backBtn = document.getElementById("studioBackBtn");
  const fwdBtn = document.getElementById("studioFwdBtn");
  const reloadBtn = document.getElementById("studioReloadBtn");
  const typeToggleBtn = document.getElementById("studioTypeToggleBtn");
  const pageHostEl = document.getElementById("studioPageHost");
  const phoneWrap = document.getElementById("studioPhoneWrap");
  const progressEl = document.getElementById("studioProgress");
  const flashEl = document.getElementById("studioFlash");
  const placeholder = document.getElementById("studioPlaceholder");
  const screenCanvas = document.getElementById("studioScreenImg");
  const shotCountEl = document.getElementById("studioShotCount");
  const filmstrip = document.getElementById("studioFilmstrip");
  const shutterBtn = document.getElementById("studioShutterBtn");
  const typeBar = document.getElementById("studioTypeBar");
  const typeInput = document.getElementById("studioTypeInput");
  const toastEl = document.getElementById("studioToast");
  const shotModal = document.getElementById("studioShotModal");
  const shotModalImg = document.getElementById("studioShotModalImg");
  const shotClose = document.getElementById("studioShotClose");
  const shotPrev = document.getElementById("studioShotPrev");
  const shotNext = document.getElementById("studioShotNext");
  const shotBadge = document.getElementById("studioShotBadge");
  const shotDelBtn = document.getElementById("studioShotDelBtn");
  const saveModal = document.getElementById("studioSaveModal");
  const saveForm = document.getElementById("studioSaveForm");
  const saveCloseBtn = document.getElementById("studioSaveCloseBtn");
  const saveCancelBtn = document.getElementById("studioSaveCancelBtn");
  const savePreview = document.getElementById("studioSavePreview");
  const saveNameInput = document.getElementById("studioSaveName");
  const saveCatSelect = document.getElementById("studioSaveCategory");
  const saveTypeSelect = document.getElementById("studioSaveType");
  const saveSubmitBtn = document.getElementById("studioSaveSubmitBtn");

  let pageLoaded = false;
  let pageUrl = "";
  let pageTitle = "";
  let canGoBack = false;
  let canGoForward = false;
  let shots = [];
  let previewShotIdx = 0;
  let toastTimer = null;
  let boundsRaf = 0;
  let fallbackFrame = null;
  let activeCustomId = null;

  // --- IndexedDB persistence for saved custom apps ---
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function dbGetAll() {
    return openDb()
      .then(
        db =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const req = tx.objectStore(STORE_NAME).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
          })
      )
      .catch(() => {
        try {
          return JSON.parse(localStorage.getItem(DB_NAME) || "[]");
        } catch {
          return [];
        }
      });
  }

  function dbPut(rec) {
    return openDb()
      .then(
        db =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).put(rec);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          })
      )
      .catch(() => {
        let list = [];
        try {
          list = JSON.parse(localStorage.getItem(DB_NAME) || "[]");
        } catch {}
        list = list.filter(x => x.id !== rec.id);
        list.push(rec);
        localStorage.setItem(DB_NAME, JSON.stringify(list));
      });
  }

  function dbDelete(id) {
    return openDb()
      .then(
        db =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          })
      )
      .catch(() => {
        try {
          const list = JSON.parse(localStorage.getItem(DB_NAME) || "[]");
          localStorage.setItem(
            DB_NAME,
            JSON.stringify(list.filter(x => x.id !== id))
          );
        } catch {}
      });
  }

  function recordToItem(rec) {
    const letters =
      (rec.name || "AP").replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() ||
      "AP";
    const shotList = Array.isArray(rec.shots) ? rec.shots : [];
    return {
      id: rec.id,
      name: rec.name,
      subtitle: rec.subtitle || (rec.filterKey === "PWA" ? "Web App · PWA" : "Web App"),
      filterKey: rec.filterKey || "SITE",
      icon: rec.icon || shotList[0] || "",
      iconClass: rec.icon ? "" : "icon-site-shot",
      fallback: letters,
      color: rec.color || "#01875f",
      isPwa: false,
      isCustom: true,
      actionLabel: "Open " + rec.name,
      url: rec.url,
      shots: shotList.map((src, i) => ({
        type: "img",
        src,
        alt: rec.name + " screenshot " + (i + 1),
      })),
    };
  }

  // Detail View Delete button for custom saved apps
  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.id = "apkDeleteCustomBtn";
  delBtn.className = "apk-delete-btn";
  delBtn.textContent = "Delete";
  delBtn.style.display = "none";
  if (typeof detailAction !== "undefined" && detailAction && detailAction.parentElement) {
    detailAction.parentElement.appendChild(delBtn);
  }
  delBtn.addEventListener("click", () => {
    if (!activeCustomId) return;
    const removeId = activeCustomId;
    dbDelete(removeId).then(() => {
      const idx = ITEMS.findIndex(x => x.id === removeId);
      if (idx >= 0) ITEMS.splice(idx, 1);
      activeCustomId = null;
      delBtn.style.display = "none";
      if (typeof closeDetail === "function") closeDetail();
      if (typeof render === "function") render();
      showToast("App removed");
    });
  });

  // --- Instant in-place SPA navigation for ALL apps (including PWAs) inside the APK ---
  // Eliminates page reloads & home-screen flashes when tapping any app in "More apps"
  const BUILTIN_PWA_DATA = {
    "p2pchat-pwa": {
      url: "https://p2pchat-lake.vercel.app/",
      actionLabel: "Open P2PChat",
      shots: [
        { type: "img", src: "/assets/images/shots/p2p_qr.jpg", alt: "P2PChat main chats screen" },
        { type: "img", src: "/assets/images/shots/p2p_6_online.jpg", alt: "P2PChat global users" },
        { type: "img", src: "/assets/images/shots/p2p_calls.jpg", alt: "P2PChat HD calls screen" },
        { type: "img", src: "/assets/images/shots/p2p_5_requests.jpg", alt: "P2PChat message requests" },
        { type: "img", src: "/assets/images/shots/p2p_7_ext.jpg", alt: "P2PChat extension browser" },
        { type: "img", src: "/assets/images/shots/p2p_4_profile.jpg", alt: "P2PChat create profile" },
        { type: "img", src: "/assets/images/shots/p2p_settings.jpg", alt: "P2PChat settings screen" },
        { type: "img", src: "/assets/images/shots/p2p_9_light.jpg", alt: "P2PChat light theme" },
        { type: "img", src: "/assets/images/shots/p2p_10_selfchat.jpg", alt: "P2PChat self chat notes" },
      ],
    },
    sheryians: {
      url: "https://sheryians.com/",
      actionLabel: "Open Sheryians",
      shots: [
        { type: "img", src: "/assets/images/shots/sheryians_1.jpg", alt: "Sheryians Coding School home" },
        { type: "img", src: "/assets/images/shots/sheryians_2.jpg", alt: "Sheryians community & start learning" },
        { type: "img", src: "/assets/images/shots/sheryians_3.jpg", alt: "Sheryians courses overview" },
        { type: "img", src: "/assets/images/shots/sheryians_4.jpg", alt: "Sheryians campus events & reviews" },
        { type: "img", src: "/assets/images/shots/sheryians_5.jpg", alt: "Sheryians YouTube tutorials" },
        { type: "img", src: "/assets/images/shots/sheryians_6.jpg", alt: "Sheryians live AI cohorts" },
        { type: "img", src: "/assets/images/shots/sheryians_7.jpg", alt: "Why Sheryians comparison" },
      ],
    },
  };

  function enableInstantSpaMode() {
    const siteMap = Object.create(null);
    if (Array.isArray(window.__INITIAL_SITES__)) {
      for (const s of window.__INITIAL_SITES__) {
        if (s && s.id) siteMap[s.id] = s;
      }
    }
    for (const item of ITEMS) {
      if (!item || !item.isPwa) continue;
      if (BUILTIN_PWA_DATA[item.id]) {
        item.url = BUILTIN_PWA_DATA[item.id].url;
        item.actionLabel = BUILTIN_PWA_DATA[item.id].actionLabel;
        item.shots = BUILTIN_PWA_DATA[item.id].shots;
        item.isPwa = false;
      } else if (siteMap[item.id]) {
        const s = siteMap[item.id];
        item.url = s.url || item.url;
        item.actionLabel = "Open " + (item.name || "App");
        item.isPwa = false;
      }
    }
    if (typeof render === "function") render();
  }
  enableInstantSpaMode();

  if (typeof window.openDetail === "function") {
    const origOpenDetail = window.openDetail;
    window.openDetail = function (item, opts) {
      if (item && item.isCustom) {
        activeCustomId = item.id;
        delBtn.style.display = "inline-flex";
      } else {
        activeCustomId = null;
        delBtn.style.display = "none";
      }
      return origOpenDetail(item, opts);
    };
  }

  // --- Helpers ---
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  function normalizeUrl(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    if (!/^https?:\\/\\//i.test(s)) s = "https://" + s;
    try {
      const u = new URL(s);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.toString();
    } catch {
      return "";
    }
  }

  function hostLabel(u) {
    try {
      return new URL(u).hostname.replace(/^www\\./, "");
    } catch {
      return u || "Ready";
    }
  }

  function lockFullViewportHeight() {
    const h = window.innerHeight || 740;
    if (h >= 420) view.style.setProperty("--studio-full-h", h + "px");
  }

  function setControlsEnabled(enabled) {
    backBtn.disabled = !enabled || (hasNative() ? !canGoBack : false);
    fwdBtn.disabled = !enabled || (hasNative() ? !canGoForward : false);
    reloadBtn.disabled = !enabled;
    typeToggleBtn.disabled = !enabled;
    shutterBtn.disabled = !enabled;
  }

  function syncNativeBounds() {
    if (!hasNative() || !view.classList.contains("open") || !pageLoaded) return;
    if (shotModal.classList.contains("open") || saveModal.classList.contains("open")) return;
    const r = phoneWrap.getBoundingClientRect();
    if (r.width > 40 && r.height > 40) {
      window.TurboStudio.setBounds(r.left, r.top, r.width, r.height, window.innerWidth || 390);
    }
  }

  function scheduleBoundsSync() {
    cancelAnimationFrame(boundsRaf);
    boundsRaf = requestAnimationFrame(syncNativeBounds);
  }

  function setNativeVisible(visible) {
    if (!hasNative()) return;
    window.TurboStudio.setVisible(Boolean(visible && pageLoaded && view.classList.contains("open")));
    if (visible) scheduleBoundsSync();
  }

  function renderFilmstrip() {
    shotCountEl.textContent = String(shots.length);
    saveOpenBtn.disabled = shots.length === 0;
    filmstrip.innerHTML = "";
    if (!shots.length) {
      const empty = document.createElement("span");
      empty.className = "studio-strip-empty";
      empty.textContent = "#1, #2…";
      filmstrip.appendChild(empty);
      return;
    }
    shots.forEach((shot, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "studio-thumb";
      btn.setAttribute("aria-label", "Preview shot " + (i + 1));
      const img = document.createElement("img");
      img.src = shot.url;
      img.alt = "Shot " + (i + 1);
      const badge = document.createElement("span");
      badge.className = "studio-thumb-num";
      badge.textContent = String(i + 1);
      btn.append(img, badge);
      btn.addEventListener("click", () => openShotModal(i));
      filmstrip.appendChild(btn);
    });
    filmstrip.scrollTop = filmstrip.scrollHeight;
  }

  function flashShutter() {
    flashEl.classList.remove("active");
    void flashEl.offsetWidth;
    flashEl.classList.add("active");
    setTimeout(() => flashEl.classList.remove("active"), 180);
  }

  // --- Native Android callbacks ---
  window.__onNativeStudioState = function (st) {
    if (!st) return;
    if (st.url) {
      pageUrl = st.url;
      if (document.activeElement !== urlInput) urlInput.value = st.url;
      pageHostEl.textContent = hostLabel(st.url);
    }
    if (st.title) pageTitle = st.title;
    canGoBack = Boolean(st.canGoBack);
    canGoForward = Boolean(st.canGoForward);
    if (st.loading) {
      progressEl.classList.add("active");
    } else {
      progressEl.classList.remove("active");
    }
    setControlsEnabled(pageLoaded);
  };

  window.__onNativeStudioShot = function (dataUrl, shotUrl, shotTitle) {
    shutterBtn.disabled = false;
    if (!dataUrl) return;
    if (shotUrl) pageUrl = shotUrl;
    if (shotTitle) pageTitle = shotTitle;
    shots.push({
      id: "s" + Date.now() + Math.random().toString(36).slice(2, 5),
      url: dataUrl,
      pageUrl: pageUrl,
    });
    renderFilmstrip();
    showToast("Shot #" + shots.length + " saved");
  };

  window.__onNativeStudioShotError = function (msg) {
    shutterBtn.disabled = false;
    showToast(msg || "Capture failed");
  };

  // --- Studio Open / Close / Navigate ---
  function resetStudioState() {
    pageLoaded = false;
    pageUrl = "";
    pageTitle = "";
    canGoBack = false;
    canGoForward = false;
    shots = [];
    urlInput.value = "";
    pageHostEl.textContent = "Ready";
    placeholder.style.display = "";
    screenCanvas.style.display = "none";
    screenCanvas.style.opacity = "0";
    progressEl.classList.remove("active");
    typeBar.classList.remove("open");
    if (fallbackFrame) {
      fallbackFrame.remove();
      fallbackFrame = null;
    }
    setControlsEnabled(false);
    renderFilmstrip();
  }

  function openStudio() {
    lockFullViewportHeight();
    resetStudioState();
    view.classList.add("open");
    document.body.style.overflow = "hidden";
    scheduleBoundsSync();
    setTimeout(() => urlInput.focus(), 120);
  }

  function closeStudio() {
    typeBar.classList.remove("open");
    shotModal.classList.remove("open");
    saveModal.classList.remove("open");
    if (hasNative()) window.TurboStudio.close();
    if (fallbackFrame) {
      fallbackFrame.remove();
      fallbackFrame = null;
    }
    view.classList.remove("open");
    document.body.style.overflow = "";
    pageLoaded = false;
  }

  function navigateToUrl(raw) {
    const url = normalizeUrl(raw);
    if (!url) {
      showToast("Enter a valid URL (e.g. example.com)");
      return;
    }
    urlInput.blur();
    pageUrl = url;
    pageHostEl.textContent = hostLabel(url);
    placeholder.style.display = "none";
    progressEl.classList.add("active");
    pageLoaded = true;
    setControlsEnabled(true);

    if (hasNative()) {
      const r = phoneWrap.getBoundingClientRect();
      window.TurboStudio.open(
        url,
        r.left,
        r.top,
        Math.max(200, r.width),
        Math.max(300, r.height),
        window.innerWidth || 390
      );
      setTimeout(syncNativeBounds, 80);
    } else {
      // Browser fallback only (when previewing www/ outside Android APK)
      if (!fallbackFrame) {
        fallbackFrame = document.createElement("iframe");
        fallbackFrame.style.cssText =
          "position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:inherit;background:#fff;";
        fallbackFrame.setAttribute("referrerpolicy", "no-referrer");
        phoneWrap.appendChild(fallbackFrame);
      }
      fallbackFrame.src = url;
      setTimeout(() => progressEl.classList.remove("active"), 700);
    }
  }

  openBtn.addEventListener("click", openStudio);
  closeBtn.addEventListener("click", closeStudio);

  urlForm.addEventListener("submit", e => {
    e.preventDefault();
    navigateToUrl(urlInput.value);
  });

  backBtn.addEventListener("click", () => {
    if (hasNative()) window.TurboStudio.goBack();
  });

  fwdBtn.addEventListener("click", () => {
    if (hasNative()) window.TurboStudio.goForward();
  });

  reloadBtn.addEventListener("click", () => {
    if (hasNative()) {
      progressEl.classList.add("active");
      window.TurboStudio.reload();
    } else if (fallbackFrame && pageUrl) {
      fallbackFrame.src = pageUrl;
    }
  });

  typeToggleBtn.addEventListener("click", () => {
    typeBar.classList.toggle("open");
    if (typeBar.classList.contains("open")) {
      setTimeout(() => typeInput.focus(), 60);
    }
    scheduleBoundsSync();
  });

  typeBar.addEventListener("submit", e => {
    e.preventDefault();
    const txt = typeInput.value;
    if (!txt) return;
    if (hasNative()) {
      window.TurboStudio.injectText(txt);
      showToast("Sent to page");
    }
    typeInput.value = "";
    typeBar.classList.remove("open");
    scheduleBoundsSync();
  });

  shutterBtn.addEventListener("click", () => {
    if (!pageLoaded) return;
    flashShutter();
    if (hasNative()) {
      shutterBtn.disabled = true;
      window.TurboStudio.captureShot();
    } else {
      showToast("Screenshot capture runs inside the Android APK");
    }
  });

  // --- Shot Preview Modal ---
  function openShotModal(idx) {
    if (!shots.length) return;
    previewShotIdx = (idx + shots.length) % shots.length;
    const shot = shots[previewShotIdx];
    shotModalImg.src = shot.url;
    shotBadge.textContent = "#" + (previewShotIdx + 1) + " / " + shots.length;
    shotPrev.style.display = shots.length > 1 ? "grid" : "none";
    shotNext.style.display = shots.length > 1 ? "grid" : "none";
    setNativeVisible(false);
    shotModal.classList.add("open");
  }

  function closeShotModal() {
    shotModal.classList.remove("open");
    shotModalImg.src = "";
    setNativeVisible(true);
  }

  shotClose.addEventListener("click", closeShotModal);
  shotPrev.addEventListener("click", e => {
    e.stopPropagation();
    openShotModal(previewShotIdx - 1);
  });
  shotNext.addEventListener("click", e => {
    e.stopPropagation();
    openShotModal(previewShotIdx + 1);
  });
  shotModal.addEventListener("click", e => {
    if (e.target === shotModal) closeShotModal();
  });
  shotDelBtn.addEventListener("click", () => {
    if (!shots.length) return;
    shots.splice(previewShotIdx, 1);
    renderFilmstrip();
    if (!shots.length) {
      closeShotModal();
    } else {
      openShotModal(Math.min(previewShotIdx, shots.length - 1));
    }
  });

  // --- Save Modal (saves permanently to IndexedDB) ---
  function openSaveModal() {
    if (!shots.length) return;
    savePreview.innerHTML = "";
    shots.forEach((shot, i) => {
      const wrap = document.createElement("div");
      wrap.className = "studio-thumb";
      const img = document.createElement("img");
      img.src = shot.url;
      img.alt = "Shot " + (i + 1);
      const badge = document.createElement("span");
      badge.className = "studio-thumb-num";
      badge.textContent = String(i + 1);
      wrap.append(img, badge);
      savePreview.appendChild(wrap);
    });
    let defaultName = pageTitle ? pageTitle.split(/[|\\-–—·:]/)[0].trim() : "";
    if (!defaultName && pageUrl) {
      try {
        defaultName = new URL(pageUrl).hostname.replace(/^www\\./, "").split(".")[0];
      } catch {}
    }
    saveNameInput.value = (defaultName || "My App").slice(0, 48);
    setNativeVisible(false);
    saveModal.classList.add("open");
    setTimeout(() => saveNameInput.focus(), 60);
  }

  function closeSaveModal() {
    saveModal.classList.remove("open");
    setNativeVisible(true);
  }

  saveOpenBtn.addEventListener("click", openSaveModal);
  saveCloseBtn.addEventListener("click", closeSaveModal);
  saveCancelBtn.addEventListener("click", closeSaveModal);
  saveModal.addEventListener("click", e => {
    if (e.target === saveModal) closeSaveModal();
  });

  saveForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!shots.length) return;
    saveSubmitBtn.disabled = true;
    saveSubmitBtn.textContent = "Saving…";
    try {
      const hasPwa = saveTypeSelect.value === "PWA";
      const cat = saveCatSelect.value;
      const appName = saveNameInput.value.trim() || "My App";
      const targetUrl = (shots[0] && shots[0].pageUrl) || pageUrl;
      const rec = {
        id: "custom-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        name: appName,
        url: targetUrl,
        subtitle: cat + (hasPwa ? " · PWA" : " · Web App"),
        filterKey: hasPwa ? "PWA" : "SITE",
        icon: shots[0].url,
        color: "#01875f",
        shots: shots.map(s => s.url),
        createdAt: Date.now(),
      };
      await dbPut(rec);
      const newItem = recordToItem(rec);
      ITEMS.unshift(newItem);
      if (typeof render === "function") render();
      closeSaveModal();
      closeStudio();
      if (typeof openDetail === "function") openDetail(newItem);
      showToast(appName + " saved!");
    } catch {
      showToast("Save failed");
    } finally {
      saveSubmitBtn.disabled = false;
      saveSubmitBtn.textContent = "Save App";
    }
  });

  // Load saved custom apps on startup
  dbGetAll().then(rows => {
    if (!Array.isArray(rows) || !rows.length) return;
    rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const existing = new Set(ITEMS.map(x => x.id));
    rows.forEach(rec => {
      if (!rec || !rec.id || existing.has(rec.id)) return;
      ITEMS.unshift(recordToItem(rec));
      existing.add(rec.id);
    });
    if (typeof render === "function") render();
  });

  // Keep native WebView aligned on resize, orientation, and keyboard changes
  window.addEventListener("resize", () => {
    lockFullViewportHeight();
    scheduleBoundsSync();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleBoundsSync);
    window.visualViewport.addEventListener("scroll", scheduleBoundsSync);
  }
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(scheduleBoundsSync).observe(phoneWrap);
  }

  // Android hardware back button handling
  function handleBack(ev) {
    if (shotModal.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      closeShotModal();
      return true;
    }
    if (saveModal.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      closeSaveModal();
      return true;
    }
    if (typeBar.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      typeBar.classList.remove("open");
      scheduleBoundsSync();
      return true;
    }
    if (view.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (hasNative() && canGoBack && typeof window.TurboStudio.goBack === "function") {
        window.TurboStudio.goBack();
      } else {
        closeStudio();
      }
      return true;
    }
    const lb = document.getElementById("lightbox");
    if (lb && lb.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      const lbClose = document.getElementById("lightboxClose");
      if (lbClose) lbClose.click();
      return true;
    }
    const dv = document.getElementById("detailView");
    if (dv && dv.classList.contains("open")) {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (typeof goBackDetail === "function") {
        goBackDetail();
      } else {
        const dBack = document.getElementById("detailBackBtn");
        if (dBack) dBack.click();
      }
      return true;
    }
    return false;
  }

  // Called synchronously by Android MainActivity OnBackPressedCallback on every
  // swipe-from-edge back gesture and 3-button back tap.
  window.__handleTurboBack = handleBack;

  document.addEventListener("backbutton", handleBack, false);
  window.addEventListener("pageshow", () => {
    document.body.style.overflow = "";
    scheduleBoundsSync();
  });
  document.addEventListener("keydown", e => {
    if (shotModal.classList.contains("open")) {
      if (e.key === "Escape") closeShotModal();
      if (e.key === "ArrowLeft") openShotModal(previewShotIdx - 1);
      if (e.key === "ArrowRight") openShotModal(previewShotIdx + 1);
      return;
    }
    if (saveModal.classList.contains("open")) {
      if (e.key === "Escape") closeSaveModal();
      return;
    }
    if (e.key === "Escape" && view.classList.contains("open")) {
      closeStudio();
    }
  });
})();`;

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

  // Replace ONLY the backend Playwright initStudio() block inside www/index.html
  // so the exact original #studioView UI connects to our native Android TurboStudio bridge.
  const marker = '// ============================================================================\n// Interactive URL Screenshot Capture Studio Controller';
  const startIdx = out.indexOf(marker);
  const altStartIdx =
    startIdx >= 0 ? startIdx : out.indexOf('// Interactive URL Screenshot Capture Studio Controller');
  const scriptEndIdx = out.lastIndexOf('</script>');
  if (altStartIdx < 0 || scriptEndIdx < altStartIdx) {
    throw new Error('Could not locate initStudio() block in index.html');
  }
  out = out.slice(0, altStartIdx) + NATIVE_STUDIO_CONTROLLER + '\n' + out.slice(scriptEndIdx);

  out = out.replace('</head>', `${APK_PERF_CSS}\n</head>`);
  return out;
}

function patchPwaHtml(html) {
  let out = patchViewport(html);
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

  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  await fs.cp(IMAGES_SRC, path.join(OUT_DIR, 'assets', 'images'), { recursive: true });
  await fs.mkdir(path.join(OUT_DIR, 'data'), { recursive: true });
  await fs.copyFile(SITES_JSON, path.join(OUT_DIR, 'data', 'sites.json'));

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

    const homeRes = await fetch(`${BASE_URL}/`);
    if (!homeRes.ok) throw new Error(`Failed to fetch /: ${homeRes.status}`);
    const homeHtml = patchHomeHtml(await homeRes.text());
    await fs.writeFile(path.join(OUT_DIR, 'index.html'), homeHtml, 'utf8');

    const sitesRaw = await fs.readFile(SITES_JSON, 'utf8');
    const sites = JSON.parse(sitesRaw);
    const pwaIds = new Set(['p2pchat', 'sheryians']);
    for (const s of sites) {
      if (s && s.id && s.hasPwa) pwaIds.add(s.id);
    }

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

    if (!fsSync.existsSync(path.join(OUT_DIR, 'index.html'))) {
      throw new Error('www/index.html was not generated.');
    }

    console.log(`Done! Generated www/ with inlined sites + exact Studio UI + ${builtCount} static PWA pages.`);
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
