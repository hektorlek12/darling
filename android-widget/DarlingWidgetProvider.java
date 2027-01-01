package com.darling.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class DarlingWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_NUDGE = "com.darling.app.ACTION_NUDGE";
    public static final String ACTION_REFRESH = "com.darling.app.ACTION_REFRESH";
    public static final String ACTION_NOOP = "com.darling.app.ACTION_NOOP";
    public static final String EXTRA_TEXT = "nudge_text";
    public static final String EXTRA_MODE = "popup_mode";
    public static final String SUPABASE_URL = "https://xyglsihadatdjdqjkxtm.supabase.co";
    public static final String SUPABASE_KEY = "sb_publishable_X8jpWDxWd2lnq8v_Dsc2Dw_IlhHOkY9";
    public static final String PREFS_NAME = "darling_widget";

    public static void updateWidgetUi(
            Context context,
            String statusText,
            List<String> lines,
            Bitmap photoBitmap,
            boolean keepExistingPhoto
    ) {
        Context appCtx = context.getApplicationContext();
        SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String l0 = (lines != null && lines.size() > 0 && lines.get(0) != null)
                ? lines.get(0)
                : prefs.getString("msg_1", "Hazır — butonları kullan");
        String l1 = (lines != null && lines.size() > 1 && lines.get(1) != null)
                ? lines.get(1)
                : prefs.getString("msg_2", "");
        String l2 = (lines != null && lines.size() > 2 && lines.get(2) != null)
                ? lines.get(2)
                : prefs.getString("msg_3", "");

        AppWidgetManager mgr = AppWidgetManager.getInstance(appCtx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(appCtx, DarlingWidgetProvider.class));
        for (int id : ids) {
            RemoteViews views = buildViews(appCtx, statusText, Arrays.asList(l0, l1, l2), photoBitmap, keepExistingPhoto);
            mgr.updateAppWidget(id, views);
        }
    }

    private static RemoteViews buildViews(
            Context context,
            String statusText,
            List<String> lines,
            Bitmap photoBitmap,
            boolean keepExistingPhoto
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.darling_widget);
        java.io.File cache = new java.io.File(context.getFilesDir(), "widget_photo.png");
        if (photoBitmap != null) {
            try (java.io.FileOutputStream o = new java.io.FileOutputStream(cache)) {
                photoBitmap.compress(Bitmap.CompressFormat.PNG, 90, o);
            } catch (Exception ignored) {}
        } else if (cache.exists()) {
            photoBitmap = BitmapFactory.decodeFile(cache.getPath());
        }
        String l0 = lines.size() > 0 ? lines.get(0) : "";
        String l1 = lines.size() > 1 ? lines.get(1) : "";
        String l2 = lines.size() > 2 ? lines.get(2) : "";

        views.setTextViewText(R.id.widget_status_badge, statusText);
        views.setTextViewText(R.id.widget_msg_1, l0);
        views.setTextViewText(R.id.widget_msg_2, l1);
        views.setTextViewText(R.id.widget_msg_3, l2);

        views.setViewVisibility(R.id.widget_msg_2, l1.isEmpty() ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_msg_3, l2.isEmpty() ? View.GONE : View.VISIBLE);

        if (photoBitmap != null) {
            views.setImageViewBitmap(R.id.widget_photo_preview, photoBitmap);
            views.setViewVisibility(R.id.widget_photo_preview, View.VISIBLE);
        } else if (!keepExistingPhoto) {
            views.setViewVisibility(R.id.widget_photo_preview, View.GONE);
        }

        // Swallow empty-area taps with a NOOP broadcast so MainActivity NEVER opens
        views.setOnClickPendingIntent(R.id.widget_root, createBroadcastPi(context, 100, ACTION_NOOP, null));

        // Direct background actions — NEVER open the app
        views.setOnClickPendingIntent(R.id.btn_nudge_love, createBroadcastPi(context, 101, ACTION_NUDGE, "Seni düşünüyorum"));
        views.setOnClickPendingIntent(R.id.btn_nudge_hug, createBroadcastPi(context, 102, ACTION_NUDGE, "Seni çok özledim"));
        views.setOnClickPendingIntent(R.id.btn_refresh, createBroadcastPi(context, 103, ACTION_REFRESH, null));

        // Isolated transparent floating popup — separate taskAffinity, NEVER opens MainActivity
        views.setOnClickPendingIntent(R.id.btn_quick_note, createPopupPi(context, 201, "text"));
        views.setOnClickPendingIntent(R.id.btn_send_photo, createPopupPi(context, 202, "photo"));
        return views;
    }

    private static PendingIntent createBroadcastPi(Context context, int reqCode, String actionName, String text) {
        Intent intent = new Intent(context, DarlingWidgetProvider.class);
        intent.setPackage(context.getPackageName());
        intent.setAction(actionName);
        intent.setData(Uri.parse("darling-widget://" + reqCode));
        if (text != null) {
            intent.putExtra(EXTRA_TEXT, text);
        }
        return PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent createPopupPi(Context context, int reqCode, String mode) {
        Intent intent = new Intent(context, DarlingQuickPopupActivity.class);
        intent.setPackage(context.getPackageName());
        intent.setAction("com.darling.app.ACTION_POPUP_" + mode);
        intent.setData(Uri.parse("darling-popup://" + reqCode));
        intent.putExtra(EXTRA_MODE, mode);
        intent.setFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_NO_ANIMATION
                        | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
        );
        return PendingIntent.getActivity(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static List<String> pushLocalLine(Context context, String newLine) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String old1 = prefs.getString("msg_1", "");
        String old2 = prefs.getString("msg_2", "");
        List<String> lines = Arrays.asList(newLine, old1, old2);
        prefs.edit()
                .putString("msg_1", lines.get(0))
                .putString("msg_2", lines.get(1))
                .putString("msg_3", lines.get(2))
                .apply();
        return lines;
    }

    public static void sendNudgeToSupabase(
            final Context context,
            final String text,
            final boolean silent,
            final String imageUrl,
            final Runnable onDone
    ) {
        final Context appCtx = context.getApplicationContext();
        final String displayText = (imageUrl != null && !imageUrl.isEmpty()) ? ("\uD83D\uDCF7 " + text) : text;
        final List<String> localLines = pushLocalLine(appCtx, "Ben: " + displayText);
        updateWidgetUi(appCtx, "Gönderiliyor...", localLines, null, true);

        new Thread(() -> {
            try {
                URL url = new URL(SUPABASE_URL + "/rest/v1/nudges");
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("apikey", SUPABASE_KEY);
                conn.setRequestProperty("x-couple-key", appCtx.getSharedPreferences("darling_couple", 0).getString("key", "default"));
                if (!SUPABASE_KEY.startsWith("sb_publishable_")) conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
                conn.setConnectTimeout(4000);
                conn.setReadTimeout(4000);

                String payloadText = (imageUrl != null && !imageUrl.isEmpty()) ? ("[FOTO] " + imageUrl) : text;
                JSONObject obj = new JSONObject();
                obj.put("couple_key", appCtx.getSharedPreferences("darling_couple", 0).getString("key", "default"));
                obj.put("sender_name", appCtx.getSharedPreferences("darling_couple", 0).getString("me", "Darling"));
                obj.put("type", (imageUrl != null && !imageUrl.isEmpty()) ? "photo" : "text");
                obj.put("text", payloadText);

                OutputStreamWriter writer = new OutputStreamWriter(conn.getOutputStream(), "UTF-8");
                writer.write(obj.toString());
                writer.flush();
                writer.close();

                int code = conn.getResponseCode();
                conn.disconnect();
                if (code >= 200 && code < 300) {
                    fetchLatestFromSupabaseSync(appCtx, silent ? "Sessiz ✓" : "Gönderildi ✓");
                } else {
                    updateWidgetUi(appCtx, (code == 401 || code == 403 ? "Uygulamayı aç" : "Hata " + code), localLines, null, true);
                }
            } catch (Exception e) {
                updateWidgetUi(appCtx, "Ağ hatası", localLines, null, true);
            } finally {
                if (onDone != null) {
                    try { onDone.run(); } catch (Exception ignored) {}
                }
            }
        }).start();
    }

    public static void fetchLatestFromSupabase(
            final Context context,
            final String badgeAfter,
            final Runnable onDone
    ) {
        final Context appCtx = context.getApplicationContext();
        new Thread(() -> {
            try {
                fetchLatestFromSupabaseSync(appCtx, badgeAfter);
            } finally {
                if (onDone != null) {
                    try { onDone.run(); } catch (Exception ignored) {}
                }
            }
        }).start();
    }

    private static void fetchLatestFromSupabaseSync(Context appCtx, String badgeAfter) {
        try {
            URL url = new URL(SUPABASE_URL + "/rest/v1/nudges?select=sender_name,text,type,created_at&order=created_at.desc&limit=4");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("apikey", SUPABASE_KEY);
            conn.setRequestProperty("x-couple-key", appCtx.getSharedPreferences("darling_couple", 0).getString("key", "default"));
            if (!SUPABASE_KEY.startsWith("sb_publishable_")) conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
            conn.setConnectTimeout(4000);
            conn.setReadTimeout(4000);

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                conn.disconnect();
                updateWidgetUi(appCtx, (code == 401 || code == 403 ? "Uygulamayı aç" : "Hata " + code), null, null, true);
                return;
            }

            BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            br.close();
            conn.disconnect();

            JSONArray arr = new JSONArray(sb.toString());
            List<String> lines = new ArrayList<>();
            String latestPhotoUrl = null;

            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String sender = item.optString("sender_name", "Partner");
                    try {
                        sender = new org.json.JSONObject(appCtx.getSharedPreferences("darling_couple", 0).getString("names", "{}")).optString(sender, sender);
                    } catch (Exception ignored) {}
                if (sender.length() > 14) sender = sender.substring(0, 14);
                String who = sender.startsWith("Darling") ? "" : sender + ": ";
                String rawText = item.optString("text", "");
                String type = item.optString("type", "text");
                if ("spotify_sync".equals(type) || rawText.startsWith("[SPOTIFY_SYNC]")) continue;

                if (rawText.startsWith("[FOTO] ") || ("photo".equals(type) && rawText.startsWith("http"))) {
                    String cleanUrl = rawText.replaceFirst("^\\[FOTO\\]\\s*", "").trim();
                    if (latestPhotoUrl == null && cleanUrl.startsWith("http")) {
                        latestPhotoUrl = cleanUrl;
                    }
                    if (lines.size() < 3) lines.add(who + "\uD83D\uDCF7 Fotoğraf");
                } else if (!rawText.trim().isEmpty() && lines.size() < 3) {
                    lines.add(who + rawText);
                }
            }

            String l0 = lines.size() > 0 ? lines.get(0) : "Hazır — butonlara dokun";
            String l1 = lines.size() > 1 ? lines.get(1) : "";
            String l2 = lines.size() > 2 ? lines.get(2) : "";

            appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                    .putString("msg_1", l0)
                    .putString("msg_2", l1)
                    .putString("msg_3", l2)
                    .apply();

            Bitmap bmp = latestPhotoUrl != null ? downloadScaledBitmap(latestPhotoUrl, 180) : null;
            updateWidgetUi(appCtx, badgeAfter, Arrays.asList(l0, l1, l2), bmp, bmp != null);
        } catch (Exception e) {
            updateWidgetUi(appCtx, "Bağlantı yok ↻ " + e.getClass().getSimpleName(), null, null, true);
        }
    }

    private static Bitmap downloadScaledBitmap(String imageUrl, int maxSize) {
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL(imageUrl).openConnection();
            conn.setConnectTimeout(4000);
            conn.setReadTimeout(4000);
            InputStream is = conn.getInputStream();
            Bitmap raw = BitmapFactory.decodeStream(is);
            is.close();
            conn.disconnect();
            if (raw == null) return null;
            float ratio = Math.min((float) maxSize / raw.getWidth(), (float) maxSize / raw.getHeight());
            if (ratio > 1f) ratio = 1f;
            int w = Math.max(1, (int) (raw.getWidth() * ratio));
            int h = Math.max(1, (int) (raw.getHeight() * ratio));
            return Bitmap.createScaledBitmap(raw, w, h, true);
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        List<String> lines = Arrays.asList(
                prefs.getString("msg_1", "Hazır — butonlara dokun"),
                prefs.getString("msg_2", ""),
                prefs.getString("msg_3", "")
        );
        for (int id : ids) {
            mgr.updateAppWidget(id, buildViews(context, "Aktif ✓", lines, null, false));
        }
        final PendingResult pr = goAsync();
        fetchLatestFromSupabase(context, "Güncel", pr::finish);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_NOOP.equals(action)) {
            return;
        }
        if (ACTION_NUDGE.equals(action)) {
            String text = intent.getStringExtra(EXTRA_TEXT);
            if (text == null || text.isEmpty()) text = "Seni düşünüyorum";
            Toast.makeText(context, "Gönderildi: " + text, Toast.LENGTH_SHORT).show();
            final PendingResult pr = goAsync();
            sendNudgeToSupabase(context, text, false, null, pr::finish);
            return;
        }
        if (ACTION_REFRESH.equals(action)) {
            Toast.makeText(context, "Yenileniyor...", Toast.LENGTH_SHORT).show();
            updateWidgetUi(context, "Yenileniyor...", null, null, true);
            final PendingResult pr = goAsync();
            fetchLatestFromSupabase(context, "Güncel", pr::finish);
        }
    }
}
