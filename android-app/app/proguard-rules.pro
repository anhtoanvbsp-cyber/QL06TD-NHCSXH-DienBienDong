# Keep WebView JS bridge methods
-keepclassmembers class vn.vbsp.dienbien.ql06td.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
