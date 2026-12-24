package vn.vbsp.dienbien.ql06td;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private static final String APP_URL = "https://anhtoanvbsp-cyber.github.io/QL06TD-NHCSXH-DienBienDong/";

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout offlineOverlay;

    private ValueCallback<Uri[]> pendingFilePathCallback;
    private Uri pendingCameraPhotoUri;
    private WebChromeClient.FileChooserParams pendingChooserParams;
    private PermissionRequest pendingWebPermissionRequest;
    private long lastBackPressMs = 0L;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                if (pendingFilePathCallback == null) return;
                Uri[] results = null;
                if (result.getResultCode() == Activity.RESULT_OK) {
                    Intent data = result.getData();
                    if (data != null && (data.getData() != null || data.getClipData() != null)) {
                        if (data.getClipData() != null) {
                            ClipData clip = data.getClipData();
                            int count = clip.getItemCount();
                            results = new Uri[count];
                            for (int i = 0; i < count; i++) {
                                results[i] = clip.getItemAt(i).getUri();
                            }
                        } else if (data.getData() != null) {
                            results = new Uri[]{data.getData()};
                        }
                    } else if (pendingCameraPhotoUri != null) {
                        results = new Uri[]{pendingCameraPhotoUri};
                    }
                }
                pendingFilePathCallback.onReceiveValue(results);
                pendingFilePathCallback = null;
                pendingCameraPhotoUri = null;
            });

    private final ActivityResultLauncher<String> cameraPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                if (pendingWebPermissionRequest != null) {
                    if (granted) {
                        pendingWebPermissionRequest.grant(pendingWebPermissionRequest.getResources());
                    } else {
                        pendingWebPermissionRequest.deny();
                    }
                    pendingWebPermissionRequest = null;
                }
                if (pendingFilePathCallback != null) {
                    launchFileAndCameraChooser(pendingChooserParams, granted);
                    pendingChooserParams = null;
                }
            });

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        progressBar = findViewById(R.id.progressBar);
        offlineOverlay = findViewById(R.id.offlineOverlay);
        Button btnRetry = findViewById(R.id.btnRetry);

        btnRetry.setOnClickListener(v -> {
            offlineOverlay.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            if (webView.getUrl() == null || webView.getUrl().isEmpty() || webView.getUrl().startsWith("about:")) {
                webView.loadUrl(APP_URL);
            } else {
                webView.reload();
            }
        });

        setupWebView();
        setupBackNavigation();

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_URL);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " QL06TD-Android-App/1.0");

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
                offlineOverlay.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                injectAndroidHooks();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    progressBar.setVisibility(View.GONE);
                    offlineOverlay.setVisibility(View.VISIBLE);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
                if (scheme.equals("tel") || scheme.equals("mailto") || scheme.equals("sms") || scheme.equals("zalo")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress < 100 ? View.VISIBLE : View.GONE);
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean needsCamera = false;
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                            needsCamera = true;
                            break;
                        }
                    }
                    if (needsCamera && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                            != PackageManager.PERMISSION_GRANTED) {
                        pendingWebPermissionRequest = request;
                        cameraPermissionLauncher.launch(Manifest.permission.CAMERA);
                    } else {
                        request.grant(request.getResources());
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (pendingFilePathCallback != null) {
                    pendingFilePathCallback.onReceiveValue(null);
                }
                pendingFilePathCallback = filePathCallback;
                pendingChooserParams = fileChooserParams;

                boolean hasCameraPerm = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                        == PackageManager.PERMISSION_GRANTED;
                if (!hasCameraPerm) {
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA);
                } else {
                    launchFileAndCameraChooser(fileChooserParams, true);
                }
                return true;
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    triggerBlobDownloadViaJs(url, fileName, mimetype);
                    return;
                }
                try {
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    req.setMimeType(mimetype);
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null) req.addRequestHeader("cookie", cookies);
                    req.addRequestHeader("User-Agent", userAgent);
                    req.setTitle(fileName);
                    req.setDescription("Đang tải tệp từ Quản lý 06/TD...");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                    DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(req);
                        Toast.makeText(MainActivity.this, "Đang tải về: " + fileName, Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Không tải được tệp: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            }
        });
    }

    private void launchFileAndCameraChooser(WebChromeClient.FileChooserParams params, boolean includeCamera) {
        List<Intent> extraIntents = new ArrayList<>();
        pendingCameraPhotoUri = null;

        boolean wantsImage = true;
        if (params != null && params.getAcceptTypes() != null && params.getAcceptTypes().length > 0) {
            boolean anyImageOrWildcard = false;
            for (String t : params.getAcceptTypes()) {
                if (t == null || t.isEmpty() || t.contains("image") || t.equals("*/*")) {
                    anyImageOrWildcard = true;
                    break;
                }
            }
            wantsImage = anyImageOrWildcard;
        }

        if (includeCamera && wantsImage) {
            try {
                File camDir = new File(getCacheDir(), "camera");
                if (!camDir.exists()) camDir.mkdirs();
                String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
                File photoFile = File.createTempFile("06TD_" + stamp + "_", ".jpg", camDir);
                pendingCameraPhotoUri = FileProvider.getUriForFile(
                        this, getPackageName() + ".fileprovider", photoFile);

                Intent takePhotoIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                takePhotoIntent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraPhotoUri);
                takePhotoIntent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                extraIntents.add(takePhotoIntent);
            } catch (Exception ignored) {
                pendingCameraPhotoUri = null;
            }
        }

        Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
        contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
        contentIntent.setType("*/*");
        if (params != null && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
            contentIntent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        }

        Intent chooser = Intent.createChooser(contentIntent, "Chụp ảnh hoặc chọn tệp chữ ký");
        if (!extraIntents.isEmpty()) {
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents.toArray(new Intent[0]));
        }

        try {
            fileChooserLauncher.launch(chooser);
        } catch (Exception e) {
            if (pendingFilePathCallback != null) {
                pendingFilePathCallback.onReceiveValue(null);
                pendingFilePathCallback = null;
            }
            Toast.makeText(this, "Không mở được camera/chọn tệp.", Toast.LENGTH_SHORT).show();
        }
    }

    private void injectAndroidHooks() {
        String js = "(function(){"
                + "if(window.__ql06tdAndroidHooked) return;"
                + "window.__ql06tdAndroidHooked = true;"
                + "window.print = function(){ if(window.AndroidBridge && window.AndroidBridge.printPage){ window.AndroidBridge.printPage(); } };"
                + "document.addEventListener('click', function(ev){"
                + "  var a = ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;"
                + "  if(!a || !a.href) return;"
                + "  if(a.href.indexOf('blob:') === 0 || a.href.indexOf('data:') === 0){"
                + "    ev.preventDefault();"
                + "    var fn = a.getAttribute('download') || 'QL06TD_Export.xls';"
                + "    fetch(a.href).then(function(r){ return r.blob(); }).then(function(b){"
                + "      var rd = new FileReader();"
                + "      rd.onloadend = function(){"
                + "        var res = String(rd.result || '');"
                + "        var comma = res.indexOf(',');"
                + "        var b64 = comma >= 0 ? res.slice(comma + 1) : res;"
                + "        if(window.AndroidBridge && window.AndroidBridge.saveBase64File){"
                + "          window.AndroidBridge.saveBase64File(fn, b.type || 'application/octet-stream', b64);"
                + "        }"
                + "      };"
                + "      rd.readAsDataURL(b);"
                + "    }).catch(function(){});"
                + "  }"
                + "}, true);"
                + "})();";
        webView.evaluateJavascript(js, null);
    }

    private void triggerBlobDownloadViaJs(String url, String fileName, String mimeType) {
        String safeUrl = url.replace("'", "\\'");
        String safeName = (fileName == null || fileName.isEmpty() ? "QL06TD_File" : fileName).replace("'", "\\'");
        String safeMime = (mimeType == null || mimeType.isEmpty() ? "application/octet-stream" : mimeType).replace("'", "\\'");
        String js = "(function(){"
                + "fetch('" + safeUrl + "').then(function(r){ return r.blob(); }).then(function(b){"
                + "  var rd = new FileReader();"
                + "  rd.onloadend = function(){"
                + "    var res = String(rd.result || '');"
                + "    var c = res.indexOf(',');"
                + "    var b64 = c >= 0 ? res.slice(c + 1) : res;"
                + "    window.AndroidBridge.saveBase64File('" + safeName + "', b.type || '" + safeMime + "', b64);"
                + "  };"
                + "  rd.readAsDataURL(b);"
                + "});"
                + "})();";
        webView.evaluateJavascript(js, null);
    }

    private void setupBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                    return;
                }
                long now = System.currentTimeMillis();
                if (now - lastBackPressMs < 2000L) {
                    finish();
                } else {
                    lastBackPressMs = now;
                    Toast.makeText(MainActivity.this, "Bấm Quay lại lần nữa để thoát Quản lý 06/TD", Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    public class AndroidBridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                try {
                    PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (printManager == null) return;
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter("Mau_06TD_NHCSXH");
                    printManager.print("Mau_06TD_NHCSXH", adapter, new PrintAttributes.Builder().build());
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Không mở được trình in: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void printHtml(String htmlContent, String jobName) {
            runOnUiThread(() -> {
                try {
                    WebView printWebView = new WebView(MainActivity.this);
                    printWebView.getSettings().setJavaScriptEnabled(false);
                    String safeJob = (jobName == null || jobName.trim().isEmpty()) ? "Phieu_Giao_Nhan_06TD" : jobName.trim();
                    printWebView.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeJob);
                                    PrintAttributes attrs = new PrintAttributes.Builder()
                                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape())
                                            .build();
                                    printManager.print(safeJob, adapter, attrs);
                                }
                            } catch (Exception e) {
                                Toast.makeText(MainActivity.this, "Không mở được trình in: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                            }
                        }
                    });
                    printWebView.loadDataWithBaseURL(null, htmlContent, "text/html", "UTF-8", null);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Lỗi in phiếu giao nhận: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void saveBase64File(String fileName, String mimeType, String base64Data) {
            runOnUiThread(() -> {
                try {
                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                    String cleanName = (fileName == null || fileName.trim().isEmpty())
                            ? "QL06TD_Export_" + System.currentTimeMillis()
                            : fileName.replaceAll("[\\\\/:*?\"<>|]", "_");

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Downloads.DISPLAY_NAME, cleanName);
                        values.put(MediaStore.Downloads.MIME_TYPE,
                                (mimeType == null || mimeType.isEmpty()) ? "application/octet-stream" : mimeType);
                        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/QL06TD");
                        ContentResolver resolver = getContentResolver();
                        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri != null) {
                            try (OutputStream os = resolver.openOutputStream(uri)) {
                                if (os != null) os.write(bytes);
                            }
                        }
                    } else {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(
                                Environment.DIRECTORY_DOWNLOADS), "QL06TD");
                        if (!dir.exists()) dir.mkdirs();
                        File out = new File(dir, cleanName);
                        try (FileOutputStream fos = new FileOutputStream(out)) {
                            fos.write(bytes);
                        }
                    }
                    Toast.makeText(MainActivity.this, "Đã lưu tệp vào Thư mục Tải xuống/QL06TD: " + cleanName,
                            Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Lỗi lưu tệp: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
