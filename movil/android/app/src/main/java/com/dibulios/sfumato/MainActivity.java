package com.dibulios.sfumato;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        // Las imágenes grandes de los cuadros no van en la app: se piden a la web y se guardan en el móvil.
        bridge.setWebViewClient(new RemoteImageClient(bridge, new File(getCacheDir(), RemoteImageClient.CACHE_DIR)));
        // La música de la pantalla suena al abrir la app, sin esperar a un toque (la web sigue esperando al primero).
        bridge.getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
    }
}
