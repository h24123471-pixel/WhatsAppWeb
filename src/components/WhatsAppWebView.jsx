// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

// 1. User-Agent ya kisasa ya Linux Desktop (Ubuntu 24.04 LTS x86_64 + Chrome 145)
const LINUX_DESKTOP_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

// 2. NGOME KUU YA ULINZI (DEEP LINUX FINGERPRINT & ANTI-DETECTION SHIELD)
const ULTIMATE_LINUX_SHIELD = `
  (function() {
    'use strict';
    
    const nativeFunctions = new Map();
    const maskNative = (fn, name) => {
      nativeFunctions.set(fn, 'function ' + (name || fn.name || '') + '() { [native code] }');
      return fn;
    };
    
    const defineProp = (obj, prop, value) => {
      try {
        const getter = maskNative(function() { return value; }, 'get ' + prop);
        Object.defineProperty(obj, prop, { get: getter, enumerable: true, configurable: true });
      } catch (e) {}
    };

    // =========================================================================
    // 1. UTAMBULISHO WA MFUMO WA LINUX (OS & NAVIGATOR SPOOFING)
    // =========================================================================
    defineProp(navigator, 'webdriver', false);
    defineProp(navigator, 'platform', 'Linux x86_64');
    defineProp(navigator, 'oscpu', 'Linux x86_64');
    defineProp(navigator, 'vendor', 'Google Inc.');
    defineProp(navigator, 'vendorSub', '');
    defineProp(navigator, 'product', 'Gecko');
    defineProp(navigator, 'productSub', '20030107');
    defineProp(navigator, 'appCodeName', 'Mozilla');
    defineProp(navigator, 'appName', 'Netscape');
    defineProp(navigator, 'maxTouchPoints', 0);
    defineProp(navigator, 'hardwareConcurrency', 8);
    defineProp(navigator, 'deviceMemory', 16);
    defineProp(navigator, 'languages', Object.freeze(['en-US', 'en']));
    defineProp(navigator, 'language', 'en-US');
    defineProp(navigator, 'pdfViewerEnabled', true);
    defineProp(navigator, 'cookieEnabled', true);
    defineProp(navigator, 'doNotTrack', null);

    // =========================================================================
    // 2. CLIENT HINTS ZA KOMPYUTA (LOW & HIGH ENTROPY PROTECTION)
    // =========================================================================
    const linuxBrands = Object.freeze([
      Object.freeze({ brand: "Google Chrome", version: "145" }),
      Object.freeze({ brand: "Chromium", version: "145" }),
      Object.freeze({ brand: "Not.A/Brand", version: "99" })
    ]);

    const fullVersionBrands = Object.freeze([
      Object.freeze({ brand: "Google Chrome", version: "145.0.7632.110" }),
      Object.freeze({ brand: "Chromium", version: "145.0.7632.110" }),
      Object.freeze({ brand: "Not.A/Brand", version: "99.0.0.0" })
    ]);

    const getHighEntropyValuesFn = maskNative(function(hints) {
      return Promise.resolve({
        architecture: "x86",
        bitness: "64",
        brands: linuxBrands,
        formFactors: ["Desktop"],
        fullVersionList: fullVersionBrands,
        mobile: false,
        model: "",
        platform: "Linux",
        platformVersion: "6.8.0",
        uaFullVersion: "145.0.7632.110",
        wow64: false
      });
    }, 'getHighEntropyValues');

    const toJSONFn = maskNative(function() {
      return { brands: linuxBrands, mobile: false, platform: "Linux" };
    }, 'toJSON');

    const mockUAData = {
      brands: linuxBrands,
      mobile: false,
      platform: "Linux",
      getHighEntropyValues: getHighEntropyValuesFn,
      toJSON: toJSONFn
    };
    defineProp(navigator, 'userAgentData', mockUAData);

    // =========================================================================
    // 3. VIPIMO VYA MONITOR YA PC YA MEZANI (1920x1080 FULL HD)
    // =========================================================================
    defineProp(window.screen, 'width', 1920);
    defineProp(window.screen, 'height', 1080);
    defineProp(window.screen, 'availWidth', 1920);
    defineProp(window.screen, 'availHeight', 1040);
    defineProp(window.screen, 'availLeft', 0);
    defineProp(window.screen, 'availTop', 40);
    defineProp(window.screen, 'colorDepth', 24);
    defineProp(window.screen, 'pixelDepth', 24);
    defineProp(window, 'devicePixelRatio', 1);
    defineProp(window, 'outerWidth', 1920);
    defineProp(window, 'outerHeight', 1040);
    defineProp(window, 'screenX', 0);
    defineProp(window, 'screenY', 40);

    if (window.screen.orientation) {
      defineProp(window.screen.orientation, 'type', 'landscape-primary');
      defineProp(window.screen.orientation, 'angle', 0);
    }

    // =========================================================================
    // 4. KUFICHA KIPANYA (MOUSE) NA KUFUTA ALAMA ZOTE ZA KUGUSA (TOUCH)
    // =========================================================================
    const origMatchMedia = window.matchMedia;
    window.matchMedia = maskNative(function(query) {
      const q = String(query).toLowerCase();
      if (q.includes('pointer: coarse') || q.includes('any-pointer: coarse') || q.includes('hover: none')) {
        return { matches: false, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false };
      }
      if (q.includes('pointer: fine') || q.includes('any-pointer: fine') || q.includes('hover: hover')) {
        return { matches: true, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false };
      }
      return origMatchMedia.apply(this, arguments);
    }, 'matchMedia');

    ['ontouchstart', 'ontouchmove', 'ontouchend', 'ontouchcancel', 'ontouchforcechange'].forEach(evt => {
      try { delete window[evt]; } catch(e) {}
      try { delete document[evt]; } catch(e) {}
    });
    if (window.DocumentTouch) window.DocumentTouch = undefined;

    // =========================================================================
    // 5. KUZIMA VIHISI VYOTE VYA SIMU (GYROSCOPE, ACCELEROMETER, COMPASS)
    // =========================================================================
    const sensorEvents = [
      'DeviceMotionEvent', 'DeviceOrientationEvent', 'DeviceOrientationAbsoluteEvent',
      'Accelerometer', 'Gyroscope', 'LinearAccelerationSensor', 'AbsoluteOrientationSensor',
      'RelativeOrientationSensor', 'GravitySensor', 'Magnetometer'
    ];
    sensorEvents.forEach(sensor => {
      try { window[sensor] = undefined; } catch(e) {}
    });
    window.ondevicemotion = null;
    window.ondeviceorientation = null;

    // =========================================================================
    // 6. KUTENGENEZA CHROME DESKTOP RUNTIME OBJECT
    // =========================================================================
    if (!window.chrome) {
      window.chrome = {
        runtime: {
          OnInstalledReason: { INSTALL: 'install', UPDATE: 'update', CHROME_UPDATE: 'chrome_update' },
          OnRestartRequiredReason: { APP_UPDATE: 'app_update', OS_UPDATE: 'os_update', PERIODIC: 'periodic' },
          PlatformArch: { ARM: 'arm', ARM64: 'arm64', X86_32: 'x86-32', X86_64: 'x86-64' },
          PlatformOs: { ANDROID: 'android', CROS: 'cros', LINUX: 'linux', MAC: 'mac', WIN: 'win' }
        },
        loadTimes: maskNative(function() { return {}; }, 'loadTimes'),
        csi: maskNative(function() { return {}; }, 'csi'),
        app: { isInstalled: false }
      };
    }

    // =========================================================================
    // 7. WEBGL GPU SPOOFING (INTEL LINUX MESA DRIVER)
    // =========================================================================
    const spoofWebGL = (context) => {
      if (!context || !context.prototype) return;
      const origGetParameter = context.prototype.getParameter;
      context.prototype.getParameter = maskNative(function(param) {
        if (param === 37445) return 'Intel Open Source Technology Center';
        if (param === 37446) return 'Mesa Intel(R) UHD Graphics 630 (CFL GT2)';
        return origGetParameter.apply(this, arguments);
      }, 'getParameter');
    };
    spoofWebGL(window.WebGLRenderingContext);
    spoofWebGL(window.WebGL2RenderingContext);

    // =========================================================================
    // 8. CANVAS & AUDIO CONTEXT FINGERPRINT PROTECTION (MICRO-NOISE)
    // =========================================================================
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = maskNative(function() {
      try {
        const ctx = this.getContext('2d');
        if (ctx && this.width > 0 && this.height > 0) {
          const imgData = ctx.getImageData(0, 0, 1, 1);
          imgData.data[0] = imgData.data[0] ^ 1;
          ctx.putImageData(imgData, 0, 0);
        }
      } catch (e) {}
      return origToDataURL.apply(this, arguments);
    }, 'toDataURL');

    if (window.AudioBuffer && window.AudioBuffer.prototype.getChannelData) {
      const origGetChannelData = AudioBuffer.prototype.getChannelData;
      AudioBuffer.prototype.getChannelData = maskNative(function() {
        const data = origGetChannelData.apply(this, arguments);
        if (data && data.length > 0) {
          data[0] = data[0] + 0.0000001;
        }
        return data;
      }, 'getChannelData');
    }

    // =========================================================================
    // 9. BATTERY API & NETWORK CONNECTION (ETHERNET DESKTOP)
    // =========================================================================
    if (navigator.getBattery) {
      navigator.getBattery = maskNative(() => Promise.resolve({
        charging: true,
        chargingTime: 0,
        dischargingTime: Infinity,
        level: 1.0,
        addEventListener: () => {},
        removeEventListener: () => {}
      }), 'getBattery');
    }

    if (navigator.connection) {
      defineProp(navigator.connection, 'type', 'ethernet');
      defineProp(navigator.connection, 'effectiveType', '4g');
      defineProp(navigator.connection, 'downlink', 100);
      defineProp(navigator.connection, 'rtt', 15);
      defineProp(navigator.connection, 'saveData', false);
    }

    // =========================================================================
    // 10. KUZUIA WEBRTC IP LEAK NA SPEECH VOICES ZA ANDROID
    // =========================================================================
    if (window.RTCPeerConnection) {
      const origRTC = window.RTCPeerConnection;
      window.RTCPeerConnection = maskNative(function(config, constraints) {
        if (config && config.iceServers) {
          config.iceServers = [];
        }
        return new origRTC(config, constraints);
      }, 'RTCPeerConnection');
      window.RTCPeerConnection.prototype = origRTC.prototype;
    }

    if (window.speechSynthesis && window.speechSynthesis.getVoices) {
      window.speechSynthesis.getVoices = maskNative(() => [], 'getVoices');
    }

    // =========================================================================
    // 11. KUFICHA ALAMA ZOTE ZA INJECTION (FUNCTION TOSTRING MASKING)
    // =========================================================================
    const origToString = Function.prototype.toString;
    Function.prototype.toString = maskNative(function() {
      if (nativeFunctions.has(this)) {
        return nativeFunctions.get(this);
      }
      return origToString.apply(this, arguments);
    }, 'toString');

  })();
  true;
`;

// 3. Marekebisho ya Muonekano Baada ya Ukurasa Kufunguka (Mobile UI Adapter)
const UI_MOBILE_ADAPTER = `
  (function() {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
    document.head.appendChild(meta);

    const style = document.createElement('style');
    style.innerHTML = \`
      html, body, #app {
        width: 100vw !important;
        max-width: 100vw !important;
        overflow-x: hidden !important;
      }
      .two > div:nth-child(4) {
        flex: 1 0 100vmin !important;
      }
      .two {
        overflow: visible !important;
      }
    \`;
    document.head.appendChild(style);
  })();
  true;
`;

export default function WhatsAppWebView() {
  const webViewRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={styles.container}
    >
      <WebView 
        ref={webViewRef}
        source={{ 
          uri: 'https://web.whatsapp.com',
          headers: {
            'Sec-CH-UA': '"Google Chrome";v="145", "Chromium";v="145", "Not.A/Brand";v="99"',
            'Sec-CH-UA-Mobile': '?0',
            'Sec-CH-UA-Platform': '"Linux"',
            'Sec-CH-UA-Platform-Version': '"6.8.0"',
            'Sec-CH-UA-Arch': '"x86"',
            'Sec-CH-UA-Bitness': '"64"',
            'Sec-CH-UA-Model': '""',
            'Accept-Language': 'en-US,en;q=0.9',
            'X-Requested-With': ''
          }
        }}
        style={styles.webview}
        userAgent={LINUX_DESKTOP_USER_AGENT}
        injectedJavaScriptBeforeContentLoaded={ULTIMATE_LINUX_SHIELD}
        injectedJavaScript={UI_MOBILE_ADAPTER}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        databaseEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
        cacheEnabled={true}
        incognito={false}
        cacheMode="LOAD_DEFAULT"
        androidLayerType="hardware"
        allowsInlineMediaPlayback={true}
        mixedContentMode="compatibility"
        mediaPlaybackRequiresUserAction={false}
        allowsProtectedMedia={true}
        scalesPageToFit={true} 
        scrollEnabled={true}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
      />

      {isLoading && (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#00a884" />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111b21',
  },
  webview: {
    flex: 1,
    backgroundColor: '#111b21',
  },
  loaderContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111b21',
  },
});
