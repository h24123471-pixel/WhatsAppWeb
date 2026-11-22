import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import AppHeader from "../components/AppHeader";

interface PairingCodeProps {
  onBack: () => void;
  onSuccess: () => void;
}

export default function PairingCode({ onBack, onSuccess }: PairingCodeProps) {
  const [code, setCode] = useState<string>("---- ----");

  return (
    <View style={styles.container}>
      <AppHeader title="Pairing Code" />

      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.code}>{code}</Text>

          <TouchableOpacity
            style={styles.button}
            onPress={() => setCode("A8K2 9M4P")}
          >
            <Text style={styles.buttonText}>Pair Code</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={onSuccess}>
            <Text style={styles.secondaryText}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={onBack}>
            <Text style={styles.secondaryText}>Rudi</Text>
          </TouchableOpacity>
        </View>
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
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    backgroundColor: "#0a0f19",
    borderWidth: 1,
    borderColor: "#162238",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  code: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 3,
  },
  button: {
    width: "100%",
    backgroundColor: "#10b981",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#030712",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    paddingVertical: 6,
  },
  secondaryText: {
    color: "#94a3b8",
    fontSize: 13,
    fontWeight: "600",
  },
});
