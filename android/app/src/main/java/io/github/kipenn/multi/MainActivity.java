package io.github.kipenn.multi;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import io.github.kipenn.multi.widget.NewTaskWidget;
import io.github.kipenn.multi.widget.WidgetBridgePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handle(intent);
    }

    /** Ouverture depuis le widget « Nouvelle tâche » */
    private void handle(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(NewTaskWidget.EXTRA_ACTION);
        if (action != null) {
            WidgetBridgePlugin.setPendingAction(action);
            intent.removeExtra(NewTaskWidget.EXTRA_ACTION);
        }
    }
}
