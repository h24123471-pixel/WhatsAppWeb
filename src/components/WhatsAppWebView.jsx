// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

// User Agent ya Microsoft Edge ya kompyuta ili WhatsApp Web ikubali kufunguka
const EDGE_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0";

// Script ya kuifinya (zoom out) na kuzuia mtu asifanye zoom kwa vidole
const FIXED_ZOOM_JS = `
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=0.85, maximum-scale=0.85, user-scalable=no';
  document.getElementsByTagName('head')[0].appendChild(meta);

  const style = document.createElement('style');
  style.innerHTML = \`
      body {
          zoom: 85%;
          touch-action: pan-x pan-y; /* Inazuia multi-touch gestures zisizotakiwa */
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
        userAgent={EDGE_USER_AGENT}
        injectedJavaScript={FIXED_ZOOM_JS}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
        cacheEnabled={true}
        incognito={false}
        cacheMode="LOAD_DEFAULT"
        androidLayerType="hardware"
        allowsInlineMediaPlayback={true}
        mixedContentMode="always"
        geolocationEnabled={true}
        mediaPlaybackRequiresUserAction={false}
        allowsProtectedMedia={true}
        // Hapa ndipo tunapozuia zoom kabisa kwenye kiwango cha WebView ya simu
        scalesPageToFit={false} 
        minimumZoomScale={1}
        maximumZoomScale={1}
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
