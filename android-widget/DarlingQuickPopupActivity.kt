package com.darling.app

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import java.io.BufferedReader
import java.io.DataOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class DarlingQuickPopupActivity : Activity() {

    companion object {
        private const val REQ_PICK_PHOTO = 9001
        private const val CLOUDINARY_CLOUD = "hvjqzuyl"
        private const val CLOUDINARY_PRESET = "darling"
    }

    private var silentBox: CheckBox? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)

        val mode = intent.getStringExtra(DarlingWidgetProvider.EXTRA_MODE) ?: "text"
        if (mode == "photo") {
            openPhotoPicker()
            return
        }

        val outer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            setBackgroundColor(Color.parseColor("#66000000"))
            setPadding(24, 24, 24, 36)
            setOnClickListener { closePopup() }
        }

        val bg = GradientDrawable().apply {
            setColor(Color.parseColor("#111113"))
            setStroke(2, Color.parseColor("#27272A"))
            cornerRadius = 36f
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = bg
            setPadding(40, 36, 40, 32)
            setOnClickListener { } // block outside-dismiss
        }

        val title = TextView(this).apply {
            text = "♥ Anlık Mesaj / Resim"
            setTextColor(Color.parseColor("#F43F5E"))
            textSize = 14f
        }

        val input = EditText(this).apply {
            hint = "Sevgiline mesaj yaz..."
            setHintTextColor(Color.parseColor("#71717A"))
            setTextColor(Color.WHITE)
            textSize = 14f
            setPadding(20, 22, 20, 22)
        }

        val silentCheck = CheckBox(this).apply {
            text = "Sessiz gönder"
            setTextColor(Color.parseColor("#A1A1AA"))
            textSize = 12f
        }
        silentBox = silentCheck

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
            setPadding(0, 16, 0, 0)
        }

        val photoBtn = Button(this).apply {
            text = "Resim"
            setOnClickListener { openPhotoPicker() }
        }

        val cancelBtn = Button(this).apply {
            text = "Kapat"
            setOnClickListener { closePopup() }
        }

        val sendBtn = Button(this).apply {
            text = "Gönder"
            setOnClickListener {
                val txt = input.text.toString().trim()
                if (txt.isEmpty()) {
                    Toast.makeText(this@DarlingQuickPopupActivity, "Mesaj boş olamaz", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                DarlingWidgetProvider.sendNudgeToSupabase(this@DarlingQuickPopupActivity, txt, silentCheck.isChecked)
                Toast.makeText(this@DarlingQuickPopupActivity, "Gönderildi!", Toast.LENGTH_SHORT).show()
                closePopup()
            }
        }

        btnRow.addView(photoBtn)
        btnRow.addView(cancelBtn)
        btnRow.addView(sendBtn)
        card.addView(title)
        card.addView(input, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        card.addView(silentCheck)
        card.addView(btnRow)
        outer.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        setContentView(outer)
    }

    private fun closePopup() {
        finishAndRemoveTask()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        closePopup()
    }

    private fun openPhotoPicker() {
        val pick = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "image/*"
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        startActivityForResult(Intent.createChooser(pick, "Fotoğraf seç"), REQ_PICK_PHOTO)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_PICK_PHOTO) {
            val uri = data?.data
            if (resultCode == RESULT_OK && uri != null) {
                val isSilent = silentBox?.isChecked ?: false
                Toast.makeText(this, "Fotoğraf yükleniyor...", Toast.LENGTH_SHORT).show()
                uploadPhotoAndSend(uri, isSilent)
            }
            closePopup()
        }
    }

    private fun uploadPhotoAndSend(uri: Uri, silent: Boolean) {
        val appCtx = applicationContext
        Thread {
            try {
                val bytes = appCtx.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@Thread
                val boundary = "----DarlingBoundary${System.currentTimeMillis()}"
                val url = URL("https://api.cloudinary.com/v1_1/$CLOUDINARY_CLOUD/image/upload")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    doOutput = true
                    setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                    connectTimeout = 15000
                    readTimeout = 20000
                }

                DataOutputStream(conn.outputStream).use { out ->
                    out.writeBytes("--$boundary\r\n")
                    out.writeBytes("Content-Disposition: form-data; name=\"upload_preset\"\r\n\r\n")
                    out.writeBytes("$CLOUDINARY_PRESET\r\n")
                    out.writeBytes("--$boundary\r\n")
                    out.writeBytes("Content-Disposition: form-data; name=\"folder\"\r\n\r\n")
                    out.writeBytes("darling/widget\r\n")
                    out.writeBytes("--$boundary\r\n")
                    out.writeBytes("Content-Disposition: form-data; name=\"file\"; filename=\"widget.jpg\"\r\n")
                    out.writeBytes("Content-Type: image/jpeg\r\n\r\n")
                    out.write(bytes)
                    out.writeBytes("\r\n--$boundary--\r\n")
                    out.flush()
                }

                val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                conn.disconnect()
                val secureUrl = JSONObject(body).optString("secure_url", "")
                    .replace("/upload/", "/upload/f_auto,q_auto/")
                if (secureUrl.startsWith("http")) {
                    DarlingWidgetProvider.sendNudgeToSupabase(appCtx, "Fotoğraf", silent, secureUrl)
                }
            } catch (_: Exception) {
                DarlingWidgetProvider.updateWidgetUi(appCtx, "Yükleme hatası", emptyList())
            }
        }.start()
    }
}
