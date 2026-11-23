import { useState, useCallback } from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import AppHeader from "../components/AppHeader";
import Splash, { AuthDestination } from "../ui/splash";
import QrCode from "../ui/qrcode";
import PairingCode from "../ui/pairingcode";
import Home from "../ui/home";

type Screen = "splash" | "menu" | "qrcode" | "pairingcode" | "home";

export default function Index() {
  const [screen, setScreen] = useState<Screen>("splash");
  // Badilisha hii kuwa true ukishahifadhi session ID & keys kwenye storage/cache
  const [hasSessionAndKeys, setHasSessionAndKeys] = useState<boolean>(false);

  const handleSplashFinish = useCallback((destination: AuthDestination) => {
    setScreen(destination === "home" ? "home" : "menu");
  }, []);

  const handleAuthSuccess = useCallback(() => {
    setHasSessionAndKeys(true);
    setScreen("home");
  }, []);

  const handleLogout = useCallback(() => {
    setHasSessionAndKeys(false);
    setScreen("menu");
  }, []);

  if (screen === "splash") {
    return (
      <Splash
        hasSessionAndKeys={hasSessionAndKeys}
        onFinish={handleSplashFinish}
      />
    );
  }

  if (screen === "qrcode") {
    return (
      <QrCode
        onBack={() => setScreen("menu")}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (screen === "pairingcode") {
    return (
      <PairingCode
        onBack={() => setScreen("menu")}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (screen === "home") {
    return <Home onLogout={handleLogout} />;
  }

  return (
    <View style={styles.container}>
      <AppHeader title="WhatsAppWeb" />

      <View style={styles.body}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => setScreen("qrcode")}
        >
          <Text style={styles.buttonText}>QR Code</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={() => setScreen("pairingcode")}
        >
          <Text style={styles.buttonText}>Pairing Code</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030712",
  },
  body: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
    gap: 12,
  },
  button: {
    backgroundColor: "#10b981",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#030712",
    fontSize: 15,
    fontWeight: "700",
  },
});
