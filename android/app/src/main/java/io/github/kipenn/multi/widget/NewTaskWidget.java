package io.github.kipenn.multi.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import io.github.kipenn.multi.MainActivity;
import io.github.kipenn.multi.R;

/** Widget « Nouvelle tâche » : ouvre l'app directement sur l'éditeur de tâche */
public class NewTaskWidget extends AppWidgetProvider {
    public static final String EXTRA_ACTION = "multi_action";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_new_task);
            Intent open = new Intent(ctx, MainActivity.class)
                .setAction("io.github.kipenn.multi.NEW_TASK")
                .putExtra(EXTRA_ACTION, "new-task")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0, open, flags));
            mgr.updateAppWidget(id, v);
        }
    }
}
