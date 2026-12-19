package it.liguorisoftworks.nexusedison;

// Nexus · Formato Edison — schermo intero su Android (v0.9.2).
// Il gioco occupa tutto lo schermo: anche la zona dei tasti di navigazione e quella del foro della
// fotocamera. Le barre di sistema restano nascoste e ricompaiono solo scorrendo dal bordo.
// Lo spazio occupato dal foro della fotocamera viene passato al gioco (variabili CSS --nx-cut-*),
// così i pulsanti in alto non finiscono sotto la fotocamera.
// v0.9.3: lo zoom del testo della WebView resta al 100% anche se nelle impostazioni di Android il carattere è
// più piccolo o più grande. Altrimenti i testi scritti dal gioco (ATK/DEF, tipo, effetto) cambiano dimensione
// rispetto alla cornice delle carte, dove "ATK/" e "DEF/" sono parte dell'immagine.

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import java.util.Locale;

public class MainActivity extends BridgeActivity {

    private float cutTop = 0f, cutBottom = 0f, cutLeft = 0f, cutRight = 0f;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // registrato prima che il ponte carichi il gioco, così non si perde il primo caricamento
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(getWindow().getDecorView());
                if (insets != null) readCutout(insets);
                sendCutout();
            }
        });
        super.onCreate(savedInstanceState);
        fixTextZoom();
        fullScreen();
        View decor = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decor, (v, insets) -> {
            readCutout(insets);
            sendCutout();
            return ViewCompat.onApplyWindowInsets(v, insets);
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        fixTextZoom();
        fullScreen();
        sendCutout();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) fullScreen();
    }

    private void fullScreen() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.hide(WindowInsetsCompat.Type.systemBars());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }

    private void fixTextZoom() {
        if (getBridge() == null) return;
        WebView wv = getBridge().getWebView();
        if (wv != null) wv.getSettings().setTextZoom(100);
    }

    private void readCutout(WindowInsetsCompat insets) {
        Insets cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
        float d = getResources().getDisplayMetrics().density;
        cutTop = cut.top / d;
        cutBottom = cut.bottom / d;
        cutLeft = cut.left / d;
        cutRight = cut.right / d;
    }

    private void sendCutout() {
        if (getBridge() == null) return;
        final WebView wv = getBridge().getWebView();
        if (wv == null) return;
        final String js = String.format(Locale.US,
            "(function(s){s.setProperty('--nx-cut-t','%.1fpx');s.setProperty('--nx-cut-b','%.1fpx');"
                + "s.setProperty('--nx-cut-l','%.1fpx');s.setProperty('--nx-cut-r','%.1fpx');})(document.documentElement.style);",
            cutTop, cutBottom, cutLeft, cutRight);
        wv.post(() -> wv.evaluateJavascript(js, null));
    }
}
