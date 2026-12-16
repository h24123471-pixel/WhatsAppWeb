import type { QueryClient } from '@tanstack/react-query'

export function patchCachedChatEntries(
  queryClient: QueryClient,
  targetDeviceId: string,
  jids: string[],
  patch: Record<string, unknown>,
): void {
  const queries = queryClient.getQueriesData<unknown>({
    predicate: (q) => {
      const root = String(q.queryKey[0] ?? '')
      return (root === 'chats' || root === 'chat-list') && q.queryKey.includes(targetDeviceId)
    },
  })

  for (const [queryKey, data] of queries) {
    const applyPatch = (arr: unknown[]) =>
      arr.map((entry) => {
        if (!entry || typeof entry !== 'object') return entry
        const item = entry as Record<string, unknown>
        const jid = String(item.jid ?? item.chat_jid ?? item.id ?? '')
        if (!jids.includes(jid)) return entry
        return { ...item, ...patch }
      })

    if (Array.isArray(data)) {
      queryClient.setQueryData(queryKey, applyPatch(data))
    } else if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>
      if (Array.isArray(record.chats)) {
        queryClient.setQueryData(queryKey, { ...record, chats: applyPatch(record.chats) })
      } else if (Array.isArray(record.items)) {
        queryClient.setQueryData(queryKey, { ...record, items: applyPatch(record.items) })
      }
    }
  }
}

export function invalidateChatsQueries(
  queryClient: QueryClient,
  networkOnline: boolean,
): void {
  if (!networkOnline) return
  void queryClient.invalidateQueries({
    predicate: (q) => {
      const root = String(q.queryKey[0] ?? '')
      return root === 'chats' || root === 'chat-list'
    },
  })
}

export function countOtherUnreadChats(
  localUnread: Record<string, number>,
  selectedJid: string | undefined,
): number {
  return Object.entries(localUnread).filter(
    ([jid, count]) => (count ?? 0) > 0 && jid !== selectedJid,
  ).length
}
