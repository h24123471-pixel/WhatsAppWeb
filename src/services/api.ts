export const DEFAULT_RAILWAY_URL =
  "https://cyberx-md-production-8423fdc1.up.railway.app";

export interface PairCodeResponse {
  code?: string;
  pairCode?: string;
  pairingCode?: string;
  sessionId?: string;
  status?: string;
  message?: string;
  error?: string;
}

export interface QrResponse {
  qr?: string;
  qr_code?: string;
  qrCode?: string;
  qrDataUrl?: string;
  url?: string;
  code?: string;
  sessionId?: string;
  authenticated?: boolean;
  connected?: boolean;
  status?: string;
  message?: string;
  error?: string;
}

export interface ServerStateResponse {
  online?: boolean;
  status?: string;
  active?: number;
  message?: string;
  error?: string;
}

/**
 * Core Request Handler - Sends requests directly to the target server only
 */
async function apiRequest<T>(
  targetUrl: string | undefined | null,
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  if (!targetUrl) {
    throw new Error("Please select an active server first.");
  }

  const cleanBaseUrl = targetUrl.replace(/\/+$/, "");
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  try {
    const response = await fetch(`${cleanBaseUrl}${cleanEndpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/plain")) {
      const text = await response.text();
      return (parseInt(text.trim(), 10) || 0) as unknown as T;
    }

    const data = await response
      .json()
      .catch(() => ({} as Record<string, unknown>));

    if (!response.ok) {
      const errObj = data as { message?: string; error?: string };
      const errorMessage =
        errObj.message || errObj.error || `Server Error (${response.status})`;
      throw new Error(errorMessage);
    }

    return data as T;
  } catch (error) {
    if (
      error instanceof TypeError ||
      (error instanceof Error && error.message.toLowerCase().includes("fetch"))
    ) {
      throw new Error("Server is currently unreachable (Offline).");
    }
    throw error;
  }
}

// 1. Get Active Bots Count (Plain Text Response)
export const getActiveBotsCount = async (
  targetServerUrl: string = DEFAULT_RAILWAY_URL
): Promise<number> => {
  return await apiRequest<number>(targetServerUrl, "/api/active", {
    method: "GET",
  });
};

// 2. Get Pair Code
export const getPairCode = async (
  phone: string,
  targetServerUrl?: string
): Promise<PairCodeResponse> => {
  if (!targetServerUrl) {
    throw new Error("Please select a server before requesting a pair code.");
  }
  const cleanPhone = phone.trim().replace(/\+/g, "").replace(/\s/g, "");
  return await apiRequest<PairCodeResponse>(targetServerUrl, "/api/pair", {
    method: "POST",
    body: JSON.stringify({ phone: cleanPhone }),
  });
};

// 3. Initialize QR Code Session
export const initQRSession = async (
  targetServerUrl: string = DEFAULT_RAILWAY_URL
): Promise<QrResponse> => {
  return await apiRequest<QrResponse>(targetServerUrl, "/api/init-qr", {
    method: "POST",
  });
};

// 4. Fetch QR Code Data/Image
export const fetchQRCode = async (
  targetServerUrl: string = DEFAULT_RAILWAY_URL
): Promise<QrResponse> => {
  return await apiRequest<QrResponse>(targetServerUrl, "/api/qr", {
    method: "GET",
  });
};

// 5. Server Health Check
export const fetchServerState = async (
  targetServerUrl: string = DEFAULT_RAILWAY_URL
): Promise<ServerStateResponse> => {
  return await apiRequest<ServerStateResponse>(targetServerUrl, "/api/state", {
    method: "GET",
  });
};
