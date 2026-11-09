import React, { useState } from 'react';
import { StyleSheet, Text, View, SafeAreaView, StatusBar, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#111b21" barStyle="light-content" />
      
      {/* Sehemu ya Juu (Header ya App) */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>WhatsApp Web Pro</Text>
        <Text style={styles.headerSubtitle}>Modded Edition</Text>
      </View>

      {/* Sehemu ya Kuonyesha WhatsApp Web ndani ya WebView */}
      <View style={styles.webviewContainer}>
        {!isLoaded && (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#00a884" />
            <Text style={styles.loaderText}>Inapakia WhatsApp Web...</Text>
          </View>
        )}
        
        <WebView 
          source={{ uri: 'https://web.whatsapp.com' }}
          style={styles.webview}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          sharedCookiesEnabled={true}
          thirdPartyCookiesEnabled={true}
          onLoadEnd={() => setIsLoaded(true)}
          // Ruhusu kamera na microphone kwa ajili ya QR Code na Voice notes
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111b21',
  },
  header: {
    height: 50,
    backgroundColor: '#202c33',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#222d34',
  },
  headerTitle: {
    color: '#e9edef',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#00a884',
    fontSize: 12,
  },
  webviewContainer: {
    flex: 1,
    backgroundColor: '#111b21',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111b21',
    zIndex: 10,
  },
  loaderText: {
    color: '#8696a0',
    marginTop: 10,
    fontSize: 14,
  },
});
