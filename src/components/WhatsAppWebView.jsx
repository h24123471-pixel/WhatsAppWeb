// src/components/WhatsAppWebView.jsx
import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { EDGE_USER_AGENT, WHATSAPP_INJECTED_JS } from '../config/constants';

export default function WhatsAppWebView() {
  const webViewRef = useRef(null);

  return (
    <View style={styles.container}>
      <WebView 
        ref={webViewRef}
        source={{ uri: 'https://web.whatsapp.com' }}
        style={styles.webview}
        userAgent={EDGE_USER_AGENT}
        injectedJavaScript={WHATSAPP_INJECTED_JS}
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
        scalesPageToFit={true}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111b21', // Rangi ya giza ya WhatsApp isilete ukali wa rangi
  },
  webview: {
    flex: 1,
  },
});
