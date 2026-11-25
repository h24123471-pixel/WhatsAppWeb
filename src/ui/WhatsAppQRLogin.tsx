import { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import {
  DEFAULT_RAILWAY_URL,
  initQRSession,
  fetchQRCode,
  QrResponse,
} from "../services/api";
import { saveSessionData } from "../services/sessionStorage";

let QRCodeSvg: React.ComponentType<{
  value: string;
  size?: number;
  backgroundColor?: string;
  color?: string;
}> | null = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const qrMod = require("react-native-qrcode-svg");
  QRCodeSvg = qrMod?.default || qrMod;
} catch {
  QRCodeSvg = null;
}

export interface WhatsAppQRLoginProps {
  activeServerUrl?: string;
  onSwitchToPhone?: () => void;
  onSuccess?: () => void;
}

export default function WhatsAppQRLogin({
  activeServerUrl = DEFAULT_RAILWAY_URL,
  onSwitchToPhone,
  onSuccess,
}: WhatsAppQRLoginProps) {
  const [stayLoggedIn, setStayLoggedIn] = useState<boolean>(true);
  const [qrData, setQrData] = useState<string>("");
  const [sessionId, setSessionId] = useState<string>("");
  const [isLoadingQr, setIsLoadingQr] = useState<boolean>(true);
  const [qrError, setQrError] = useState<string>("");

  const hasQrRef = useRef<boolean>(false);
  const sessionIdRef = useRef<string>("");

  useEffect(() => {
    hasQrRef.current = Boolean(qrData);
  }, [qrData]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  const extractQrValue = (data: QrResponse | null | undefined): string => {
    return (
      data?.qr ||
      data?.qr_code ||
      data?.qrCode ||
      data?.qrDataUrl ||
      data?.url ||
      data?.code ||
      ""
    );
  };

  const formatErrorMessage = (error: unknown, fallback: string): string => {
    const rawMsg = error instanceof Error ? error.message : "";
    if (rawMsg.includes("Server Node") || rawMsg.includes("Railway")) {
      return "This Server Node is currently offline or unavailable on Railway. Please select another Server Node.";
    }
    return rawMsg || fallback;
  };

  const initAndFetchFirstQr = useCallback(
    async (isRetry = false, isMountedRef?: { current: boolean }) => {
      setIsLoadingQr(true);
      setQrError("");
      if (isRetry) {
        setQrData("");
        hasQrRef.current = false;
      }

      try {
        const initRes = await initQRSession(activeServerUrl).catch(() => null);
        if (isMountedRef && !isMountedRef.current) return;

        if (initRes?.sessionId) {
          const nextSid = String(initRes.sessionId);
          setSessionId(nextSid);
          sessionIdRef.current = nextSid;
        }

        const data = await fetchQRCode(activeServerUrl);
        if (isMountedRef && !isMountedRef.current) return;

        const rawQr = extractQrValue(data);
        if (rawQr) {
          setQrData(rawQr);
          hasQrRef.current = true;
          setQrError("");
          if (!isMountedRef || isMountedRef.current) {
            setIsLoadingQr(false);
          }
        } else {
          setQrError("");
          if (!isMountedRef || isMountedRef.current) {
            setIsLoadingQr(true);
          }
        }
      } catch (error) {
        if (isMountedRef && !isMountedRef.current) return;
        if (!hasQrRef.current || isRetry) {
          setQrError(
            formatErrorMessage(
              error,
              "Failed to load QR Code. Please check your connection or switch server node."
            )
          );
        }
        if (!isMountedRef || isMountedRef.current) {
          setIsLoadingQr(false);
        }
      }
    },
    [activeServerUrl]
  );

  useEffect(() => {
    const isMountedRef = { current: true };
    initAndFetchFirstQr(false, isMountedRef);

    const interval = setInterval(async () => {
      try {
        const data = await fetchQRCode(activeServerUrl);
        if (!isMountedRef.current) return;

        if (data?.sessionId) {
          const nextSid = String(data.sessionId);
          setSessionId(nextSid);
          sessionIdRef.current = nextSid;
        }

        const rawQr = extractQrValue(data);
        if (rawQr) {
          setQrData(rawQr);
          hasQrRef.current = true;
          setQrError("");
          setIsLoadingQr(false);
        }

        const isConnected = Boolean(
          data?.authenticated || data?.connected || data?.status === "connected"
        );

        if (isConnected) {
          clearInterval(interval);
          await saveSessionData({
            sessionId:
              data?.sessionId || sessionIdRef.current || `qr-${Date.now()}`,
            method: "qr",
            stayLoggedIn,
            linkedAt: Date.now(),
          });
          if (isMountedRef.current && onSuccess) {
            onSuccess();
          }
        }
      } catch {
        // Inaendelea ku-poll kila baada ya sekunde 3
      }
    }, 3000);

    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
    };
  }, [activeServerUrl, stayLoggedIn, initAndFetchFirstQr, onSuccess]);

  const isDirectImageUri =
    Boolean(qrData) &&
    (qrData.startsWith("data:image") || qrData.startsWith("http"));

  const fallbackQrUri =
    qrData && !isDirectImageUri && !QRCodeSvg
      ? `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(
          qrData
        )}`
      : null;

  const hasRenderableQr =
    Boolean(qrData) &&
    (isDirectImageUri || Boolean(QRCodeSvg) || Boolean(fallbackQrUri));

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContainer}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.topBar}>
        <Text style={styles.waLogo}>WA</Text>
        <Text style={styles.waBrand}>WhatsApp</Text>
      </View>

      <View style={styles.mainWrap}>
        <View style={styles.authCard}>
          <View style={styles.view}>
            <TouchableOpacity
              style={styles.qrWrapper}
              activeOpacity={0.85}
              onPress={() => {
                if (qrError) {
                  initAndFetchFirstQr(true);
                }
              }}
            >
              {qrError ? (
                <View style={styles.qrStatusBox}>
                  <Text style={styles.qrErrorTitle}>Failed to load QR Code</Text>
                  <Text style={styles.qrErrorText}>{qrError}</Text>
                  <Text style={styles.qrRetryHint}>Tap to retry</Text>
                </View>
              ) : hasRenderableQr ? (
                isDirectImageUri ? (
                  <Image
                    source={{ uri: qrData }}
                    style={styles.qrImage}
                    resizeMode="contain"
                    onError={() => {
                      setQrData("");
                      hasQrRef.current = false;
                      setQrError("Failed to load QR image. Tap to retry.");
                    }}
                  />
                ) : QRCodeSvg ? (
                  <QRCodeSvg
                    value={qrData}
                    size={196}
                    backgroundColor="#ffffff"
                    color="#111b21"
                  />
                ) : fallbackQrUri ? (
                  <Image
                    source={{ uri: fallbackQrUri }}
                    style={styles.qrImage}
                    resizeMode="contain"
                    onError={() => {
                      setQrData("");
                      hasQrRef.current = false;
                      setQrError("Failed to render QR code. Tap to retry.");
                    }}
                  />
                ) : null
              ) : (
                <View style={styles.qrStatusBox}>
                  <ActivityIndicator size="large" color="#25d366" />
                  <Text style={styles.qrLoadingText}>
                    {isLoadingQr
                      ? "Initializing WhatsApp Session..."
                      : "Loading QR Code..."}
                  </Text>
                </View>
              )}

              {!qrError && hasRenderableQr ? (
                <View style={styles.qrCenterBadge}>
                  <Text style={styles.qrCenterIconText}>WA</Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <Text style={styles.cardTitle}>Scan to log in</Text>

            <View style={styles.steps}>
              <View style={styles.stepLine} />

              <View style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>1</Text>
                </View>
                <Text style={styles.stepText}>
                  Scan the QR code with your phone&apos;s camera
                </Text>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>2</Text>
                </View>
                <View style={styles.stepTwoContent}>
                  <Text style={styles.stepText}>
                    Tap the link to open{" "}
                    <Text style={styles.boldText}>WhatsApp</Text>
                  </Text>
                  <View style={styles.inlineWaIcon}>
                    <Text style={styles.inlineWaIconText}>WA</Text>
                  </View>
                </View>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>3</Text>
                </View>
                <Text style={styles.stepText}>
                  Scan the QR code again to link to your account
                </Text>
              </View>
            </View>

            <View style={styles.helpLinkWrap}>
              <TouchableOpacity
                style={styles.greenUnderlineLinkBtn}
                onPress={() => initAndFetchFirstQr(true)}
              >
                <Text style={styles.greenUnderlineLinkText}>Need help?</Text>
                <Text style={styles.arrowSmall}>↗</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.stayLogged}
              onPress={() => setStayLoggedIn((prev) => !prev)}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.checkboxBox,
                  stayLoggedIn && styles.checkboxBoxChecked,
                ]}
              >
                {stayLoggedIn ? (
                  <Text style={styles.checkmarkText}>✓</Text>
                ) : null}
              </View>
              <Text style={styles.stayLoggedText}>
                Stay logged in on this browser
              </Text>
              <Text style={styles.infoIconText}>ⓘ</Text>
            </TouchableOpacity>

            {onSwitchToPhone ? (
              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={onSwitchToPhone}
              >
                <Text style={styles.greenUnderlineLinkText}>
                  Log in with phone number
                </Text>
                <Text style={styles.chevronRight}>›</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <View style={styles.belowCard}>
          <View style={styles.signupRow}>
            <Text style={styles.signupText}>
              Don&apos;t have a WhatsApp account?{" "}
            </Text>
            <TouchableOpacity
              style={styles.greenUnderlineLinkBtn}
              onPress={() => {}}
            >
              <Text style={styles.greenUnderlineLinkText}>Get started</Text>
              <Text style={styles.arrowSmall}>↗</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.encRow}>
            <Text style={styles.lockIconText}>🔒</Text>
            <Text style={styles.encText}>
              Your personal messages are end-to-end encrypted
            </Text>
          </View>

          <Text style={styles.termsRow}>Terms & Privacy Policy</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
    backgroundColor: "#fcf5eb",
  },
  topBar: {
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  waLogo: {
    color: "#25d366",
    fontSize: 24,
    fontWeight: "800",
  },
  waBrand: {
    color: "#25d366",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  mainWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  authCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#111b21",
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  view: {
    width: "100%",
    alignItems: "center",
  },
  qrWrapper: {
    width: 210,
    height: 210,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  qrImage: {
    width: "100%",
    height: "100%",
  },
  qrStatusBox: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  qrLoadingText: {
    fontSize: 13,
    color: "#3b4a54",
    textAlign: "center",
  },
  qrErrorTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#dc2626",
    textAlign: "center",
  },
  qrErrorText: {
    fontSize: 12,
    color: "#dc2626",
    textAlign: "center",
  },
  qrRetryHint: {
    fontSize: 11.5,
    color: "#54656f",
    textAlign: "center",
  },
  qrCenterBadge: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  qrCenterIconText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111b21",
  },
  cardTitle: {
    fontSize: 28,
    fontWeight: "400",
    color: "#111b21",
    marginBottom: 22,
    textAlign: "center",
  },
  steps: {
    width: "100%",
    maxWidth: 320,
    gap: 16,
    marginBottom: 18,
    position: "relative",
  },
  stepLine: {
    position: "absolute",
    left: 10.5,
    top: 22,
    bottom: 22,
    width: 1,
    backgroundColor: "#d1d7db",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    position: "relative",
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#8696a0",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    zIndex: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#111b21",
  },
  stepText: {
    flex: 1,
    fontSize: 14.5,
    color: "#111b21",
  },
  boldText: {
    fontWeight: "700",
    color: "#111b21",
  },
  stepTwoContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  inlineWaIcon: {
    backgroundColor: "#25d366",
    width: 20,
    height: 20,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 3,
  },
  inlineWaIconText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
  },
  helpLinkWrap: {
    width: "100%",
    maxWidth: 320,
    marginBottom: 22,
  },
  greenUnderlineLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderBottomWidth: 2,
    borderBottomColor: "#25d366",
    paddingBottom: 2,
  },
  greenUnderlineLinkText: {
    color: "#111b21",
    fontSize: 14,
    fontWeight: "500",
  },
  arrowSmall: {
    fontSize: 12,
    color: "#111b21",
  },
  stayLogged: {
    width: "100%",
    maxWidth: 320,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 24,
  },
  checkboxBox: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "#54656f",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxBoxChecked: {
    backgroundColor: "#25d366",
    borderColor: "#25d366",
  },
  checkmarkText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 13,
  },
  stayLoggedText: {
    fontSize: 14,
    color: "#111b21",
  },
  infoIconText: {
    color: "#54656f",
    fontSize: 13,
  },
  switchLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  chevronRight: {
    fontSize: 16,
    color: "#111b21",
    fontWeight: "600",
  },
  belowCard: {
    marginTop: 24,
    alignItems: "center",
    gap: 14,
  },
  signupRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
  },
  signupText: {
    fontSize: 14.5,
    color: "#111b21",
  },
  encRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  lockIconText: {
    fontSize: 11,
    color: "#54656f",
  },
  encText: {
    fontSize: 13,
    color: "#54656f",
  },
  termsRow: {
    fontSize: 12,
    color: "#54656f",
    textAlign: "center",
  },
});
