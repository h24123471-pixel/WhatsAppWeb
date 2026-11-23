import { useState, useEffect, useCallback } from "react";
import { View, StyleSheet } from "react-native";
import Splash, { AuthDestination } from "../ui/splash";
import WhatsAppWebLogin from "../ui/WhatsAppWebLogin";
import Home from "../ui/home";
import { hasStoredSession, clearSessionData } from "../services/sessionStorage";

type Screen = "splash" | "auth" | "home";

export default function Index() {
  const [screen, setScreen] = useState<Screen>("splash");
  const [hasSessionAndKeys, setHasSessionAndKeys] = useState<boolean>(false);
  const [cacheChecked, setCacheChecked] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    async function inspectSecureStorage() {
      const exists = await hasStoredSession();
      if (active) {
        setHasSessionAndKeys(exists);
        setCacheChecked(true);
      }
    }

    inspectSecureStorage();
    return () => {
      active = false;
    };
  }, []);

  const handleSplashFinish = useCallback((destination: AuthDestination) => {
    setScreen(destination === "home" ? "home" : "auth");
  }, []);

  const handleAuthSuccess = useCallback(() => {
    setHasSessionAndKeys(true);
    setScreen("home");
  }, []);

  const handleLogout = useCallback(async () => {
    await clearSessionData();
    setHasSessionAndKeys(false);
    setScreen("auth");
  }, []);

  if (screen === "splash") {
    if (!cacheChecked) {
      return <View style={styles.container} />;
    }

    return (
      <Splash
        hasSessionAndKeys={hasSessionAndKeys}
        onFinish={handleSplashFinish}
      />
    );
  }

  if (screen === "home") {
    return <Home onLogout={handleLogout} />;
  }

  return (
    <WhatsAppWebLogin
      onSuccess={handleAuthSuccess}
      onBack={() => setScreen("splash")}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030712",
  },
});
