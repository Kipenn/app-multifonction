package io.github.kipenn.multi.widget;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Données partagées entre l'app et les widgets.
 * - snapshot : état du jour des habitudes et tâches, envoyé par l'app (src/lib/native/widgets.ts)
 * - queue    : appuis faits sur les widgets, appliqués par l'app à son retour au premier plan
 * - widget_<id> : élément choisi pour chaque widget « clic rapide »
 */
public final class WidgetStore {
    private static final String PREFS = "multi_widgets";

    private WidgetStore() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static synchronized JSONObject snapshot(Context ctx) {
        try {
            JSONObject s = new JSONObject(prefs(ctx).getString("snapshot", "{}"));
            if (!s.has("items")) s.put("items", new JSONArray());
            // Nouveau jour : rien n'est encore fait
            if (!today().equals(s.optString("date"))) {
                JSONArray items = s.getJSONArray("items");
                for (int i = 0; i < items.length(); i++) {
                    JSONObject it = items.getJSONObject(i);
                    it.put("value", 0);
                    it.put("done", false);
                }
                s.put("date", today());
            }
            return s;
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public static synchronized void saveSnapshot(Context ctx, String json) {
        prefs(ctx).edit().putString("snapshot", json).apply();
    }

    public static JSONObject item(JSONObject snapshot, String key) {
        JSONArray items = snapshot.optJSONArray("items");
        if (items == null || key == null) return null;
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it != null && key.equals(it.optString("key"))) return it;
        }
        return null;
    }

    public static String widgetKey(Context ctx, int widgetId) {
        return prefs(ctx).getString("widget_" + widgetId, null);
    }

    /** Nom gardé au moment du choix, si l'élément disparaît ensuite */
    public static String widgetName(Context ctx, int widgetId) {
        return prefs(ctx).getString("widget_name_" + widgetId, "");
    }

    public static void setWidget(Context ctx, int widgetId, String key, String name) {
        prefs(ctx).edit().putString("widget_" + widgetId, key).putString("widget_name_" + widgetId, name).apply();
    }

    public static void removeWidget(Context ctx, int widgetId) {
        prefs(ctx).edit().remove("widget_" + widgetId).remove("widget_name_" + widgetId).apply();
    }

    /**
     * Appui sur un widget : met à jour l'instantané tout de suite (affichage)
     * et ajoute l'action à la file pour l'app.
     */
    public static synchronized boolean tap(Context ctx, String key) {
        try {
            JSONObject s = snapshot(ctx);
            JSONObject it = item(s, key);
            if (it == null) return false;
            String mode = it.optString("mode");
            JSONObject op = new JSONObject();
            op.put("key", key);
            op.put("date", s.optString("date"));
            if ("add".equals(mode)) {
                double step = it.optDouble("step", 1);
                double value = it.optDouble("value", 0) + step;
                double target = it.optDouble("target", 0);
                it.put("value", value);
                it.put("done", target > 0 && value >= target);
                op.put("op", "add");
                op.put("amount", step);
            } else {
                boolean done = !it.optBoolean("done", false);
                it.put("done", done);
                it.put("value", done ? 1 : 0);
                op.put("op", "set");
                op.put("done", done);
            }
            JSONArray queue = new JSONArray(prefs(ctx).getString("queue", "[]"));
            queue.put(op);
            prefs(ctx).edit().putString("snapshot", s.toString()).putString("queue", queue.toString()).apply();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Lit et vide la file */
    public static synchronized JSONArray takeQueue(Context ctx) {
        try {
            JSONArray q = new JSONArray(prefs(ctx).getString("queue", "[]"));
            prefs(ctx).edit().remove("queue").apply();
            return q;
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    /** Redessine tous les widgets « clic rapide » */
    public static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, QuickWidget.class));
        for (int id : ids) QuickWidget.render(ctx, mgr, id);
    }

    /** 1,25 / 8 / 1 000 à la française */
    public static String fmt(double v) {
        if (v == Math.rint(v) && Math.abs(v) < 1e12) {
            return String.format(Locale.FRANCE, "%,d", (long) v).replace(' ', ' ').replace(' ', ' ');
        }
        String s = String.format(Locale.FRANCE, "%.2f", v);
        s = s.replaceAll("0+$", "");
        return s.endsWith(",") ? s.substring(0, s.length() - 1) : s;
    }
}
