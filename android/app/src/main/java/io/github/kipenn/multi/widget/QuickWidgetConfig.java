package io.github.kipenn.multi.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Choix de l'habitude ou de la tâche d'un widget « clic rapide » (à la pose, ou par appui long → Réglages) */
public class QuickWidgetConfig extends Activity {
    private static final int BG = 0xFF161513;
    private static final int TEXT = 0xFFEFE9DE;
    private static final int TEXT2 = 0xFFAAA398;

    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setResult(RESULT_CANCELED);
        Bundle extras = getIntent().getExtras();
        if (extras != null) widgetId = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }

        JSONArray items = WidgetStore.snapshot(this).optJSONArray("items");
        final List<JSONObject> list = new ArrayList<>();
        if (items != null) for (int i = 0; i < items.length(); i++) list.add(items.optJSONObject(i));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        int pad = dp(20);
        root.setPadding(pad, dp(28), pad, pad);

        TextView title = text("Clic rapide", 22, TEXT);
        root.addView(title);
        TextView hint = text(list.isEmpty()
            ? "Ouvre l’app Multi une fois pour que tes habitudes et tâches apparaissent ici."
            : "Choisis l’habitude ou la tâche. Un appui sur le widget la valide, ou ajoute un pas pour une quantité.", 14, TEXT2);
        hint.setPadding(0, dp(6), 0, dp(16));
        root.addView(hint);

        ListView lv = new ListView(this);
        lv.setDivider(null);
        lv.setAdapter(new ArrayAdapter<JSONObject>(this, 0, list) {
            @Override
            public View getView(int pos, View convert, ViewGroup parent) {
                JSONObject it = getItem(pos);
                LinearLayout row = new LinearLayout(getContext());
                row.setOrientation(LinearLayout.VERTICAL);
                row.setPadding(0, dp(12), 0, dp(12));
                TextView name = text(it.optString("name"), 17, TEXT);
                TextView sub = text(it.optString("sub"), 13, TEXT2);
                row.addView(name);
                row.addView(sub);
                return row;
            }
        });
        lv.setOnItemClickListener((parent, view, pos, id) -> choose(list.get(pos)));
        root.addView(lv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);
    }

    private void choose(JSONObject it) {
        WidgetStore.setWidget(this, widgetId, it.optString("key"), it.optString("name"));
        QuickWidget.render(this, AppWidgetManager.getInstance(this), widgetId);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        finish();
    }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.START);
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
