package com.codeorbit.studio;
import android.app.*;
import android.content.*;
import android.hardware.biometrics.*;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.webkit.*;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

public class MainActivity extends Activity {
  private WebView w;
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().setStatusBarColor(0xFF0A6FE0);
    w = new WebView(this);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowUniversalAccessFromFileURLs(true);
    w.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
        if (!q.isForMainFrame() || !"https".equals(q.getUrl().getScheme())) return false;
        startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl()));
        return true;
      }
    });
    w.setWebChromeClient(new WebChromeClient() {
      // prompt() is blocked in the sandboxed preview frames, so only the app page reaches the vault
      @Override public boolean onJsPrompt(WebView v, String url, String msg, String def, JsPromptResult res) {
        if (!url.startsWith("file:///android_asset/") || !msg.startsWith("vault:")) return false;
        try {
          SharedPreferences p = getSharedPreferences("vault", 0);
          if (msg.equals("vault:set")) {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            p.edit().putString("iv", Base64.encodeToString(c.getIV(), 0)).putString("data", Base64.encodeToString(c.doFinal(def.getBytes("UTF-8")), 0)).apply();
            res.confirm("ok");
          } else if (p.contains("data")) {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p.getString("iv", ""), 0)));
            res.confirm(new String(c.doFinal(Base64.decode(p.getString("data", ""), 0)), "UTF-8"));
          } else res.confirm("{}");
        } catch (Exception e) { res.cancel(); }
        return true;
      }
    });
    setContentView(w);
    unlock();
  }
  private SecretKey key() throws Exception {
    KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null);
    if (k.containsAlias("co")) return (SecretKey) k.getKey("co", null);
    KeyGenerator g = KeyGenerator.getInstance("AES", "AndroidKeyStore");
    g.init(new KeyGenParameterSpec.Builder("co", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
    return g.generateKey();
  }
  private void open() { w.loadUrl("file:///android_asset/index.html"); }
  private void unlock() {
    KeyguardManager k = getSystemService(KeyguardManager.class);
    if (!k.isDeviceSecure()) { open(); return; }
    if (Build.VERSION.SDK_INT >= 30) {
      new BiometricPrompt.Builder(this).setTitle("Unlock CodeOrbit Studio")
        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
        .build().authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
          @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { open(); }
          @Override public void onAuthenticationError(int code, CharSequence m) { finish(); }
        });
    } else startActivityForResult(k.createConfirmDeviceCredentialIntent("CodeOrbit Studio", null), 1);
  }
  @Override protected void onActivityResult(int q, int r, Intent d) { if (r == RESULT_OK) open(); else finish(); }
  @Override public void onBackPressed() {
    w.evaluateJavascript("back()", r -> { if (!"true".equals(r)) finish(); });
  }
}
