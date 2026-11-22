import { View, Text, StyleSheet } from "react-native";

interface AppHeaderProps {
  title: string;
  version?: string;
}

export default function AppHeader({
  title,
  version = 'vision "1.0.0 arm64-v8a"',
}: AppHeaderProps) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.version}>{version}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#0a0f19",
    borderBottomWidth: 1,
    borderBottomColor: "#162238",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
  },
  version: {
    color: "#00f2fe",
    fontSize: 12,
    fontWeight: "600",
  },
});
