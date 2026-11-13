// src/components/WhatsAppWebView.jsx
import React, { useRef, useState } from 'react';
import { View, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { EDGE_USER_AGENT, FIXED_ZOOM_JS, WEBVIEW_CONFIG, webViewStyles } from '../config';

export default function WhatsAppWebView() {
  const webViewRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={webViewStyles.container}
    >
      <WebView 
        ref={webViewRef}
        source={{ uri: 'https://web.whatsapp.com' }}
        style={webViewStyles.webview}
        userAgent={EDGE_USER_AGENT}
        injectedJavaScript={FIXED_ZOOM_JS}
        {...WEBVIEW_CONFIG}
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
      />

      {isLoading && (
        <View style={webViewStyles.loaderContainer}>
          <ActivityIndicator size="large" color="#00a884" />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
