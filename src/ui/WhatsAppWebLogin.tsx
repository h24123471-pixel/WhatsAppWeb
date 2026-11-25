import { useState } from "react";
import { DEFAULT_RAILWAY_URL } from "../services/api";
import WhatsAppQRLogin from "./WhatsAppQRLogin";
import WhatsAppPhoneLogin from "./WhatsAppPhoneLogin";

type AuthView = "qr" | "phone";

interface WhatsAppWebLoginProps {
  activeServerUrl?: string;
  initialView?: AuthView;
  onSuccess?: () => void;
  onBack?: () => void;
}

export default function WhatsAppWebLogin({
  activeServerUrl = DEFAULT_RAILWAY_URL,
  initialView = "qr",
  onSuccess,
}: WhatsAppWebLoginProps) {
  const [activeView, setActiveView] = useState<AuthView>(initialView);

  if (activeView === "phone") {
    return (
      <WhatsAppPhoneLogin
        activeServerUrl={activeServerUrl}
        onSwitchToQr={() => setActiveView("qr")}
        onSuccess={onSuccess}
      />
    );
  }

  return (
    <WhatsAppQRLogin
      activeServerUrl={activeServerUrl}
      onSwitchToPhone={() => setActiveView("phone")}
      onSuccess={onSuccess}
    />
  );
}
