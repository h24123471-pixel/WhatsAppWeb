import { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  RefreshControl,
  StyleSheet,
  Platform,
  StatusBar,
} from "react-native";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { fetchServerState } from "../services/api";
import { clearSessionData } from "../services/sessionStorage";

export interface MessageEntry {
  type: "date" | "incoming" | "outgoing";
  text: string;
  status?: string;
}

export interface ChatThread {
  id: string;
  name: string;
  preview: string;
  time: string;
  timestamp: number;
  unread: number;
  avatarBg: string;
  avatarColor: string;
  letter: string;
  messages: MessageEntry[];
}

interface HomeProps {
  onLogout?: () => void;
}

const AVATAR_PALETTE = [
  { bg: "#e57373", color: "#3b0a0a" },
  { bg: "#81c784", color: "#0a3312" },
  { bg: "#ffb74d", color: "#3d2200" },
  { bg: "#ff8a65", color: "#3b1005" },
  { bg: "#ce93d8", color: "#2d0b36" },
  { bg: "#ffd54f", color: "#3b2c00" },
];

const TOP_INSET =
  Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) + 6 : 44;

function parseTimestamp(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === "string" && raw.trim()) {
    const asNum = Number(raw);
    if (!Number.isNaN(asNum)) {
      return asNum < 1e12 ? asNum * 1000 : asNum;
    }
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return 0;
}

function formatTimeLabel(ts: number): string {
  if (!ts) return "";
  const date = new Date(ts);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date
      .toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      .toLowerCase();
  }
  return date.toLocaleDateString([], { weekday: "short" });
}

function normalizeFetchedThreads(rawState: unknown): ChatThread[] {
  const rootObj = (rawState ?? {}) as Record<string, unknown>;
  const sourceList = Array.isArray(rootObj.chats)
    ? rootObj.chats
    : Array.isArray(rootObj.conversations)
    ? rootObj.conversations
    : Array.isArray(rootObj.threads)
    ? rootObj.threads
    : Array.isArray(rootObj.groups)
    ? rootObj.groups
    : [];

  const mapped: ChatThread[] = sourceList.map((entry, index) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const rawJid = typeof item.jid === "string" ? item.jid : "";
    const rawPhone =
      typeof item.phone === "string"
        ? item.phone
        : rawJid
        ? rawJid.split("@")[0]
        : "";
    const rawTitle =
      (typeof item.name === "string" && item.name.trim()) ||
      (typeof item.subject === "string" && item.subject.trim()) ||
      rawPhone ||
      `#${index + 1}`;

    const ts = parseTimestamp(
      item.timestamp ?? item.lastMessageAt ?? item.updatedAt ?? item.time ?? 0
    );
    const palette = AVATAR_PALETTE[index % AVATAR_PALETTE.length];
    const cleanLetter = rawTitle.trim().charAt(0).toUpperCase() || "#";

    const rawMsgs = Array.isArray(item.messages) ? item.messages : [];
    const parsedMsgs: MessageEntry[] = rawMsgs.map((m) => {
      const msgObj = (m ?? {}) as Record<string, unknown>;
      const mType: MessageEntry["type"] =
        msgObj.type === "date" ||
        msgObj.type === "incoming" ||
        msgObj.type === "outgoing"
          ? msgObj.type
          : msgObj.fromMe === true
          ? "outgoing"
          : "incoming";

      return {
        type: mType,
        text: typeof msgObj.text === "string" ? msgObj.text : "",
        status: typeof msgObj.status === "string" ? msgObj.status : undefined,
      };
    });

    const lastMsgObj =
      parsedMsgs.length > 0 ? parsedMsgs[parsedMsgs.length - 1] : undefined;
    const previewText =
      (typeof item.preview === "string" && item.preview) ||
      (typeof item.lastMessage === "string" && item.lastMessage) ||
      (lastMsgObj ? lastMsgObj.text : "");

    return {
      id:
        (typeof item.id === "string" && item.id) ||
        rawJid ||
        `${rawTitle}-${index}`,
      name: rawTitle,
      preview: previewText,
      time:
        (typeof item.timeLabel === "string" && item.timeLabel) ||
        formatTimeLabel(ts),
      timestamp: ts,
      unread: typeof item.unread === "number" ? item.unread : 0,
      avatarBg: palette.bg,
      avatarColor: palette.color,
      letter: cleanLetter,
      messages: parsedMsgs,
    };
  });

  return [...mapped].sort((a, b) => b.timestamp - a.timestamp);
}

export default function Home({ onLogout }: HomeProps) {
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState<string>("");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const messagesScrollRef = useRef<ScrollView>(null);

  const fetchThreadsFromServer = useCallback(async () => {
    setRefreshing(true);
    try {
      const state = await fetchServerState();
      const sorted = normalizeFetchedThreads(state);
      setChats(sorted);
    } catch {
      setChats((prev) => [...prev].sort((a, b) => b.timestamp - a.timestamp));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchThreadsFromServer();
  }, [fetchThreadsFromServer]);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const openChat = (id: string) => {
    setActiveChatId(id);
    setChats((prev) =>
      prev.map((chat) => (chat.id === id ? { ...chat, unread: 0 } : chat))
    );
    setTimeout(() => {
      messagesScrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  const sendMessage = () => {
    const trimmed = messageText.trim();
    if (!trimmed || !activeChatId) return;

    const nowTs = Date.now();
    setChats((prev) => {
      const updated = prev.map((chat) => {
        if (chat.id !== activeChatId) return chat;
        return {
          ...chat,
          preview: trimmed,
          time: formatTimeLabel(nowTs),
          timestamp: nowTs,
          messages: [
            ...chat.messages,
            { type: "outgoing" as const, text: trimmed, status: "✓✓" },
          ],
        };
      });
      return [...updated].sort((a, b) => b.timestamp - a.timestamp);
    });

    setMessageText("");
    setTimeout(() => {
      messagesScrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  const handleLogout = async () => {
    await clearSessionData();
    if (onLogout) {
      onLogout();
    }
  };

  const hasText = messageText.trim().length > 0;

  return (
    <View style={styles.appContainer}>
      {/* KUSHOTO */}
      <View style={styles.leftPanel}>
        <View style={styles.sidebarHeader}>
          <Text style={styles.brandTitle}>{"WhatsApp\nMessages"}</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={fetchThreadsFromServer}
              activeOpacity={0.7}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Circle
                  cx={11}
                  cy={11}
                  r={7}
                  stroke="#e3e3e3"
                  strokeWidth={2.2}
                  fill="none"
                />
                <Path
                  d="M16.5 16.5L21 21"
                  stroke="#e3e3e3"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </Svg>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.profilePic}
              onPress={handleLogout}
              activeOpacity={0.8}
            >
              <Text style={styles.profilePicText}>J</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.messagesCard}>
          <FlatList
            data={chats}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.chatListContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={fetchThreadsFromServer}
                tintColor="#a8c7fa"
              />
            }
            renderItem={({ item }) => {
              const isUnread = item.unread > 0;
              const isActive = item.id === activeChatId;
              return (
                <TouchableOpacity
                  style={[
                    styles.chatItem,
                    isActive && styles.chatItemActive,
                  ]}
                  onPress={() => openChat(item.id)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: item.avatarBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarText,
                        { color: item.avatarColor },
                      ]}
                    >
                      {item.letter}
                    </Text>
                  </View>

                  <View style={styles.chatInfo}>
                    <View style={styles.chatTop}>
                      <Text style={styles.chatName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          styles.chatTime,
                          isUnread && styles.chatTimeUnread,
                        ]}
                      >
                        {item.time}
                      </Text>
                    </View>

                    <View style={styles.chatBottom}>
                      <Text
                        style={[
                          styles.chatPreview,
                          isUnread && styles.chatPreviewUnread,
                        ]}
                        numberOfLines={2}
                      >
                        {item.preview}
                      </Text>
                      {isUnread ? (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>
                            {item.unread}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          <View style={styles.fabGroup}>
            <TouchableOpacity
              style={styles.geminiFab}
              onPress={fetchThreadsFromServer}
              activeOpacity={0.8}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path
                  d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
                  fill="#a8c7fa"
                />
              </Svg>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.startChatFab}
              onPress={() => {
                if (chats.length > 0) {
                  openChat(chats[0].id);
                }
              }}
              activeOpacity={0.85}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24">
                <Path
                  d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 4V7a2 2 0 0 1 2-2z"
                  stroke="#ffffff"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
              <Text style={styles.startChatText}>Start chat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* KULIA */}
      <View style={styles.chatPane}>
        {!activeChat ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              Select a conversation from the list on the left
            </Text>
          </View>
        ) : (
          <View style={styles.conversationView}>
            <View style={styles.convHeader}>
              <View style={styles.convUser}>
                <View
                  style={[
                    styles.convAvatar,
                    { backgroundColor: activeChat.avatarBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.convAvatarText,
                      { color: activeChat.avatarColor },
                    ]}
                  >
                    {activeChat.letter}
                  </Text>
                </View>
                <Text style={styles.convName} numberOfLines={1}>
                  {activeChat.name}
                </Text>
              </View>

              <View style={styles.convActions}>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path
                    d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.3 1.2.4 2.5.6 3.9.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.4.2 2.7.6 3.9.1.4 0 .8-.3 1.1l-2.2 1.8z"
                    fill="#e3e3e3"
                  />
                </Svg>
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Rect
                    x={3}
                    y={6}
                    width={13}
                    height={12}
                    rx={2.5}
                    fill="#e3e3e3"
                  />
                  <Path
                    d="M17 10.5l4-2.5v8l-4-2.5v-3z"
                    fill="#e3e3e3"
                  />
                </Svg>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Circle cx={12} cy={5} r={2} fill="#e3e3e3" />
                  <Circle cx={12} cy={12} r={2} fill="#e3e3e3" />
                  <Circle cx={12} cy={19} r={2} fill="#e3e3e3" />
                </Svg>
              </View>
            </View>

            <View style={styles.rightCard}>
              <ScrollView
                ref={messagesScrollRef}
                style={styles.messagesContainer}
                contentContainerStyle={styles.messagesContent}
                onContentSizeChange={() =>
                  messagesScrollRef.current?.scrollToEnd({ animated: false })
                }
              >
                {activeChat.messages.map((msg, idx) => {
                  if (msg.type === "date") {
                    return (
                      <Text key={idx} style={styles.dateDivider}>
                        {msg.text}
                      </Text>
                    );
                  }
                  const isOutgoing = msg.type === "outgoing";
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.msgRow,
                        isOutgoing ? styles.msgRowOutgoing : styles.msgRowIncoming,
                      ]}
                    >
                      <View
                        style={[
                          styles.bubble,
                          isOutgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
                        ]}
                      >
                        <Text
                          style={[
                            styles.bubbleText,
                            isOutgoing
                              ? styles.bubbleTextOutgoing
                              : styles.bubbleTextIncoming,
                          ]}
                        >
                          {msg.text}
                        </Text>
                      </View>
                      {msg.status ? (
                        <Text style={styles.msgStatus}>{msg.status}</Text>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>

              <View style={styles.composerBar}>
                <View style={styles.inputPill}>
                  <Svg width={18} height={18} viewBox="0 0 24 24">
                    <Circle cx={12} cy={12} r={10} fill="#c4c7c5" />
                    <Path
                      d="M12 8v8M8 12h8"
                      stroke="#242528"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                  </Svg>
                  <TextInput
                    style={styles.inputField}
                    value={messageText}
                    onChangeText={setMessageText}
                    placeholder="Text message"
                    placeholderTextColor="#9aa0a6"
                    onSubmitEditing={sendMessage}
                    returnKeyType="send"
                  />
                  {!hasText ? (
                    <>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Circle
                          cx={12}
                          cy={12}
                          r={9.5}
                          stroke="#c4c7c5"
                          strokeWidth={2}
                          fill="none"
                        />
                        <Circle cx={9} cy={10} r={1.3} fill="#c4c7c5" />
                        <Circle cx={15} cy={10} r={1.3} fill="#c4c7c5" />
                        <Path
                          d="M8.2 14.2c.9 1.5 2.2 2.3 3.8 2.3s2.9-.8 3.8-2.3"
                          stroke="#c4c7c5"
                          strokeWidth={2}
                          strokeLinecap="round"
                          fill="none"
                        />
                      </Svg>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Rect
                          x={3}
                          y={4}
                          width={18}
                          height={16}
                          rx={2.5}
                          stroke="#c4c7c5"
                          strokeWidth={2}
                          fill="none"
                        />
                        <Circle cx={8.5} cy={9.5} r={1.5} fill="#c4c7c5" />
                        <Path
                          d="M4.5 18l5.5-5.5 4 4 3-3 3.5 4.5"
                          stroke="#c4c7c5"
                          strokeWidth={2}
                          strokeLinejoin="round"
                          fill="none"
                        />
                      </Svg>
                    </>
                  ) : null}
                </View>

                <TouchableOpacity
                  style={[
                    styles.micSendBtn,
                    hasText && styles.micSendBtnReadySend,
                  ]}
                  onPress={sendMessage}
                  activeOpacity={0.8}
                >
                  {hasText ? (
                    <Svg width={17} height={17} viewBox="0 0 24 24">
                      <Path
                        d="M3 20l19-8L3 4l2.5 6.5L15 12l-9.5 1.5L3 20z"
                        fill="#062e6f"
                      />
                    </Svg>
                  ) : (
                    <Svg width={17} height={17} viewBox="0 0 24 24">
                      <Rect
                        x={9}
                        y={3}
                        width={6}
                        height={11}
                        rx={3}
                        fill="#a8f0c6"
                      />
                      <Path
                        d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"
                        stroke="#a8f0c6"
                        strokeWidth={2}
                        strokeLinecap="round"
                        fill="none"
                      />
                    </Svg>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#0e0e10",
    overflow: "hidden",
  },
  leftPanel: {
    width: "44%",
    maxWidth: 430,
    minWidth: 165,
    height: "100%",
    flexShrink: 0,
    flexDirection: "column",
    paddingTop: TOP_INSET,
    paddingRight: 6,
    paddingBottom: 8,
    paddingLeft: 8,
    gap: 8,
    overflow: "hidden",
  },
  sidebarHeader: {
    height: 54,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: "500",
    color: "#f1f3f4",
    letterSpacing: -0.2,
    lineHeight: 22,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBtn: {
    padding: 2,
  },
  profilePic: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#f48fb1",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  profilePicText: {
    fontWeight: "700",
    fontSize: 13,
    color: "#ffffff",
  },
  messagesCard: {
    flex: 1,
    backgroundColor: "#1c1c1f",
    borderRadius: 28,
    position: "relative",
    overflow: "hidden",
    flexDirection: "column",
  },
  chatListContent: {
    paddingTop: 12,
    paddingHorizontal: 8,
    paddingBottom: 110,
  },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 22,
    gap: 10,
  },
  chatItemActive: {
    backgroundColor: "#2f3035",
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: "600",
  },
  chatInfo: {
    flex: 1,
    minWidth: 0,
  },
  chatTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  chatName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "600",
    color: "#f1f3f4",
  },
  chatTime: {
    fontSize: 11,
    color: "#9aa0a6",
    flexShrink: 0,
    marginLeft: 6,
  },
  chatTimeUnread: {
    color: "#a8c7fa",
    fontWeight: "600",
  },
  chatBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  chatPreview: {
    flex: 1,
    fontSize: 13,
    color: "#9aa0a6",
    lineHeight: 16.5,
  },
  chatPreviewUnread: {
    color: "#e8eaed",
    fontWeight: "500",
  },
  unreadBadge: {
    backgroundColor: "#a8c7fa",
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    flexShrink: 0,
  },
  unreadBadgeText: {
    color: "#062e6f",
    fontSize: 11,
    fontWeight: "700",
  },
  fabGroup: {
    position: "absolute",
    bottom: 16,
    right: 12,
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 10,
  },
  geminiFab: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#2b2c31",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 5,
  },
  startChatFab: {
    backgroundColor: "#0b57d0",
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: 6,
  },
  startChatText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "600",
  },
  chatPane: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    backgroundColor: "#0e0e10",
    flexDirection: "column",
    paddingTop: TOP_INSET,
    paddingRight: 8,
    paddingBottom: 8,
    paddingLeft: 4,
    gap: 8,
    overflow: "hidden",
  },
  emptyState: {
    flex: 1,
    backgroundColor: "#141417",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#222327",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  emptyStateText: {
    textAlign: "center",
    color: "#c4c7c5",
    fontSize: 14.5,
  },
  conversationView: {
    flex: 1,
    flexDirection: "column",
    height: "100%",
    minHeight: 0,
    minWidth: 0,
    gap: 8,
  },
  convHeader: {
    height: 54,
    paddingHorizontal: 14,
    backgroundColor: "#1c1c1f",
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
    gap: 8,
  },
  convUser: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
    flex: 1,
  },
  convAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  convAvatarText: {
    fontWeight: "700",
    fontSize: 14,
  },
  convName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#f1f3f4",
  },
  convActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flexShrink: 0,
  },
  rightCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    backgroundColor: "#141417",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#222327",
    flexDirection: "column",
    overflow: "hidden",
  },
  messagesContainer: {
    flex: 1,
    minHeight: 0,
  },
  messagesContent: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 7,
  },
  dateDivider: {
    textAlign: "center",
    fontSize: 11.5,
    color: "#9aa0a6",
    marginTop: 8,
    marginBottom: 4,
  },
  msgRow: {
    flexDirection: "column",
    maxWidth: "82%",
  },
  msgRowIncoming: {
    alignSelf: "flex-start",
  },
  msgRowOutgoing: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  bubble: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  bubbleIncoming: {
    backgroundColor: "#242528",
    borderBottomLeftRadius: 6,
  },
  bubbleOutgoing: {
    backgroundColor: "#a8c7fa",
    borderBottomRightRadius: 6,
  },
  bubbleText: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  bubbleTextIncoming: {
    color: "#f1f3f4",
  },
  bubbleTextOutgoing: {
    color: "#062e6f",
    fontWeight: "500",
  },
  msgStatus: {
    fontSize: 11,
    color: "#9aa0a6",
    marginTop: 2,
    paddingRight: 4,
  },
  composerBar: {
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
    backgroundColor: "#141417",
    width: "100%",
  },
  inputPill: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#242528",
    borderRadius: 24,
    height: 44,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
  },
  pillIcon: {
    color: "#c4c7c5",
    fontSize: 16,
    flexShrink: 0,
  },
  inputField: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    backgroundColor: "transparent",
    color: "#f1f3f4",
    fontSize: 14.5,
    paddingVertical: 0,
  },
  micSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#1f4d34",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  micSendBtnReadySend: {
    backgroundColor: "#a8c7fa",
  },
});
