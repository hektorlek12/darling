package com.darling.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.IntentSender
import android.location.LocationManager
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.google.android.gms.common.api.ResolvableApiException
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.LocationSettingsRequest
import com.google.android.gms.location.Priority

class DarlingLocationHelper(private val activity: Activity) {

    companion object {
        const val REQ_ENABLE_LOCATION = 9401

        @JvmStatic
        fun attach(activity: Activity, webView: WebView?) {
            webView ?: return
            try {
                webView.addJavascriptInterface(DarlingLocationHelper(activity), "DarlingLocation")
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun isLocationEnabled(): Boolean {
        return try {
            val lm = activity.getSystemService(Context.LOCATION_SERVICE) as LocationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                lm.isLocationEnabled
            } else {
                lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
                    lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
            }
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun promptEnableLocation() {
        activity.runOnUiThread {
            try {
                // Uses Google Play Services Fused Location (GPS + Wi-Fi + Cell + Nearby Bluetooth beacons)
                val req = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10000L)
                    .setMinUpdateIntervalMillis(5000L)
                    .build()
                val settingsReq = LocationSettingsRequest.Builder()
                    .addLocationRequest(req)
                    .setAlwaysShow(true)
                    .build()

                val client = LocationServices.getSettingsClient(activity)
                client.checkLocationSettings(settingsReq)
                    .addOnFailureListener { ex ->
                        if (ex is ResolvableApiException) {
                            try {
                                ex.startResolutionForResult(activity, REQ_ENABLE_LOCATION)
                            } catch (_: IntentSender.SendIntentException) {
                                openLocationSettingsInternal()
                            }
                        } else {
                            openLocationSettingsInternal()
                        }
                    }
            } catch (_: Exception) {
                openLocationSettingsInternal()
            }
        }
    }

    @JavascriptInterface
    fun openLocationSettings() {
        activity.runOnUiThread { openLocationSettingsInternal() }
    }

    private fun openLocationSettingsInternal() {
        try {
            val intent = Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            activity.startActivity(intent)
        } catch (_: Exception) {
        }
    }
}
