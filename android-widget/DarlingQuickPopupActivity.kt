package com.darling.app

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class DarlingQuickPopupActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val bg = GradientDrawable().apply {
            setColor(Color.parseColor("#111113"))
            setStroke(2, Color.parseColor("#27272A"))
            cornerRadius = 32f
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = bg
            setPadding(48, 44, 48, 44)
        }

        val title = TextView(this).apply {
            text = "♥ Anlık Widget Notu"
            setTextColor(Color.parseColor("#F43F5E"))
            textSize = 15f
        }

        val input = EditText(this).apply {
            hint = "Sevgiline kısa bir not yaz..."
            setHintTextColor(Color.parseColor("#71717A"))
            setTextColor(Color.WHITE)
            textSize = 14f
            setPadding(24, 24, 24, 24)
        }

        val silentCheck = CheckBox(this).apply {
            text = "Sessiz gönder (bildirim sesi kapalı)"
            setTextColor(Color.parseColor("#A1A1AA"))
            textSize = 12f
        }

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
            setPadding(0, 24, 0, 0)
        }

        val cancelBtn = Button(this).apply {
            text = "İptal"
            setOnClickListener { finish() }
        }

        val sendBtn = Button(this).apply {
            text = "Gönder"
            setOnClickListener {
                val txt = input.text.toString().trim()
                if (txt.isEmpty()) {
                    Toast.makeText(this@DarlingQuickPopupActivity, "Lütfen bir not yaz", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                getSharedPreferences("darling_widget", MODE_PRIVATE)
                    .edit().putString("last_msg", txt).apply()
                DarlingWidgetProvider.sendNudgeToSupabase(this@DarlingQuickPopupActivity, txt, silentCheck.isChecked)
                Toast.makeText(this@DarlingQuickPopupActivity, if (silentCheck.isChecked) "Sessiz gönderildi" else "Not gönderildi!", Toast.LENGTH_SHORT).show()
                finish()
            }
        }

        btnRow.addView(cancelBtn)
        btnRow.addView(sendBtn)
        root.addView(title)
        root.addView(input, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(silentCheck)
        root.addView(btnRow)
        setContentView(root)
    }
}
