package com.dibulios.sfumato;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Actualizaciones dentro de la app (Google Play In-App Updates). «check» dice si Play tiene una versión más nueva;
 * «update» abre la pantalla de Play que la descarga e instala. Fuera de Play (APK de prueba) no hay nada que ofrecer:
 * «check» responde available=false.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private AppUpdateManager manager;
    private AppUpdateInfo lastInfo;

    @Override
    public void load() {
        manager = AppUpdateManagerFactory.create(getContext());
    }

    @PluginMethod
    public void check(PluginCall call) {
        manager.getAppUpdateInfo()
            .addOnSuccessListener(info -> {
                lastInfo = info;
                int availability = info.updateAvailability();
                boolean available = (availability == UpdateAvailability.UPDATE_AVAILABLE
                        || availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS)
                    && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE);
                JSObject res = new JSObject();
                res.put("available", available);
                call.resolve(res);
            })
            .addOnFailureListener(err -> {
                JSObject res = new JSObject();
                res.put("available", false);
                res.put("reason", err.getMessage());
                call.resolve(res);
            });
    }

    @PluginMethod
    public void update(PluginCall call) {
        if (lastInfo == null) {
            call.reject("Sin versión nueva comprobada");
            return;
        }
        manager.startUpdateFlow(lastInfo, getActivity(), AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE))
            .addOnSuccessListener(code -> {
                JSObject res = new JSObject();
                res.put("started", code == Activity.RESULT_OK);
                call.resolve(res);
            })
            .addOnFailureListener(err -> call.reject(err.getMessage()));
    }
}
