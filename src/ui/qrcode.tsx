import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { router } from "expo-router";
import AppHeader from "../components/AppHeader";

export default function Index() {
  return (
    <View style={styles.container}>
      <AppHeader title="WhatsAppWeb" />

      <View style={styles.body}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push("/qrcode")}
        >
          <Text style={styles.buttonText}>QR Code</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push("/pairingcode")}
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
