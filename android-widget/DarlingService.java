package com.darling.app;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.location.*;
import android.os.*;
import java.io.*;
import java.net.*;
import org.json.*;

// Kullanıcı açtığında çalışır; kalıcı bildirimle görünür
public class DarlingService extends Service implements LocationListener {
    private static final String URL_BASE = "https://xyglsihadatdjdqjkxtm.supabase.co/rest/v1/";
    private static final String API = "sb_publishable_X8jpWDxWd2lnq8v_Dsc2Dw_IlhHOkY9";
    private HandlerThread thread;
    private Handler handler;
    private volatile Location last;
    private final Runnable loop = new Runnable() {
        public void run() {
            try { tick(); } catch (Exception ignored) {}
            handler.postDelayed(this, 30000);
        }
    };

    public IBinder onBind(Intent i) { return null; }

    private Notification note(String channel, String title, String text) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, channel) : new Notification.Builder(this);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        return b.setSmallIcon(getApplicationInfo().icon).setContentTitle(title).setContentText(text).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE)).build();
    }

    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel("bg", "Arka plan", NotificationManager.IMPORTANCE_LOW));
            nm.createNotificationChannel(new NotificationChannel("msg", "Mesajlar", NotificationManager.IMPORTANCE_HIGH));
        }
        try {
            Notification n = note("bg", "Biz ikimiz", "Konum paylaşımı ve bildirimler açık");
            if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(1, n);
            if (thread == null) {
                thread = new HandlerThread("darling");
                thread.start();
                handler = new Handler(thread.getLooper());
                LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
                for (String p : lm.getProviders(true)) lm.requestLocationUpdates(p, 30000, 20, this, thread.getLooper());
                handler.post(loop);
            }
        } catch (Exception e) {
            stopSelf();
        }
        return START_STICKY;
    }

    private HttpURLConnection open(String path, String key) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(URL_BASE + path).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(10000);
        c.setRequestProperty("apikey", API);
        c.setRequestProperty("x-couple-key", key);
        return c;
    }

    private void tick() throws Exception {
        SharedPreferences p = getSharedPreferences("darling_couple", 0);
        String key = p.getString("key", ""), me = p.getString("me", ""), email = p.getString("email", "");
        if (key.length() < 32) return;
        Location l = last;
        if (l != null && email.length() > 0) {
            JSONObject o = new JSONObject().put("couple_key", key).put("sender", email).put("lat", l.getLatitude()).put("lng", l.getLongitude());
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US);
            f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            o.put("at", f.format(new java.util.Date()));
            HttpURLConnection c = open("couple_locations?on_conflict=couple_key,sender", key);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Prefer", "resolution=merge-duplicates");
            try (OutputStream os = c.getOutputStream()) { os.write(o.toString().getBytes("UTF-8")); }
            c.getResponseCode();
            c.disconnect();
        }
        HttpURLConnection c = open("nudges?select=sender_name,text,type,created_at&order=created_at.desc&limit=1", key);
        if (c.getResponseCode() == 200) {
            java.util.Scanner s = new java.util.Scanner(c.getInputStream(), "UTF-8").useDelimiter("\\A");
            JSONArray a = new JSONArray(s.hasNext() ? s.next() : "[]");
            if (a.length() > 0) {
                JSONObject m = a.getJSONObject(0);
                String at = m.optString("created_at"), from = m.optString("sender_name"), text = m.optString("text");
                String seen = p.getString("seen", "");
                if (!at.equals(seen)) {
                    p.edit().putString("seen", at).apply();
                    if (seen.length() > 0 && at.compareTo(seen) > 0 && !from.startsWith(me.length() > 0 ? me : "\n") && !"spotify_sync".equals(m.optString("type"))) {
                        getSystemService(NotificationManager.class).notify(2, note("msg", "Yeni mesaj", text.startsWith("[FOTO]") ? "Fotoğraf gönderdi" : text));
                    }
                }
            }
        }
        c.disconnect();
    }

    public void onLocationChanged(Location l) { last = l; }
    public void onProviderEnabled(String s) {}
    public void onProviderDisabled(String s) {}
    public void onStatusChanged(String s, int i, Bundle b) {}

    public void onDestroy() {
        try { ((LocationManager) getSystemService(LOCATION_SERVICE)).removeUpdates(this); } catch (Exception ignored) {}
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }
}
