// App.js
import React from 'react';
import { StyleSheet, SafeAreaView, StatusBar } from 'react-native';
import WhatsAppWebView from './src/components/WhatsAppWebView';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0078D7" />
      <WhatsAppWebView />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0078D7',
  },
});
