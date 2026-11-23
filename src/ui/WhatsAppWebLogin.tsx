import { useState, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  StyleSheet,
} from "react-native";
import { Picker } from "@react-native-picker/picker";

type AuthView = "qr" | "phone";

interface WhatsAppWebLoginProps {
  onSuccess?: () => void;
  onBack?: () => void;
}

export default function WhatsAppWebLogin({
  onSuccess,
}: WhatsAppWebLoginProps) {
  const [activeView, setActiveView] = useState<AuthView>("qr");
  const [stayLoggedIn, setStayLoggedIn] = useState<boolean>(true);
  const [countryCode, setCountryCode] = useState<string>("+255");
  const [phoneValue, setPhoneValue] = useState<string>("+255 ");
  const phoneInputRef = useRef<TextInput>(null);

  const showPhoneView = () => {
    setActiveView("phone");
    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 100);
  };

  const showQrView = () => {
    setActiveView("qr");
  };

  const updateDialCode = (nextDialCode: string) => {
    setCountryCode(nextDialCode);
    setPhoneValue(`${nextDialCode} `);
    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 50);
  };

  const handleNext = () => {
    const val = phoneValue.trim();
    if (val.length < 8) {
      Alert.alert("Taarifa", "Weka namba kamili ya simu kwanza.");
      return;
    }
    Alert.alert("Imepokelewa", "Namba imepokelewa: " + val, [
      {
        text: "OK",
        onPress: () => {
          if (onSuccess) onSuccess();
        },
      },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContainer}
      keyboardShouldPersistTaps="handled"
    >
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <Text style={styles.waLogo}>WA</Text>
        <Text style={styles.waBrand}>WhatsApp</Text>
      </View>

      {/* MAIN CARD CONTAINER */}
      <View style={styles.mainWrap}>
        <View style={styles.authCard}>
          {activeView === "qr" ? (
            /* VIEW 1: QR CODE */
            <View style={styles.view}>
              <View style={styles.qrWrapper}>
                <Image
                  source={{
                    uri: "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=WhatsAppWebDemoSession2026",
                  }}
                  style={styles.qrImage}
                  resizeMode="cover"
                />
                <View style={styles.qrCenterBadge}>
                  <Text style={styles.qrCenterIconText}>WA</Text>
                </View>
              </View>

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
                  onPress={() => {}}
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

              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={showPhoneView}
              >
                <Text style={styles.greenUnderlineLinkText}>
                  Log in with phone number
                </Text>
                <Text style={styles.chevronRight}>›</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* VIEW 2: ENTER PHONE NUMBER */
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
                  onValueChange={(itemValue) =>
                    updateDialCode(String(itemValue))
                  }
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
                />
              </View>

              <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.nextBtnText}>Next</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.switchLinkRow} onPress={showQrView}>
                <Text style={styles.greenUnderlineLinkText}>
                  Log in with QR code
                </Text>
                <Text style={styles.chevronRight}>›</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* FOOTER OUTSIDE CARD */}
        <View style={styles.belowCard}>
          <View style={styles.signupRow}>
            <Text style={styles.signupText}>Don&apos;t have a WhatsApp account? </Text>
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
  phoneCardTitle: {
    marginTop: 8,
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
  nextBtn: {
    marginTop: 16,
    marginBottom: 22,
    backgroundColor: "#008069",
    borderRadius: 24,
    paddingVertical: 11,
    paddingHorizontal: 28,
    alignItems: "center",
  },
  nextBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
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
