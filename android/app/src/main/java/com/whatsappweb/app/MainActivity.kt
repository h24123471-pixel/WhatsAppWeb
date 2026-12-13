package com.whatsappweb.app

import android.content.Context
import android.content.res.Configuration
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  override fun attachBaseContext(newBase: Context) {
    val targetWidthDp = 600f
    val metrics = newBase.resources.displayMetrics
    val widthPx = metrics.widthPixels

    if (widthPx > 0) {
      val targetDensity = widthPx / targetWidthDp
      val targetDensityDpi = (targetDensity * 160f).toInt().coerceAtLeast(120)

      val config = Configuration(newBase.resources.configuration)
      config.densityDpi = targetDensityDpi
      config.fontScale = 1.0f

      val scaledContext = newBase.createConfigurationContext(config)
      super.attachBaseContext(scaledContext)
      return
    }

    super.attachBaseContext(newBase)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "WhatsAppWeb"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
