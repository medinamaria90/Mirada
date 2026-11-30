package com.dibulios.sfumato;

import android.app.Activity;
import android.net.Uri;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Imágenes grandes de los cuadros (img/w*.jpg, img/hd/, y los tamaños intermedios img/m/ e img/g/; ~900 MB): no van
 * dentro de la app. Cuando el WebView
 * pide una, se sirve de la caché del móvil; si no está, se baja de la web pública, se guarda y se sirve. Así la app
 * pesa poco y lo ya visto se ve sin conexión. El resto (código, datos, letras, atlas y miniaturas img/s/ e img/t/,
 * detalles del Cuadro del día img/dia/) va en la app y lo
 * sirve Capacitor como siempre.
 */
final class RemoteImageClient extends BridgeWebViewClient {

    static final String CACHE_DIR = "cuadros";
    private static final String TAG = "SfumatoImg";
    private static final String LOCAL_HOST = "localhost";
    private static final String REMOTE_BASE = "https://sfumato.dibulios.com";
    private static final Pattern IMAGE_PATH = Pattern.compile("^/img/(hd/|m/|g/)?w\\d+\\.jpg$");
    private static final String MIME = "image/jpeg";
    private static final long REFRESH_AFTER_MS = 30L * 24 * 60 * 60 * 1000; // una copia de más de 30 días se renueva si hay red
    private static final int CONNECT_TIMEOUT_MS = 10000;
    private static final int READ_TIMEOUT_MS = 30000;
    private static final int BUFFER = 64 * 1024;
    private static final String TMP_PREFIX = "img_"; // File.createTempFile pide al menos 3 caracteres
    private static final String TMP_SUFFIX = ".part";

    private final Bridge bridge;
    private final File dir;

    RemoteImageClient(Bridge bridge, File dir) {
        super(bridge);
        this.bridge = bridge;
        this.dir = dir;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        if (LOCAL_HOST.equals(url.getHost()) && "GET".equals(request.getMethod()) && path != null && IMAGE_PATH.matcher(path).matches()) {
            // Un fallo con una imagen nunca puede cerrar la app: se anota y la WebView sigue con la petición por su cuenta.
            try {
                return serve(path);
            } catch (RuntimeException e) {
                Log.w(TAG, "No se pudo servir " + path, e);
                return null;
            }
        }
        return super.shouldInterceptRequest(view, request);
    }

    // Si el sistema tumba el proceso que pinta la WebView (le falta memoria) o este se cae, Android cierra la app entera
    // salvo que alguien lo atienda: se rehace la pantalla, que vuelve a cargar la app con el progreso guardado.
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        if (super.onRenderProcessGone(view, detail)) return true;
        Log.w(TAG, "Se ha caído el proceso de la WebView (fallo: " + detail.didCrash() + "); se rehace la pantalla");
        Activity activity = bridge.getActivity();
        if (activity == null || activity.isFinishing()) return false;
        activity.recreate();
        return true;
    }

    // Se llama fuera del hilo principal (así lo hace el WebView), así que puede esperar a la red.
    private WebResourceResponse serve(String path) {
        File file = new File(dir, path.substring("/img/".length()).replace('/', '_'));
        boolean fresh = file.isFile() && System.currentTimeMillis() - file.lastModified() < REFRESH_AFTER_MS;
        if (!fresh && !download(REMOTE_BASE + path, file) && !file.isFile()) {
            return response(404, "Not Found", new ByteArrayInputStream(new byte[0]));
        }
        try {
            return response(200, "OK", new FileInputStream(file));
        } catch (IOException e) {
            Log.w(TAG, "No se puede leer " + file.getName(), e);
            return response(404, "Not Found", new ByteArrayInputStream(new byte[0]));
        }
    }

    // Baja a un archivo temporal y lo renombra al acabar: una descarga cortada nunca deja una imagen a medias.
    private boolean download(String remote, File target) {
        HttpURLConnection conn = null;
        File tmp = null;
        try {
            if (!dir.isDirectory() && !dir.mkdirs()) return false;
            conn = (HttpURLConnection) new URL(remote).openConnection();
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) return false;
            tmp = File.createTempFile(TMP_PREFIX, TMP_SUFFIX, dir);
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[BUFFER];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            return tmp.renameTo(target);
        } catch (IOException e) {
            Log.i(TAG, "Sin red para " + remote + ": " + e.getMessage());
            return false;
        } catch (RuntimeException e) {
            Log.w(TAG, "Fallo al bajar " + remote, e);
            return false;
        } finally {
            if (conn != null) conn.disconnect();
            if (tmp != null && tmp.exists() && !tmp.delete()) Log.w(TAG, "No se pudo borrar " + tmp.getName());
        }
    }

    private static WebResourceResponse response(int status, String reason, InputStream body) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        return new WebResourceResponse(MIME, null, status, reason, headers, body);
    }
}
