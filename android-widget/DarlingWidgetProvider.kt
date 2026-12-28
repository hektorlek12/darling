package com.darling.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.view.View
import android.widget.RemoteViews
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class DarlingWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_NUDGE = "com.darling.app.ACTION_NUDGE"
        const val ACTION_REFRESH = "com.darling.app.ACTION_REFRESH"
        const val ACTION_NOOP = "com.darling.app.ACTION_NOOP"
        const val EXTRA_TEXT = "nudge_text"
        const val EXTRA_MODE = "popup_mode"
        const val SUPABASE_URL = "https://xyglsihadatdjdqjkxtm.supabase.co"
        const val SUPABASE_KEY = "sb_publishable_X8jpWDxWd2lnq8v_Dsc2Dw_IlhHOkY9"
        const val PREFS_NAME = "darling_widget"

        fun updateWidgetUi(
            context: Context,
            statusText: String,
            lines: List<String>,
            photoBitmap: Bitmap? = null,
            keepExistingPhoto: Boolean = true
        ) {
            val appCtx = context.applicationContext
            val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val savedLines = listOf(
                lines.getOrNull(0) ?: prefs.getString("msg_1", "Hazır — mesaj gönderebilirsin") ?: "",
                lines.getOrNull(1) ?: prefs.getString("msg_2", "") ?: "",
                lines.getOrNull(2) ?: prefs.getString("msg_3", "") ?: ""
            )

            val mgr = AppWidgetManager.getInstance(appCtx)
            val ids = mgr.getAppWidgetIds(ComponentName(appCtx, DarlingWidgetProvider::class.java))
            for (id in ids) {
                val views = buildViews(appCtx, statusText, savedLines, photoBitmap, keepExistingPhoto)
                mgr.updateAppWidget(id, views)
            }
        }

        private fun buildViews(
            context: Context,
            statusText: String,
            lines: List<String>,
            photoBitmap: Bitmap?,
            keepExistingPhoto: Boolean
        ): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.darling_widget)
            views.setTextViewText(R.id.widget_status_badge, statusText)
            views.setTextViewText(R.id.widget_msg_1, lines.getOrElse(0) { "" })
            views.setTextViewText(R.id.widget_msg_2, lines.getOrElse(1) { "" })
            views.setTextViewText(R.id.widget_msg_3, lines.getOrElse(2) { "" })

            views.setViewVisibility(R.id.widget_msg_2, if (lines.getOrElse(1) { "" }.isNotEmpty()) View.VISIBLE else View.GONE)
            views.setViewVisibility(R.id.widget_msg_3, if (lines.getOrElse(2) { "" }.isNotEmpty()) View.VISIBLE else View.GONE)

            if (photoBitmap != null) {
                views.setImageViewBitmap(R.id.widget_photo_preview, photoBitmap)
                views.setViewVisibility(R.id.widget_photo_preview, View.VISIBLE)
            } else if (!keepExistingPhoto) {
                views.setViewVisibility(R.id.widget_photo_preview, View.GONE)
            }

            // Consume root clicks with a no-op broadcast so tapping empty area NEVER opens MainActivity
            views.setOnClickPendingIntent(
                R.id.widget_root,
                createBroadcastPi(context, 100, ACTION_NOOP, null)
            )

            // Direct background broadcast actions (NEVER open the main app)
            views.setOnClickPendingIntent(
                R.id.btn_nudge_love,
                createBroadcastPi(context, 101, ACTION_NUDGE, "Seni düşünüyorum")
            )
            views.setOnClickPendingIntent(
                R.id.btn_nudge_hug,
                createBroadcastPi(context, 102, ACTION_NUDGE, "Seni çok özledim")
            )
            views.setOnClickPendingIntent(
                R.id.btn_refresh,
                createBroadcastPi(context, 103, ACTION_REFRESH, null)
            )

            // Isolated transparent overlay popup (separate taskAffinity, NEVER opens MainActivity)
            views.setOnClickPendingIntent(
                R.id.btn_quick_note,
                createPopupPi(context, 201, "text")
            )
            views.setOnClickPendingIntent(
                R.id.btn_send_photo,
                createPopupPi(context, 202, "photo")
            )
            return views
        }

        private fun createBroadcastPi(context: Context, reqCode: Int, actionName: String, text: String?): PendingIntent {
            val intent = Intent(context, DarlingWidgetProvider::class.java).apply {
                setPackage(context.packageName)
                action = actionName
                data = android.net.Uri.parse("darling-widget://$reqCode")
                if (text != null) putExtra(EXTRA_TEXT, text)
            }
            return PendingIntent.getBroadcast(
                context, reqCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun createPopupPi(context: Context, reqCode: Int, mode: String): PendingIntent {
            val intent = Intent(context, DarlingQuickPopupActivity::class.java).apply {
                setPackage(context.packageName)
                action = "com.darling.app.ACTION_POPUP_$mode"
                putExtra(EXTRA_MODE, mode)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION or
                    Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
            }
            return PendingIntent.getActivity(
                context, reqCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun pushLocalLine(context: Context, newLine: String): List<String> {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val old1 = prefs.getString("msg_1", "") ?: ""
            val old2 = prefs.getString("msg_2", "") ?: ""
            val lines = listOf(newLine, old1, old2)
            prefs.edit()
                .putString("msg_1", lines[0])
                .putString("msg_2", lines[1])
                .putString("msg_3", lines[2])
                .apply()
            return lines
        }

        fun sendNudgeToSupabase(
            context: Context,
            text: String,
            silent: Boolean = false,
            imageUrl: String? = null,
            onDone: (() -> Unit)? = null
        ) {
            val appCtx = context.applicationContext
            val displayText = if (!imageUrl.isNullOrBlank()) "📷 $text" else text
            val localLines = pushLocalLine(appCtx, "Ben: $displayText")
            updateWidgetUi(appCtx, "Gönderiliyor...", localLines)

            Thread {
                try {
                    val url = URL("$SUPABASE_URL/rest/v1/nudges")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        setRequestProperty("apikey", SUPABASE_KEY)
                        setRequestProperty("Authorization", "Bearer $SUPABASE_KEY")
                        connectTimeout = 4000
                        readTimeout = 4000
                    }
                    val payloadText = if (!imageUrl.isNullOrBlank()) {
                        "[FOTO] $imageUrl"
                    } else {
                        text
                    }
                    val obj = JSONObject().apply {
                        put("couple_key", "default")
                        put("sender_name", if (silent) "Darling (Sessiz)" else "Darling")
                        put("type", if (!imageUrl.isNullOrBlank()) "photo" else "text")
                        put("text", payloadText)
                    }
                    OutputStreamWriter(conn.outputStream).use { it.write(obj.toString()) }
                    val code = conn.responseCode
                    conn.disconnect()
                    if (code in 200..299) {
                        fetchLatestFromSupabaseSync(appCtx, if (silent) "Sessiz ✓" else "Gönderildi ✓")
                    } else {
                        updateWidgetUi(appCtx, "Hata ($code)", localLines)
                    }
                } catch (_: Exception) {
                    updateWidgetUi(appCtx, "Kaydedildi", localLines)
                } finally {
                    onDone?.invoke()
                }
            }.start()
        }

        fun fetchLatestFromSupabase(context: Context, badgeAfter: String = "Güncel", onDone: (() -> Unit)? = null) {
            val appCtx = context.applicationContext
            Thread {
                try {
                    fetchLatestFromSupabaseSync(appCtx, badgeAfter)
                } finally {
                    onDone?.invoke()
                }
            }.start()
        }

        private fun fetchLatestFromSupabaseSync(appCtx: Context, badgeAfter: String) {
            try {
                val url = URL("$SUPABASE_URL/rest/v1/nudges?select=sender_name,text,type,created_at&order=created_at.desc&limit=4")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    setRequestProperty("apikey", SUPABASE_KEY)
                    setRequestProperty("Authorization", "Bearer $SUPABASE_KEY")
                    connectTimeout = 4000
                    readTimeout = 4000
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    conn.disconnect()
                    updateWidgetUi(appCtx, "Bağlantı yok", emptyList())
                    return
                }
                val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                conn.disconnect()

                val arr = JSONArray(body)
                val lines = mutableListOf<String>()
                var latestPhotoUrl: String? = null

                for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    val sender = item.optString("sender_name", "Partner").take(14)
                    val rawText = item.optString("text", "")
                    val type = item.optString("type", "text")

                    if (rawText.startsWith("[FOTO] ") || (type == "photo" && rawText.startsWith("http"))) {
                        val cleanUrl = rawText.removePrefix("[FOTO] ").trim()
                        if (latestPhotoUrl == null && cleanUrl.startsWith("http")) {
                            latestPhotoUrl = cleanUrl
                        }
                        if (lines.size < 3) lines.add("$sender: 📷 Fotoğraf")
                    } else if (rawText.isNotBlank() && lines.size < 3) {
                        lines.add("$sender: $rawText")
                    }
                }

                val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val l0 = lines.getOrElse(0) { "Henüz mesaj yok" }
                val l1 = lines.getOrElse(1) { "" }
                val l2 = lines.getOrElse(2) { "" }
                prefs.edit()
                    .putString("msg_1", l0)
                    .putString("msg_2", l1)
                    .putString("msg_3", l2)
                    .apply()

                val bmp = latestPhotoUrl?.let { downloadScaledBitmap(it, 180) }
                updateWidgetUi(appCtx, badgeAfter, listOf(l0, l1, l2), bmp, keepExistingPhoto = (bmp != null))
            } catch (_: Exception) {
                updateWidgetUi(appCtx, "Çevrimdışı", emptyList())
            }
        }

        private fun downloadScaledBitmap(imageUrl: String, maxSize: Int): Bitmap? {
            return try {
                val conn = (URL(imageUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 4000
                    readTimeout = 4000
                }
                val bytes = conn.inputStream.use { it.readBytes() }
                conn.disconnect()
                val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
                val ratio = minOf(maxSize.toFloat() / raw.width, maxSize.toFloat() / raw.height, 1f)
                Bitmap.createScaledBitmap(raw, (raw.width * ratio).toInt().coerceAtLeast(1), (raw.height * ratio).toInt().coerceAtLeast(1), true)
            } catch (_: Exception) {
                null
            }
        }
    }

    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val lines = listOf(
            prefs.getString("msg_1", "Yenileniyor...") ?: "Yenileniyor...",
            prefs.getString("msg_2", "") ?: "",
            prefs.getString("msg_3", "") ?: ""
        )
        for (id in ids) {
            mgr.updateAppWidget(id, buildViews(context, "Hazır", lines, null, false))
        }
        val pendingResult = goAsync()
        fetchLatestFromSupabase(context, "Güncel") { pendingResult.finish() }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        when (intent.action) {
            ACTION_NOOP -> {
                // Intentionally ignore empty-space widget taps so the app never opens
            }
            ACTION_NUDGE -> {
                val text = intent.getStringExtra(EXTRA_TEXT) ?: "Seni düşünüyorum"
                Toast.makeText(context, "Gönderiliyor: $text", Toast.LENGTH_SHORT).show()
                val pendingResult = goAsync()
                sendNudgeToSupabase(context, text, false) { pendingResult.finish() }
            }
            ACTION_REFRESH -> {
                updateWidgetUi(context, "Yenileniyor...", emptyList())
                val pendingResult = goAsync()
                fetchLatestFromSupabase(context, "Güncel") { pendingResult.finish() }
            }
        }
    }
}
