import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const manifestPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const stylesPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
const mainActivityDir = path.join(
  ROOT,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'turbohub',
  'app'
);

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  // Ensure hardware acceleration is explicitly enabled for 60/120fps WebView scrolling
  if (!manifest.includes('android:hardwareAccelerated=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:hardwareAccelerated="true"'
    );
  }

  // Ensure largeHeap is enabled for smooth instant image caching across 600+ bundled assets
  if (!manifest.includes('android:largeHeap=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:largeHeap="true"'
    );
  }

  // Ensure INTERNET permission is present for opening live sites & downloading APK links
  if (!manifest.includes('android.permission.INTERNET')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
    );
  }

  // Route Android 13-16 swipe-back gestures cleanly through OnBackPressedDispatcher
  if (!manifest.includes('android:enableOnBackInvokedCallback=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:enableOnBackInvokedCallback="false"'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Patched AndroidManifest.xml (hardwareAccelerated + largeHeap + INTERNET).');
} else {
  console.warn('AndroidManifest.xml not found; skipping manifest patch.');
}

// Write MainActivity.java with hardware WebView + external download handoff
// + native TurboStudio WebView overlay & PixelCopy screenshot capture bridge
const mainActivityPath = path.join(mainActivityDir, 'MainActivity.java');
if (fs.existsSync(mainActivityPath)) {
  const customMainActivity = `package com.turbohub.app;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.PixelCopy;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.ByteArrayOutputStream;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private WebView studioWebView = null;
    private String lastStudioUrl = "";
    private String lastStudioTitle = "";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private static final String MOBILE_UA =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Keep WebView cleanly below the Android status bar (prevents clock/icon overlap on Android 15+)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.WHITE);
        WindowInsetsControllerCompat insets =
            new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        insets.setAppearanceLightStatusBars(true);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setMediaPlaybackRequiresUserGesture(false);

            // Route APK / ZIP / MP4 downloads straight to the system browser/downloader
            webView.setDownloadListener(new DownloadListener() {
                @Override
                public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    } catch (Exception ignored) {
                    }
                }
            });

            // Expose native live browser + screenshot studio bridge for the APK Add flow
            webView.addJavascriptInterface(new TurboStudioBridge(), "TurboStudio");
        }

        // Handle Android swipe-back gesture & hardware back button step-by-step
        // instead of closing the entire app immediately.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final WebView mainWv = bridge != null ? bridge.getWebView() : null;
                if (mainWv == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                    return;
                }
                mainWv.evaluateJavascript(
                    "(function(){try{return typeof window.__handleTurboBack==='function'?Boolean(window.__handleTurboBack()):null;}catch(e){return null;}})();",
                    value -> {
                        if ("true".equals(value)) {
                            return;
                        }
                        if ("null".equals(value) && mainWv.canGoBack()) {
                            mainWv.goBack();
                            return;
                        }
                        setEnabled(false);
                        getOnBackPressedDispatcher().onBackPressed();
                        setEnabled(true);
                    }
                );
            }
        });
    }

    @Override
    public void onDestroy() {
        destroyStudioWebView();
        super.onDestroy();
    }

    private void evalMainJs(final String script) {
        mainHandler.post(() -> {
            if (bridge != null && bridge.getWebView() != null) {
                bridge.getWebView().evaluateJavascript(script, null);
            }
        });
    }

    private void notifyStudioState(int progress, boolean loading) {
        if (studioWebView == null) return;
        final String url = studioWebView.getUrl() != null ? studioWebView.getUrl() : lastStudioUrl;
        final String title = studioWebView.getTitle() != null ? studioWebView.getTitle() : lastStudioTitle;
        lastStudioUrl = url;
        lastStudioTitle = title;
        final boolean canBack = studioWebView.canGoBack();
        final boolean canFwd = studioWebView.canGoForward();

        String js = "window.__onNativeStudioState && window.__onNativeStudioState({"
            + "url:" + JSONObject.quote(url)
            + ",title:" + JSONObject.quote(title)
            + ",canGoBack:" + canBack
            + ",canGoForward:" + canFwd
            + ",progress:" + progress
            + ",loading:" + loading
            + "});";
        evalMainJs(js);
    }

    private void ensureStudioWebView() {
        if (studioWebView != null) return;
        FrameLayout root = findViewById(android.R.id.content);
        if (root == null) return;

        studioWebView = new WebView(this);
        studioWebView.setBackgroundColor(Color.WHITE);
        studioWebView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        studioWebView.setVerticalScrollBarEnabled(false);
        studioWebView.setHorizontalScrollBarEnabled(false);
        studioWebView.setFocusable(true);
        studioWebView.setFocusableInTouchMode(true);

        final float radiusPx = 12f * getResources().getDisplayMetrics().density;
        studioWebView.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radiusPx);
            }
        });
        studioWebView.setClipToOutline(true);

        WebSettings s = studioWebView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(MOBILE_UA);

        studioWebView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri != null && uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                lastStudioUrl = url != null ? url : "";
                notifyStudioState(15, true);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                lastStudioUrl = url != null ? url : "";
                notifyStudioState(100, false);
            }
        });

        studioWebView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                notifyStudioState(newProgress, newProgress < 100);
            }

            @Override
            public void onReceivedTitle(WebView view, String title) {
                if (title != null) {
                    lastStudioTitle = title;
                }
                notifyStudioState(view.getProgress(), view.getProgress() < 100);
            }
        });

        studioWebView.setVisibility(View.GONE);
        root.addView(studioWebView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
    }

    private void applyBounds(float cssLeft, float cssTop, float cssWidth, float cssHeight, float viewportWidth) {
        if (studioWebView == null || bridge == null || bridge.getWebView() == null) return;
        WebView mainWv = bridge.getWebView();
        int mainW = mainWv.getWidth();
        if (mainW <= 0 || viewportWidth <= 0f) return;

        float scale = (float) mainW / viewportWidth;
        int[] mainLoc = new int[2];
        mainWv.getLocationInWindow(mainLoc);

        FrameLayout root = findViewById(android.R.id.content);
        int[] rootLoc = new int[2];
        if (root != null) root.getLocationInWindow(rootLoc);

        int insetPx = Math.max(1, Math.round(1.5f * getResources().getDisplayMetrics().density));
        int leftPx = (mainLoc[0] - rootLoc[0]) + Math.round(cssLeft * scale) + insetPx;
        int topPx = (mainLoc[1] - rootLoc[1]) + Math.round(cssTop * scale) + insetPx;
        int widthPx = Math.max(100, Math.round(cssWidth * scale) - insetPx * 2);
        int heightPx = Math.max(120, Math.round(cssHeight * scale) - insetPx * 2);

        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) studioWebView.getLayoutParams();
        lp.leftMargin = leftPx;
        lp.topMargin = topPx;
        lp.width = widthPx;
        lp.height = heightPx;
        studioWebView.setLayoutParams(lp);
    }

    private void destroyStudioWebView() {
        if (studioWebView != null) {
            ViewGroup parent = (ViewGroup) studioWebView.getParent();
            if (parent != null) parent.removeView(studioWebView);
            studioWebView.stopLoading();
            studioWebView.loadUrl("about:blank");
            studioWebView.destroy();
            studioWebView = null;
        }
    }

    private void encodeAndSendShot(final Bitmap rawBmp) {
        new Thread(() -> {
            try {
                int w = rawBmp.getWidth();
                int h = rawBmp.getHeight();
                int maxW = 720;
                Bitmap outBmp = rawBmp;
                if (w > maxW) {
                    int targetH = Math.max(1, Math.round((float) h * maxW / w));
                    outBmp = Bitmap.createScaledBitmap(rawBmp, maxW, targetH, true);
                }
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                outBmp.compress(Bitmap.CompressFormat.JPEG, 82, bos);
                String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                String dataUrl = "data:image/jpeg;base64," + b64;
                if (outBmp != rawBmp) outBmp.recycle();
                rawBmp.recycle();

                String js = "window.__onNativeStudioShot && window.__onNativeStudioShot("
                    + JSONObject.quote(dataUrl) + ","
                    + JSONObject.quote(lastStudioUrl) + ","
                    + JSONObject.quote(lastStudioTitle) + ");";
                evalMainJs(js);
            } catch (Exception e) {
                rawBmp.recycle();
                evalMainJs("window.__onNativeStudioShotError && window.__onNativeStudioShotError("
                    + JSONObject.quote("Capture failed") + ");");
            }
        }).start();
    }

    private void fallbackDrawShot() {
        if (studioWebView == null || studioWebView.getWidth() <= 0 || studioWebView.getHeight() <= 0) {
            evalMainJs("window.__onNativeStudioShotError && window.__onNativeStudioShotError('Screen not ready');");
            return;
        }
        try {
            Bitmap bmp = Bitmap.createBitmap(studioWebView.getWidth(), studioWebView.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            canvas.drawColor(Color.WHITE);
            studioWebView.draw(canvas);
            encodeAndSendShot(bmp);
        } catch (Exception e) {
            evalMainJs("window.__onNativeStudioShotError && window.__onNativeStudioShotError('Capture failed');");
        }
    }

    private class TurboStudioBridge {
        @JavascriptInterface
        public void open(final String url, final float left, final float top, final float width, final float height, final float viewportW) {
            mainHandler.post(() -> {
                ensureStudioWebView();
                if (studioWebView == null) return;
                applyBounds(left, top, width, height, viewportW);
                studioWebView.setVisibility(View.VISIBLE);
                studioWebView.bringToFront();
                lastStudioUrl = url;
                studioWebView.loadUrl(url);
            });
        }

        @JavascriptInterface
        public void setBounds(final float left, final float top, final float width, final float height, final float viewportW) {
            mainHandler.post(() -> applyBounds(left, top, width, height, viewportW));
        }

        @JavascriptInterface
        public void setVisible(final boolean visible) {
            mainHandler.post(() -> {
                if (studioWebView != null) {
                    studioWebView.setVisibility(visible ? View.VISIBLE : View.GONE);
                    if (visible) studioWebView.bringToFront();
                }
            });
        }

        @JavascriptInterface
        public void goBack() {
            mainHandler.post(() -> {
                if (studioWebView != null && studioWebView.canGoBack()) {
                    studioWebView.goBack();
                }
            });
        }

        @JavascriptInterface
        public void goForward() {
            mainHandler.post(() -> {
                if (studioWebView != null && studioWebView.canGoForward()) {
                    studioWebView.goForward();
                }
            });
        }

        @JavascriptInterface
        public void reload() {
            mainHandler.post(() -> {
                if (studioWebView != null) {
                    studioWebView.reload();
                }
            });
        }

        @JavascriptInterface
        public void injectText(final String text) {
            mainHandler.post(() -> {
                if (studioWebView == null) return;
                String safe = JSONObject.quote(text != null ? text : "");
                String js = "(function(v){var el=document.activeElement;"
                    + "if(el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.isContentEditable)){"
                    + "if(el.isContentEditable){el.textContent=v;}else{"
                    + "var s=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');"
                    + "if(s&&s.set){s.set.call(el,v);}else{el.value=v;}"
                    + "el.dispatchEvent(new Event('input',{bubbles:true}));"
                    + "el.dispatchEvent(new Event('change',{bubbles:true}));"
                    + "}}})(" + safe + ");";
                studioWebView.evaluateJavascript(js, null);
            });
        }

        @JavascriptInterface
        public void captureShot() {
            mainHandler.post(() -> {
                if (studioWebView == null || studioWebView.getVisibility() != View.VISIBLE
                        || studioWebView.getWidth() <= 0 || studioWebView.getHeight() <= 0) {
                    evalMainJs("window.__onNativeStudioShotError && window.__onNativeStudioShotError('Open a website first');");
                    return;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    int[] loc = new int[2];
                    studioWebView.getLocationInWindow(loc);
                    View decor = getWindow().getDecorView();
                    int maxWinW = decor != null ? decor.getWidth() : loc[0] + studioWebView.getWidth();
                    int maxWinH = decor != null ? decor.getHeight() : loc[1] + studioWebView.getHeight();
                    int left = Math.max(0, loc[0]);
                    int top = Math.max(0, loc[1]);
                    int right = Math.min(maxWinW, loc[0] + studioWebView.getWidth());
                    int bottom = Math.min(maxWinH, loc[1] + studioWebView.getHeight());
                    int w = right - left;
                    int h = bottom - top;
                    if (w <= 0 || h <= 0) {
                        fallbackDrawShot();
                        return;
                    }
                    Rect rect = new Rect(left, top, right, bottom);
                    Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                    try {
                        PixelCopy.request(getWindow(), rect, bmp, copyResult -> {
                            if (copyResult == PixelCopy.SUCCESS) {
                                encodeAndSendShot(bmp);
                            } else {
                                bmp.recycle();
                                fallbackDrawShot();
                            }
                        }, mainHandler);
                    } catch (Exception e) {
                        bmp.recycle();
                        fallbackDrawShot();
                    }
                } else {
                    fallbackDrawShot();
                }
            });
        }

        @JavascriptInterface
        public void close() {
            mainHandler.post(() -> {
                lastStudioUrl = "";
                lastStudioTitle = "";
                destroyStudioWebView();
            });
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, customMainActivity, 'utf8');
  console.log('Patched MainActivity.java (hardware WebView + download handoff + TurboStudio native capture bridge).');
}

// Clean white splash background & status bar matching TurboHub light theme
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:statusBarColor')) {
    styles = styles.replace(
      /(<style name="AppTheme"[^>]*>[\s\S]*?)(\s*<\/style>)/,
      '$1\n        <item name="android:statusBarColor">#ffffff</item>\n        <item name="android:windowLightStatusBar">true</item>$2'
    );
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBar"[^>]*>[\s\S]*?)(\s*<\/style>)/,
      '$1\n        <item name="android:statusBarColor">#ffffff</item>\n        <item name="android:windowLightStatusBar">true</item>$2'
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('Patched styles.xml (light status bar).');
  }
}
