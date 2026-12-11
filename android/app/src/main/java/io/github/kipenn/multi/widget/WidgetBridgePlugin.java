package io.github.kipenn.multi.widget;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pont entre l'app (src/lib/native/widgets.ts) et les widgets Android */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    private static WidgetBridgePlugin instance;
    /** Action demandée par un widget au lancement (ex. « new-task »), en attente de l'app */
    private static String pendingAction;

    @Override
    public void load() {
        instance = this;
    }

    /** Appelé par MainActivity quand un widget ouvre l'app */
    public static void setPendingAction(String action) {
        if (action == null) return;
        pendingAction = action;
        if (instance != null) instance.notifyListeners("action", new JSObject().put("action", action), true);
    }

    /** Un widget a été touché pendant que l'app tourne : elle applique la file tout de suite */
    static void notifyQueue() {
        if (instance != null) instance.notifyListeners("queue", new JSObject());
    }

    @PluginMethod
    public void setSnapshot(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("json manquant");
            return;
        }
        WidgetStore.saveSnapshot(getContext(), json);
        WidgetStore.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takeQueue(PluginCall call) {
        try {
            call.resolve(new JSObject().put("items", new JSArray(WidgetStore.takeQueue(getContext()).toString())));
        } catch (Exception e) {
            call.resolve(new JSObject().put("items", new JSArray()));
        }
    }

    @PluginMethod
    public void consumeAction(PluginCall call) {
        JSObject res = new JSObject();
        res.put("action", pendingAction);
        pendingAction = null;
        call.resolve(res);
    }
}
