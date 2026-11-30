package com.dibulios.sfumato;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Las imágenes grandes de los cuadros no van en la app: se piden a la web y se guardan en el móvil.
        bridge.setWebViewClient(new RemoteImageClient(bridge, new File(getCacheDir(), RemoteImageClient.CACHE_DIR)));
    }
}
