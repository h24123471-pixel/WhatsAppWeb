// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

// 1. Tumia User-Agent mpya ya Linux Desktop Chrome (Toleo jipya la 2026/2027)
const LINUX_DESKTOP_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 2. Hii inaendeshwa KABLA ukurasa wa WhatsApp haujapakia ili kuficha alama zote za Android
const BEFORE_LOAD_JS = `
  Object.defineProperty(navigator, 'platform', {
    get: function () { return 'Linux x86_64'; }
  });
  
  Object.defineProperty(navigator, 'maxTouchPoints', {
    get: function () { return 0; }
  });

  // Ondoa alama za Android WebView (Client Hints)
  if (navigator.userAgentData) {
    Object.defineProperty(navigator, 'userAgentData', {
      get: function () { return undefined; }
    });
  }
  true;
`;

// 3. Hii inarekebisha muonekano BAADA ya ukurasa kupakia (Kuzuia horizontal scroll)
const AFTER_LOAD_JS = `
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
  document.getElementsByTagName('head')[0].appendChild(meta);

  const style = document.createElement('style');
  style.innerHTML = \`
      html, body {
          width: 100% !important;
          max-width: 100% !important;
          overflow-x: hidden !important;
      }
  \`;
  document.head.appendChild(style);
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
        source={{ uri: 'https://web.whatsapp.com' }}
        style={styles.webview}
        userAgent={LINUX_DESKTOP_USER_AGENT}
        injectedJavaScriptBeforeContentLoaded={BEFORE_LOAD_JS}
        injectedJavaScript={AFTER_LOAD_JS}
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
