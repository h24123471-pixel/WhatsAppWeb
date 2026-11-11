// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { EDGE_USER_AGENT, WHATSAPP_INJECTED_JS } from '../config/constants';

export default function WhatsAppWebView() {
  const webViewRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);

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
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
      />

      {isLoading && (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#0078D7" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  webview: {
    flex: 1,
  },
  loaderContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
});
        
