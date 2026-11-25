import { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import {
  DEFAULT_RAILWAY_URL,
  getPairCode,
  PairCodeResponse,
} from "../services/api";
import { saveSessionData } from "../services/sessionStorage";

export interface WhatsAppPhoneLoginProps {
  activeServerUrl?: string;
  onSwitchToQr?: () => void;
  onSuccess?: () => void;
}

export default function WhatsAppPhoneLogin({
  activeServerUrl = DEFAULT_RAILWAY_URL,
  onSwitchToQr,
  onSuccess,
}: WhatsAppPhoneLoginProps) {
  const [stayLoggedIn] = useState<boolean>(true);
  const [countryCode, setCountryCode] = useState<string>("+255");
  const [phoneValue, setPhoneValue] = useState<string>("+255 ");

  const [pairingCode, setPairingCode] = useState<string>("");
  const [loadingCode, setLoadingCode] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const phoneInputRef = useRef<TextInput>(null);

  const formatErrorMessage = (error: unknown, fallback: string): string => {
    const rawMsg = error instanceof Error ? error.message : "";
    if (rawMsg.includes("Server Node") || rawMsg.includes("Railway")) {
      return "This Server Node is currently offline or unavailable on Railway. Please select another Server Node.";
    }
    return rawMsg || fallback;
  };

  const updateDialCode = (nextDialCode: string) => {
    setCountryCode(nextDialCode);
    setPhoneValue(`${nextDialCode} `);
    setPairingCode("");
    setCopied(false);
    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 50);
  };

  const handleCopyCode = () => {
    if (!pairingCode) return;
    setCopied(true);
    Alert.alert("Pairing Code", pairingCode);
    setTimeout(() => setCopied(false), 2500);
  };

  const requestPairWithRetry = async (
    digitsOnly: string
  ): Promise<PairCodeResponse> => {
    try {
      return await getPairCode(digitsOnly, activeServerUrl);
    } catch (firstError) {
      const msg =
        firstError instanceof Error ? firstError.message.toLowerCase() : "";
      if (msg.includes("websocket disconnected") || msg.includes("info query")) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return await getPairCode(digitsOnly, activeServerUrl);
      }
      throw firstError;
    }
  };

  const handleNext = async () => {
    const val = phoneValue.trim();
    const digitsOnly = val.replace(/[^0-9]/g, "");

    if (!val || digitsOnly.length < 8) {
      Alert.alert("Taarifa", "Please enter a valid phone number.");
      return;
    }

    setLoadingCode(true);
    setPairingCode("");
    setCopied(false);

    try {
      const response = await requestPairWithRetry(digitsOnly);
      const code =
        response?.code || response?.pairCode || response?.pairingCode || "";

      if (!code) {
        throw new Error(
          "Server did not return a valid pairing code. Please try again."
        );
      }

      const resolvedSessionId =
        response?.sessionId || `pair-${digitsOnly}-${Date.now()}`;
      setPairingCode(String(code));

      await saveSessionData({
        sessionId: String(resolvedSessionId),
        phone: digitsOnly,
        method: "pair",
        stayLoggedIn,
        linkedAt: Date.now(),
      });
    } catch (error) {
      const message = formatErrorMessage(
        error,
        "Failed to generate pairing code."
      );
      Alert.alert("Hitilafu", message);
    } finally {
      setLoadingCode(false);
    }
  };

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
            <Text style={[styles.cardTitle, styles.phoneCardTitle]}>
              Enter phone number
            </Text>
            <Text style={styles.phoneSubtitle}>
              Select a country and enter your phone number.
            </Text>

            <View style={styles.fieldBox}>
              <Picker
                selectedValue={countryCode}
                onValueChange={(itemValue) => updateDialCode(String(itemValue))}
                style={styles.countrySelect}
              >
                <Picker.Item label="🇹🇿 Tanzania" value="+255" />
                <Picker.Item label="🇰🇪 Kenya" value="+254" />
                <Picker.Item label="🇺🇬 Uganda" value="+256" />
                <Picker.Item label="🇷🇼 Rwanda" value="+250" />
              </Picker>
            </View>

            <View style={styles.fieldBox}>
              <TextInput
                ref={phoneInputRef}
                style={styles.phoneInput}
                keyboardType="phone-pad"
                value={phoneValue}
                onChangeText={setPhoneValue}
                placeholder="+255 7XX XXX XXX"
                placeholderTextColor="#6b7280"
                editable={!loadingCode}
              />
            </View>

            {pairingCode ? (
              <View style={styles.pairCodeBanner}>
                <Text style={styles.pairCodeLabel}>PAIRING CODE</Text>
                <Text style={styles.pairCodeValue}>{pairingCode}</Text>
                <TouchableOpacity
                  style={styles.copyCodeBtn}
                  onPress={handleCopyCode}
                >
                  <Text style={styles.copyCodeBtnText}>
                    {copied ? "Code Shown ✓" : "Show Code"}
                  </Text>
                </TouchableOpacity>
                {onSuccess ? (
                  <TouchableOpacity
                    style={styles.continueBtn}
                    onPress={onSuccess}
                  >
                    <Text style={styles.continueBtnText}>Continue</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.nextBtn, loadingCode && styles.nextBtnDisabled]}
              onPress={handleNext}
              disabled={loadingCode}
            >
              {loadingCode ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.nextBtnText}>Next</Text>
              )}
            </TouchableOpacity>

            {onSwitchToQr ? (
              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={onSwitchToQr}
              >
                <Text style={styles.greenUnderlineLinkText}>
                  Log in with QR code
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
  cardTitle: {
    fontSize: 28,
    fontWeight: "400",
    color: "#111b21",
    marginBottom: 22,
    textAlign: "center",
  },
  phoneCardTitle: {
    marginTop: 8,
  },
  phoneSubtitle: {
    fontSize: 14.5,
    color: "#3b4a54",
    textAlign: "center",
    marginTop: -12,
    marginBottom: 24,
  },
  fieldBox: {
    width: "100%",
    maxWidth: 310,
    height: 50,
    borderWidth: 1,
    borderColor: "#3b4a54",
    borderRadius: 25,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    backgroundColor: "#ffffff",
  },
  countrySelect: {
    width: "100%",
    color: "#111b21",
  },
  phoneInput: {
    width: "100%",
    fontSize: 15,
    color: "#111b21",
  },
  pairCodeBanner: {
    width: "100%",
    maxWidth: 310,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#25d366",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 8,
    gap: 6,
  },
  pairCodeLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#15803d",
    letterSpacing: 1,
  },
  pairCodeValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111b21",
    letterSpacing: 3,
  },
  copyCodeBtn: {
    backgroundColor: "#dcfce7",
    borderWidth: 1,
    borderColor: "#22c55e",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  copyCodeBtnText: {
    color: "#15803d",
    fontSize: 12.5,
    fontWeight: "700",
  },
  continueBtn: {
    backgroundColor: "#111b21",
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 18,
  },
  continueBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "600",
  },
  nextBtn: {
    marginTop: 16,
    marginBottom: 22,
    backgroundColor: "#008069",
    borderRadius: 24,
    paddingVertical: 11,
    paddingHorizontal: 28,
    alignItems: "center",
    minWidth: 100,
  },
  nextBtnDisabled: {
    opacity: 0.7,
  },
  nextBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "600",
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
