package io.github.kipenn.multi.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import io.github.kipenn.multi.R;

/**
 * Widget 1×1 « clic rapide » : une habitude ou une tâche choisie à la pose.
 * Un appui valide (case à cocher, tâche) ou ajoute un pas (quantité), sans ouvrir l'app.
 */
public class QuickWidget extends AppWidgetProvider {
    static final String ACTION_TAP = "io.github.kipenn.multi.WIDGET_TAP";
    private static final int BG = 0xFF1C1A18;

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) render(ctx, mgr, id);
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        for (int id : ids) WidgetStore.removeWidget(ctx, id);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (!ACTION_TAP.equals(intent.getAction())) return;
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        String key = WidgetStore.widgetKey(ctx, id);
        if (WidgetStore.tap(ctx, key)) {
            buzz(ctx);
            WidgetStore.refreshAll(ctx);
            WidgetBridgePlugin.notifyQueue();
        } else {
            // Élément introuvable : on ouvre l'app pour qu'elle renvoie l'état du jour
            Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (open != null) {
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(open);
            }
        }
    }

    static void render(Context ctx, AppWidgetManager mgr, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_quick);
        String key = WidgetStore.widgetKey(ctx, id);
        JSONObject it = WidgetStore.item(WidgetStore.snapshot(ctx), key);

        String name = it != null ? it.optString("name") : WidgetStore.widgetName(ctx, id);
        if (key == null) name = "Choisir";
        int color = parse(it != null ? it.optString("color") : null);
        boolean done = it != null && it.optBoolean("done", false);
        String big;
        String unit = "";
        if (it == null) {
            big = "–";
        } else if ("add".equals(it.optString("mode"))) {
            double value = it.optDouble("value", 0);
            double target = it.optDouble("target", 0);
            big = target > 0 ? WidgetStore.fmt(value) + "/" + WidgetStore.fmt(target) : "+" + WidgetStore.fmt(it.optDouble("step", 1));
            unit = target > 0 ? it.optString("unit") : WidgetStore.fmt(value) + " " + it.optString("unit");
        } else {
            big = done ? "✓" : "○";
        }

        v.setTextViewText(R.id.w_value, big);
        v.setTextColor(R.id.w_value, done ? color : 0xFFEFE9DE);
        v.setTextViewText(R.id.w_unit, unit);
        v.setViewVisibility(R.id.w_unit, unit.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.w_name, name);
        v.setInt(R.id.w_bg, "setColorFilter", done ? blend(color, BG, 0.28f) : BG);
        v.setInt(R.id.w_bar, "setColorFilter", color);
        v.setViewVisibility(R.id.w_bar, it != null ? View.VISIBLE : View.INVISIBLE);

        Intent tap = new Intent(ctx, QuickWidget.class).setAction(ACTION_TAP).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getBroadcast(ctx, id, tap, flags));
        mgr.updateAppWidget(id, v);
    }

    private static int parse(String c) {
        try {
            return c != null && !c.isEmpty() ? Color.parseColor(c) : 0xFFD6A04A;
        } catch (Exception e) {
            return 0xFFD6A04A;
        }
    }

    private static int blend(int a, int b, float t) {
        int r = (int) (Color.red(a) * t + Color.red(b) * (1 - t));
        int g = (int) (Color.green(a) * t + Color.green(b) * (1 - t));
        int bl = (int) (Color.blue(a) * t + Color.blue(b) * (1 - t));
        return Color.rgb(r, g, bl);
    }

    private static void buzz(Context ctx) {
        try {
            Vibrator vib = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            if (vib == null) return;
            if (Build.VERSION.SDK_INT >= 26) vib.vibrate(VibrationEffect.createOneShot(25, VibrationEffect.DEFAULT_AMPLITUDE));
            else vib.vibrate(25);
        } catch (Exception ignored) {
        }
    }
}
