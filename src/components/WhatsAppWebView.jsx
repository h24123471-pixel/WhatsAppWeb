// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { EDGE_USER_AGENT, COMBINED_WHATSAPP_JS } from '../config';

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
        injectedJavaScript={COMBINED_WHATSAPP_JS}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
        cacheEnabled={true}
        incognito={false}
        cacheMode="LOAD_CACHE_ELSE_NETWORK"
        androidLayerType="hardware"
        allowsInlineMediaPlayback={true}
        mixedContentMode="always"
        geolocationEnabled={true}
        mediaPlaybackRequiresUserAction={false}
        allowsProtectedMedia={true}
        scalesPageToFit={true}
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
