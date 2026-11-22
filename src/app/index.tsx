import { View, StyleSheet } from "react-native";
import AppHeader from "../components/AppHeader";

export default function Index() {
  return (
    <View style={styles.container}>
      <AppHeader title="WhatsAppWeb" />
      <View style={styles.body} />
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
  },
});
