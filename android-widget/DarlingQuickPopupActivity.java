package com.darling.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class DarlingQuickPopupActivity extends Activity {

    private static final int REQ_PICK_PHOTO = 9001;
    private static final String CLOUDINARY_CLOUD = "hvjqzuyl";
    private static final String CLOUDINARY_PRESET = "darling";

    private CheckBox silentBox;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        overridePendingTransition(0, 0);

        String mode = getIntent().getStringExtra(DarlingWidgetProvider.EXTRA_MODE);
        if (mode == null) mode = "text";
        if ("photo".equals(mode)) {
            openPhotoPicker();
            return;
        }

        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        outer.setBackgroundColor(Color.parseColor("#88000000"));
        outer.setPadding(24, 24, 24, 36);
        outer.setOnClickListener(v -> closePopup());

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#111113"));
        bg.setStroke(2, Color.parseColor("#27272A"));
        bg.setCornerRadius(36f);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(bg);
        card.setPadding(40, 36, 40, 32);
        card.setOnClickListener(v -> {});

        TextView title = new TextView(this);
        title.setText("\u2665 Anlık Mesaj / Resim");
        title.setTextColor(Color.parseColor("#F43F5E"));
        title.setTextSize(15f);
        title.setPadding(0, 0, 0, 18);

        GradientDrawable inputBg = new GradientDrawable();
        inputBg.setColor(Color.parseColor("#18181B"));
        inputBg.setStroke(2, Color.parseColor("#3F3F46"));
        inputBg.setCornerRadius(20f);

        final EditText input = new EditText(this);
        input.setHint("Sevgiline mesaj yaz...");
        input.setHintTextColor(Color.parseColor("#71717A"));
        input.setTextColor(Color.parseColor("#FFFFFF"));
        input.setBackground(inputBg);
        input.setTextSize(15f);
        input.setPadding(28, 24, 28, 24);
        input.setSingleLine(false);
        input.setMaxLines(3);

        final CheckBox silentCheck = new CheckBox(this);
        silentCheck.setText("Sessiz gönder");
        silentCheck.setTextColor(Color.parseColor("#D4D4D8"));
        silentCheck.setTextSize(12f);
        silentCheck.setPadding(4, 16, 0, 8);
        silentBox = silentCheck;

        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.END);
        btnRow.setPadding(0, 16, 0, 0);

        Button photoBtn = makeStyledButton("Resim", "#18181B", "#A7F3D0", "#27272A");
        photoBtn.setOnClickListener(v -> openPhotoPicker());

        Button cancelBtn = makeStyledButton("Kapat", "#18181B", "#E4E4E7", "#27272A");
        cancelBtn.setOnClickListener(v -> closePopup());

        Button sendBtn = makeStyledButton("Gönder", "#F43F5E", "#FFFFFF", "#F43F5E");
        sendBtn.setOnClickListener(v -> {
            String txt = input.getText().toString().trim();
            if (txt.isEmpty()) {
                Toast.makeText(DarlingQuickPopupActivity.this, "Mesaj boş olamaz", Toast.LENGTH_SHORT).show();
                return;
            }
            DarlingWidgetProvider.sendNudgeToSupabase(DarlingQuickPopupActivity.this, txt, silentCheck.isChecked(), null, null);
            Toast.makeText(DarlingQuickPopupActivity.this, "Gönderildi!", Toast.LENGTH_SHORT).show();
            closePopup();
        });

        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        btnLp.setMargins(12, 0, 0, 0);

        btnRow.addView(photoBtn, btnLp);
        btnRow.addView(cancelBtn, btnLp);
        btnRow.addView(sendBtn, btnLp);

        LinearLayout.LayoutParams inputLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);

        card.addView(title);
        card.addView(input, inputLp);
        card.addView(silentCheck);
        card.addView(btnRow);

        outer.addView(card, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(outer);
    }

    private Button makeStyledButton(String label, String bgHex, String textHex, String strokeHex) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(Color.parseColor(bgHex));
        d.setStroke(2, Color.parseColor(strokeHex));
        d.setCornerRadius(18f);
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.parseColor(textHex));
        b.setTextSize(13f);
        b.setBackground(d);
        b.setPadding(28, 16, 28, 16);
        return b;
    }

    private void closePopup() {
        finishAndRemoveTask();
        overridePendingTransition(0, 0);
    }

    @Override
    public void onBackPressed() {
        closePopup();
    }

    private static Uri camUri;

    private void openPhotoPicker() {
        try {
            camUri = getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new android.content.ContentValues());
            Intent cam = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, camUri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(cam, REQ_PICK_PHOTO);
        } catch (Exception e) {
            camUri = null;
            openGallery();
        }
    }

    private void openGallery() {
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.setType("image/*");
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(Intent.createChooser(pick, "Fotoğraf seç"), REQ_PICK_PHOTO);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK_PHOTO) {
            Uri uri = data != null && data.getData() != null ? data.getData() : (resultCode == RESULT_OK ? camUri : null);
            if (resultCode == RESULT_OK && uri != null) {
                boolean isSilent = silentBox != null && silentBox.isChecked();
                Toast.makeText(this, "Fotoğraf yükleniyor...", Toast.LENGTH_SHORT).show();
                uploadPhotoAndSend(uri, isSilent);
            }
            closePopup();
        }
    }

    private void uploadPhotoAndSend(final Uri uri, final boolean silent) {
        final android.content.Context appCtx = getApplicationContext();
        new Thread(() -> {
            try {
                InputStream is = appCtx.getContentResolver().openInputStream(uri);
                if (is == null) return;
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = is.read(buf)) != -1) {
                    bos.write(buf, 0, n);
                }
                is.close();
                byte[] bytes = bos.toByteArray();

                String boundary = "----DarlingBoundary" + System.currentTimeMillis();
                URL url = new URL("https://api.cloudinary.com/v1_1/" + CLOUDINARY_CLOUD + "/image/upload");
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(20000);

                DataOutputStream out = new DataOutputStream(conn.getOutputStream());
                out.writeBytes("--" + boundary + "\r\n");
                out.writeBytes("Content-Disposition: form-data; name=\"upload_preset\"\r\n\r\n");
                out.writeBytes(CLOUDINARY_PRESET + "\r\n");
                out.writeBytes("--" + boundary + "\r\n");
                out.writeBytes("Content-Disposition: form-data; name=\"folder\"\r\n\r\n");
                out.writeBytes("darling/widget\r\n");
                out.writeBytes("--" + boundary + "\r\n");
                out.writeBytes("Content-Disposition: form-data; name=\"file\"; filename=\"widget.jpg\"\r\n");
                out.writeBytes("Content-Type: image/jpeg\r\n\r\n");
                out.write(bytes);
                out.writeBytes("\r\n--" + boundary + "--\r\n");
                out.flush();
                out.close();

                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line);
                }
                br.close();
                conn.disconnect();

                String secureUrl = new JSONObject(sb.toString()).optString("secure_url", "")
                        .replace("/upload/", "/upload/f_auto,q_auto/");
                if (secureUrl.startsWith("http")) {
                    DarlingWidgetProvider.sendNudgeToSupabase(appCtx, "Fotoğraf", silent, secureUrl, null);
                }
            } catch (Exception e) {
                DarlingWidgetProvider.updateWidgetUi(appCtx, "Yükleme hatası", null, null, true);
            }
        }).start();
    }
}
