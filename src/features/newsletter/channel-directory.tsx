import { useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useInfiniteQuery } from '@tanstack/react-query'
import {
  searchNewsletterDirectory,
  type DirectoryParams,
  type DirectoryView,
} from '../../api/newsletter'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'
import { ChannelSummary, FollowButton } from './channel-summary'

const VIEWS: DirectoryView[] = ['RECOMMENDED', 'TRENDING', 'POPULAR', 'NEW', 'FEATURED']
const CATEGORIES = [
  'BUSINESS',
  'ENTERTAINMENT',
  'LIFESTYLE',
  'NEWS',
  'ORGANIZATIONS',
  'PEOPLE',
  'SPORTS',
]
const ANY = 'any'

const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase()

function isValidCountryCodes(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  return /^\s*[A-Za-z]{2}([\s,]+[A-Za-z]{2})*[\s,]*$/.test(trimmed)
}

export function ChannelDirectory() {
  const device = useSelectedDevice()
  const connectionId = useConnection((state: { connectionId: string | null }) => state.connectionId)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<DirectoryView>('RECOMMENDED')
  const [countries, setCountries] = useState('')
  const [category, setCategory] = useState(ANY)
  const [params, setParams] = useState<DirectoryParams | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [picker, setPicker] = useState<'view' | 'category' | null>(null)

  const searching = search.trim() !== ''

  const query = useInfiniteQuery({
    queryKey: ['newsletter-directory', device, params, connectionId],
    queryFn: ({ pageParam }) =>
      trackedQueryFn(connectionId, () =>
        searchNewsletterDirectory({ ...params, cursor: pageParam }),
      )(),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
    enabled: Boolean(params) && connectionId !== null,
  })

  const onSubmit = () => {
    if (query.isFetching) return
    const categories = category === ANY ? undefined : category

    if (searching) {
      setValidationError(null)
      setParams({ search_text: search.trim(), categories })
      return
    }

    if (!isValidCountryCodes(countries)) {
      setValidationError('Enter two-letter country codes, e.g. ID, BR.')
      return
    }

    setValidationError(null)
    setParams({
      view,
      country_codes: countries
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .join(',')
        .toUpperCase(),
      categories,
    })
  }

  const channels = query.data?.pages.flatMap((page) => page.data ?? []) ?? []

  return (
    <View style={styles.container}>
      <View style={styles.formStack}>
        <View style={styles.field}>
          <Text style={styles.label}>Search by name (optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Leave empty to browse a list"
            placeholderTextColor="#8696a0"
            value={search}
            onChangeText={(text) => {
              setSearch(text)
              if (validationError) setValidationError(null)
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.filtersRow}>
          <View style={styles.filterCol}>
            <Text style={styles.label}>List</Text>
            <TouchableOpacity
              style={[styles.selectTrigger, searching && styles.disabled]}
              disabled={searching}
              onPress={() => setPicker('view')}
              activeOpacity={0.8}
            >
              <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
                {label(view)}
              </Text>
              <Text style={styles.chevron}>▾</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterCol}>
            <Text style={styles.label}>Countries</Text>
            <TextInput
              style={[styles.input, searching && styles.disabled]}
              editable={!searching}
              placeholder="ID, BR"
              placeholderTextColor="#8696a0"
              value={countries}
              onChangeText={(text) => {
                setCountries(text)
                if (validationError) setValidationError(null)
              }}
              autoCapitalize="characters"
              autoCorrect={false}
            />
          </View>

          <View style={styles.filterCol}>
            <Text style={styles.label}>Category</Text>
            <TouchableOpacity
              style={styles.selectTrigger}
              onPress={() => setPicker('category')}
              activeOpacity={0.8}
            >
              <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
                {category === ANY ? 'Any' : label(category)}
              </Text>
              <Text style={styles.chevron}>▾</Text>
            </TouchableOpacity>
          </View>
        </View>

        {validationError ? <Text style={styles.errorText}>{validationError}</Text> : null}

        <TouchableOpacity
          style={[styles.submitBtn, query.isFetching && styles.disabled]}
          onPress={onSubmit}
          disabled={query.isFetching}
          activeOpacity={0.8}
        >
          {query.isFetching && !query.isFetchingNextPage ? (
            <ActivityIndicator size="small" color="#0b141a" />
          ) : (
            <Text style={styles.submitIcon}>⌕</Text>
          )}
          <Text style={styles.submitBtnText}>{searching ? 'Search' : 'Browse'}</Text>
        </TouchableOpacity>
      </View>

      {query.error ? (
        <Text style={styles.errorText}>{toApiError(query.error).message}</Text>
      ) : null}

      {query.isSuccess && channels.length === 0 ? (
        <Text style={styles.mutedText}>No channels found.</Text>
      ) : null}

      {channels.length > 0 ? (
        <View style={styles.listCard}>
          {channels.map((channel, index) => {
            const isLast = index === channels.length - 1
            const description = channel.thread_metadata?.description?.text
            return (
              <View key={channel.id} style={[styles.row, !isLast && styles.rowBorder]}>
                <View style={styles.rowBody}>
                  <ChannelSummary channel={channel} />
                  {description ? (
                    <Text style={styles.descText} numberOfLines={2} ellipsizeMode="tail">
                      {description}
                    </Text>
                  ) : null}
                </View>
                <FollowButton newsletterId={channel.id} />
              </View>
            )
          })}
        </View>
      ) : null}

      {query.hasNextPage ? (
        <TouchableOpacity
          style={[styles.moreBtn, query.isFetchingNextPage && styles.disabled]}
          disabled={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
          activeOpacity={0.8}
        >
          {query.isFetchingNextPage ? (
            <ActivityIndicator size="small" color="#e9edef" />
          ) : null}
          <Text style={styles.moreBtnText}>Load more</Text>
        </TouchableOpacity>
      ) : null}

      <Modal
        visible={picker !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPicker(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {picker === 'view' ? 'Select list' : 'Select category'}
            </Text>

            {picker === 'view'
              ? VIEWS.map((item) => {
                  const active = item === view
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                      onPress={() => {
                        setView(item)
                        setPicker(null)
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {label(item)}
                      </Text>
                      {active ? <Text style={styles.check}>✓</Text> : null}
                    </TouchableOpacity>
                  )
                })
              : null}

            {picker === 'category'
              ? [ANY, ...CATEGORIES].map((item) => {
                  const active = item === category
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                      onPress={() => {
                        setCategory(item)
                        setPicker(null)
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {item === ANY ? 'Any' : label(item)}
                      </Text>
                      {active ? <Text style={styles.check}>✓</Text> : null}
                    </TouchableOpacity>
                  )
                })
              : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
  },
  formStack: {
    flexDirection: 'column',
    gap: 14,
  },
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterCol: {
    flex: 1,
    minWidth: 112,
    gap: 6,
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  selectText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 12,
    color: '#8696a0',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  submitIcon: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0b141a',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  mutedText: {
    fontSize: 13,
    color: '#8696a0',
  },
  listCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  descText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#8696a0',
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  moreBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 8,
  },
  modalTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  optionRowActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
  },
  optionText: {
    fontSize: 14,
    color: '#e9edef',
  },
  optionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  check: {
    fontSize: 14,
    color: '#25d366',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.45,
  },
})
