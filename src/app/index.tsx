import { useState } from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import AppHeader from "../components/AppHeader";
import QrCode from "../ui/qrcode";
import PairingCode from "../ui/pairingcode";
import Home from "../ui/home";

type Screen = "menu" | "qrcode" | "pairingcode" | "home";

export default function Index() {
  const [screen, setScreen] = useState<Screen>("menu");

  if (screen === "qrcode") {
    return (
      <QrCode
        onBack={() => setScreen("menu")}
        onSuccess={() => setScreen("home")}
      />
    );
  }

  if (screen === "pairingcode") {
    return (
      <PairingCode
        onBack={() => setScreen("menu")}
        onSuccess={() => setScreen("home")}
      />
    );
  }

  if (screen === "home") {
    return <Home onLogout={() => setScreen("menu")} />;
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
