import { API_BASE_URL } from "../constants/config";

export interface PairCodeResponse {
  code?: string;
  pairingCode?: string;
  status?: string;
  message?: string;
}

export interface QrResponse {
  qr?: string;
  qrCode?: string;
  code?: string;
  status?: string;
  message?: string;
}

export interface ServerStateResponse {
  online?: boolean;
  status?: string;
  active?: number;
  message?: string;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const cleanBaseUrl = API_BASE_URL.replace(/\/+$/, "");
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  const response = await fetch(`${cleanBaseUrl}${cleanEndpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed (${response.status})`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("text/plain")) {
    const text = await response.text();
    const count = parseInt(text.trim(), 10);
    return (Number.isNaN(count) ? 0 : count) as unknown as T;
  }

  return (await response.json()) as T;
}

export const getActiveBotsCount = () =>
  apiRequest<number>("/api/active", { method: "GET" });

export const getPairCode = (phone: string) => {
  const cleanPhone = phone.trim().replace(/\+/g, "").replace(/\s+/g, "");
  return apiRequest<PairCodeResponse>("/api/pair", {
    method: "POST",
    body: JSON.stringify({ phone: cleanPhone }),
  });
};

export const initQRSession = () =>
  apiRequest<QrResponse>("/api/init-qr", { method: "POST" });

export const fetchQRCode = () =>
  apiRequest<QrResponse>("/api/qr", { method: "GET" });

export const fetchServerState = () =>
  apiRequest<ServerStateResponse>("/api/state", { method: "GET" });
