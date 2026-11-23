import * as SecureStore from "expo-secure-store";

const SESSION_ID_KEY = "whatsappweb_session_id";
const SESSION_KEYS_KEY = "whatsappweb_session_keys";

export interface StoredSessionData {
  sessionId: string;
  keys?: Record<string, unknown> | string;
  linkedAt?: string;
}

/**
 * Inahifadhi sessionId (na keys ikihitajika) kwenye SecureStore baada ya QR au Pairing kufanikiwa
 */
export async function saveSessionData(data: StoredSessionData): Promise<void> {
  const cleanId = data.sessionId?.trim();
  if (!cleanId) {
    throw new Error("Invalid sessionId");
  }

  await SecureStore.setItemAsync(SESSION_ID_KEY, cleanId);

  if (data.keys !== undefined) {
    const serializedKeys =
      typeof data.keys === "string" ? data.keys : JSON.stringify(data.keys);
    await SecureStore.setItemAsync(SESSION_KEYS_KEY, serializedKeys);
  }
}

/**
 * Inasoma sessionId na keys kutoka kwenye SecureStore
 */
export async function loadSessionData(): Promise<StoredSessionData | null> {
  try {
    const sessionId = await SecureStore.getItemAsync(SESSION_ID_KEY);
    if (!sessionId || !sessionId.trim()) {
      return null;
    }

    const rawKeys = await SecureStore.getItemAsync(SESSION_KEYS_KEY);
    return {
      sessionId: sessionId.trim(),
      keys: rawKeys ?? undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Inakagua kama kuna sessionId iliyohifadhiwa kwenye SecureStore
 */
export async function hasStoredSession(): Promise<boolean> {
  const session = await loadSessionData();
  return Boolean(session?.sessionId);
}

/**
 * Inafuta sessionId na keys (wakati wa logout au session ikiwa si halali tena)
 */
export async function clearSessionData(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(SESSION_ID_KEY),
    SecureStore.deleteItemAsync(SESSION_KEYS_KEY),
  ]);
}
