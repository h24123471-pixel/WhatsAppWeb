import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import AppHeader from "../components/AppHeader";

interface HomeProps {
  onLogout: () => void;
}

export default function Home({ onLogout }: HomeProps) {
  return (
    <View style={styles.container}>
      <AppHeader title="WhatsAppWeb" />

      <View style={styles.body}>
        <TouchableOpacity style={styles.button} onPress={onLogout}>
          <Text style={styles.buttonText}>Pair</Text>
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
    justifyContent: "flex-end",
    padding: 16,
  },
  button: {
    backgroundColor: "#0a0f19",
    borderWidth: 1,
    borderColor: "#162238",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
});
