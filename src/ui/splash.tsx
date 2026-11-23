import { useEffect, useRef, useState, useCallback } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import { fetchServerState } from "../services/api";

export type AuthDestination = "home" | "auth";

interface SplashScreenProps {
  hasSessionAndKeys: boolean;
  onSyncChatsAndHistory?: () => Promise<void>;
  onFinish: (destination: AuthDestination) => void;
}

const INITIAL_DELAY_MS = 3000;

export default function Splash({
  hasSessionAndKeys,
  onSyncChatsAndHistory,
  onFinish,
}: SplashScreenProps) {
  const [statusLabel, setStatusLabel] = useState<string>("");
  const progressAnim = useRef(new Animated.Value(0)).current;
  const finishedRef = useRef<boolean>(false);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
  };

  const navigateTo = useCallback(
    (dest: AuthDestination) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      if (navTimerRef.current) {
        clearTimeout(navTimerRef.current);
      }

      navTimerRef.current = setTimeout(() => {
        onFinish(dest);
      }, 150);
    },
    [onFinish]
  );

  useEffect(() => {
    let cancelled = false;
    finishedRef.current = false;

    const waitMs = (ms: number): Promise<void> =>
      new Promise((resolve) => {
        if (delayTimerRef.current) {
          clearTimeout(delayTimerRef.current);
        }
        delayTimerRef.current = setTimeout(resolve, ms);
      });

    const animateProgress = (toValue: number, duration: number): Promise<void> =>
      new Promise((resolve) => {
        Animated.timing(progressAnim, {
          toValue,
          duration,
          useNativeDriver: false,
        }).start(() => resolve());
      });

    async function runSplashFlow() {
      progressAnim.stopAnimation();
      progressAnim.setValue(0);
      setStatusLabel("");

      // Inasubiri sekunde 3 inapoonekana kabla ya kuanza
      await waitMs(INITIAL_DELAY_MS);
      if (cancelled) return;

      // Kama hakuna session ID na keys: bar haijai, inaenda moja kwa moja kwenye auth
      if (!hasSessionAndKeys) {
        navigateTo("auth");
        return;
      }

      // Kama session ID na keys zipo: bar inajaza huku ikifetch chats & history kutoka server
      try {
        await animateProgress(0.6, 450);
        if (cancelled) return;

        await fetchServerState();
        if (cancelled) return;

        await animateProgress(0.9, 450);
        if (cancelled) return;

        if (onSyncChatsAndHistory) {
          await onSyncChatsAndHistory();
        } else {
          await waitMs(400);
        }

        if (cancelled) return;

        await animateProgress(1, 200);
        if (cancelled) return;

        setStatusLabel("complet");
        navigateTo("home");
      } catch {
        if (cancelled) return;
        progressAnim.stopAnimation();
        progressAnim.setValue(0);
        setStatusLabel("");
        navigateTo("auth");
      }
    }

    runSplashFlow();

    return () => {
      cancelled = true;
      progressAnim.stopAnimation();
      clearTimers();
    };
  }, [hasSessionAndKeys, onSyncChatsAndHistory, navigateTo, progressAnim]);

  const widthInterpolated = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.container}>
      <View style={styles.loaderWrapper}>
        <Svg width={46} height={46} viewBox="0 0 24 24" style={styles.brandIcon}>
          <Circle cx={12} cy={12} r={10} fill="#cfd6d9" />
          <Path
            d="M8.5 7.5c.3-.6.7-.7 1.1-.7h.7c.3 0 .6.1.7.4l.7 1.7c.1.3.1.6-.1.8l-.5.6c.6 1.1 1.4 1.9 2.5 2.5l.6-.5c.2-.2.5-.2.8-.1l1.7.7c.3.1.4.4.4.7v.7c0 .4-.1.8-.7 1.1-.6.3-1.4.3-2.5-.1-1.4-.5-2.9-1.6-4.1-2.8-1.2-1.2-2.3-2.7-2.8-4.1-.4-1.1-.4-1.9-.1-2.5z"
            fill="#f4f5f5"
          />
        </Svg>

        <Text style={styles.brandName}>WhatsApp</Text>

        {hasSessionAndKeys ? (
          <>
            <View style={styles.progressTrack}>
              <Animated.View
                style={[styles.progressFill, { width: widthInterpolated }]}
              />
            </View>
            <Text style={styles.statusText}>{statusLabel}</Text>
          </>
        ) : null}
      </View>

      <View style={styles.encFooter}>
        <Svg width={11} height={11} viewBox="0 0 24 24">
          <Path
            d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4V7z"
            fill="#8696a0"
          />
        </Svg>
        <Text style={styles.encText}>End-to-end encrypted</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f5f5",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  loaderWrapper: {
    width: "100%",
    maxWidth: 340,
    padding: 24,
    alignItems: "center",
  },
  brandIcon: {
    marginBottom: 10,
  },
  brandName: {
    fontSize: 16,
    fontWeight: "500",
    color: "#667781",
    marginBottom: 16,
    letterSpacing: 0.2,
  },
  progressTrack: {
    width: 240,
    height: 3,
    backgroundColor: "#d9dfe2",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#00a884",
    borderRadius: 999,
  },
  statusText: {
    marginTop: 10,
    fontSize: 12,
    color: "#8696a0",
    minHeight: 16,
  },
  encFooter: {
    position: "absolute",
    bottom: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  encText: {
    fontSize: 13,
    color: "#8696a0",
  },
});
