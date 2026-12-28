package com.darling.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import android.widget.Toast
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class DarlingWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_NUDGE = "com.darling.app.ACTION_NUDGE"
        const val EXTRA_TEXT = "nudge_text"
        const val SUPABASE_URL = "https://xyglsihadatdjdqjkxtm.supabase.co"
        const val SUPABASE_KEY = "sb_publishable_X8jpWDxWd2lnq8v_Dsc2Dw_IlhHOkY9"

        fun updateWidgetUi(context: Context, statusText: String, lastMsg: String) {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(ComponentName(context, DarlingWidgetProvider::class.java))
            for (id in ids) {
                val views = buildViews(context, statusText, lastMsg)
                mgr.updateAppWidget(id, views)
            }
        }

        fun buildViews(context: Context, statusText: String, lastMsg: String): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.darling_widget)
            views.setTextViewText(R.id.widget_status_badge, statusText)
            views.setTextViewText(R.id.widget_last_msg, lastMsg)

            views.setOnClickPendingIntent(
                R.id.btn_nudge_love,
                createNudgePendingIntent(context, 101, "Seni düşünüyorum")
            )
            views.setOnClickPendingIntent(
                R.id.btn_nudge_hug,
                createNudgePendingIntent(context, 102, "Seni çok özledim")
            )

            val noteIntent = Intent(context, DarlingQuickPopupActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val notePi = PendingIntent.getActivity(
                context, 201, noteIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_quick_note, notePi)
            return views
        }

        private fun createNudgePendingIntent(context: Context, reqCode: Int, text: String): PendingIntent {
            val intent = Intent(context, DarlingWidgetProvider::class.java).apply {
                action = ACTION_NUDGE
                putExtra(EXTRA_TEXT, text)
            }
            return PendingIntent.getBroadcast(
                context, reqCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        fun sendNudgeToSupabase(context: Context, text: String, silent: Boolean = false) {
            Thread {
                try {
                    val url = URL("$SUPABASE_URL/rest/v1/nudges")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        setRequestProperty("apikey", SUPABASE_KEY)
                        setRequestProperty("Authorization", "Bearer $SUPABASE_KEY")
                        connectTimeout = 7000
                        readTimeout = 7000
                    }
                    val safeText = text.replace("\\", "\\\\").replace("\"", "\\\"")
                    val body = """{"couple_key":"default","sender_name":"Darling Widget","type":"text","text":"$safeText"}"""
                    OutputStreamWriter(conn.outputStream).use { it.write(body) }
                    val code = conn.responseCode
                    conn.disconnect()
                    updateWidgetUi(context, if (silent) "Sessiz ✓" else "Gönderildi ✓", text)
                } catch (_: Exception) {
                    updateWidgetUi(context, "Kaydedildi", text)
                }
            }.start()
        }
    }

    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        val prefs = context.getSharedPreferences("darling_widget", Context.MODE_PRIVATE)
        val last = prefs.getString("last_msg", "Tek dokunuşla dürtme veya anlık not gönder") ?: ""
        for (id in ids) {
            mgr.updateAppWidget(id, buildViews(context, "Hazır", last))
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_NUDGE) {
            val text = intent.getStringExtra(EXTRA_TEXT) ?: "Seni düşünüyorum"
            context.getSharedPreferences("darling_widget", Context.MODE_PRIVATE)
                .edit().putString("last_msg", text).apply()
            Toast.makeText(context, "Gönderildi: $text", Toast.LENGTH_SHORT).show()
            updateWidgetUi(context, "Gönderiliyor...", text)
            sendNudgeToSupabase(context, text, false)
        }
    }
}
