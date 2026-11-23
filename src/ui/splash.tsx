import { useEffect, useRef, useState, useCallback } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import { fetchServerState } from "../services/api";

export type AuthDestination = "home" | "auth";

interface SplashScreenProps {
  hasSessionAndKeys: boolean;
  onSyncChatsAndHistory?: () => Promise<void>;
  onFinish: (destination: AuthDestination) => void;
}

export default function Splash({
  hasSessionAndKeys,
  onSyncChatsAndHistory,
  onFinish,
}: SplashScreenProps) {
  const [statusLabel, setStatusLabel] = useState<string>("");
  const progressAnim = useRef(new Animated.Value(0)).current;
  const finishedRef = useRef<boolean>(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navigateTo = useCallback(
    (dest: AuthDestination) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        onFinish(dest);
      }, 150);
    },
    [onFinish]
  );

  useEffect(() => {
    let cancelled = false;
    finishedRef.current = false;

    const animateProgress = (toValue: number, duration: number): Promise<void> =>
      new Promise((resolve) => {
        Animated.timing(progressAnim, {
          toValue,
          duration,
          useNativeDriver: false,
        }).start(() => resolve());
      });

    async function runSplashFlow() {
      // 1. Kama hakuna session ID na keys kwenye cache: bar haijai kabisa, inaenda moja kwa moja kwenye WhatsAppWebLogin ("auth")
      if (!hasSessionAndKeys) {
        progressAnim.stopAnimation();
        progressAnim.setValue(0);
        setStatusLabel("");

        await new Promise<void>((r) => {
          timeoutRef.current = setTimeout(r, 450);
        });

        if (!cancelled) {
          navigateTo("auth");
        }
        return;
      }

      // 2. Kama session ID na keys zipo kwenye cache: bar inajaa huku ikifetch chats & history kutoka server
      try {
        setStatusLabel("Connecting & syncing chats...");
        await animateProgress(0.45, 500);
        if (cancelled) return;

        await fetchServerState();
        if (cancelled) return;

        setStatusLabel("Fetching chat history...");
        await animateProgress(0.85, 600);
        if (cancelled) return;

        if (onSyncChatsAndHistory) {
          await onSyncChatsAndHistory();
        } else {
          await new Promise<void>((r) => {
            timeoutRef.current = setTimeout(r, 450);
          });
        }

        if (cancelled) return;

        await animateProgress(1, 250);
        if (cancelled) return;

        setStatusLabel("Ready");
        navigateTo("home");
      } catch {
        if (cancelled) return;
        // Kama session haikubaliki au seva haikufikiwa, simamisha kujaza na mpeleke kwenye WhatsAppWebLogin ("auth")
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
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [hasSessionAndKeys, onSyncChatsAndHistory, navigateTo, progressAnim]);

  const widthInterpolated = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.container}>
      <View style={styles.centerBlock}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>WA</Text>
        </View>

        <Text style={styles.brandText}>WhatsApp</Text>

        {hasSessionAndKeys ? (
          <>
            <View style={styles.progressTrack}>
              <Animated.View
                style={[styles.progressFill, { width: widthInterpolated }]}
              />
            </View>
            {statusLabel ? (
              <Text style={styles.statusText}>{statusLabel}</Text>
            ) : null}
          </>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>End-to-end encrypted</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f5f5",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 44,
    paddingHorizontal: 24,
  },
  centerBlock: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: "#cfd6d9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  iconText: {
    color: "#b8c1c6",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  brandText: {
    color: "#667781",
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 16,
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
  },
  footer: {
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: "#8696a0",
  },
});
