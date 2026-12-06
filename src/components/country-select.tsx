import { useEffect, useMemo, useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native'

export interface CountryOption {
  code: string
  name: string
  local: string
  dial: string
}

export const WORLD_COUNTRIES: CountryOption[] = [
  { code: 'af', name: 'Afghanistan', local: 'افغانستان', dial: '+93' },
  { code: 'al', name: 'Albania', local: 'Shqipëri', dial: '+355' },
  { code: 'dz', name: 'Algeria', local: 'الجزائر', dial: '+213' },
  { code: 'as', name: 'American Samoa', local: 'American Samoa', dial: '+1684' },
  { code: 'ad', name: 'Andorra', local: 'Andorra', dial: '+376' },
  { code: 'ao', name: 'Angola', local: 'Angola', dial: '+244' },
  { code: 'ai', name: 'Anguilla', local: 'Anguilla', dial: '+1264' },
  { code: 'ag', name: 'Antigua and Barbuda', local: 'Antigua and Barbuda', dial: '+1268' },
  { code: 'ar', name: 'Argentina', local: 'Argentina', dial: '+54' },
  { code: 'am', name: 'Armenia', local: 'Հայաստան', dial: '+374' },
  { code: 'aw', name: 'Aruba', local: 'Aruba', dial: '+297' },
  { code: 'au', name: 'Australia', local: 'Australia', dial: '+61' },
  { code: 'at', name: 'Austria', local: 'Österreich', dial: '+43' },
  { code: 'az', name: 'Azerbaijan', local: 'Azərbaycan', dial: '+994' },
  { code: 'bs', name: 'Bahamas', local: 'Bahamas', dial: '+1242' },
  { code: 'bh', name: 'Bahrain', local: 'البحرين', dial: '+973' },
  { code: 'bd', name: 'Bangladesh', local: 'বাংলাদেশ', dial: '+880' },
  { code: 'bb', name: 'Barbados', local: 'Barbados', dial: '+1246' },
  { code: 'by', name: 'Belarus', local: 'Беларусь', dial: '+375' },
  { code: 'be', name: 'Belgium', local: 'België', dial: '+32' },
  { code: 'bz', name: 'Belize', local: 'Belize', dial: '+501' },
  { code: 'bj', name: 'Benin', local: 'Bénin', dial: '+229' },
  { code: 'bm', name: 'Bermuda', local: 'Bermuda', dial: '+1441' },
  { code: 'bt', name: 'Bhutan', local: 'འབྲུག་ཡུལ', dial: '+975' },
  { code: 'bo', name: 'Bolivia', local: 'Bolivia', dial: '+591' },
  { code: 'ba', name: 'Bosnia and Herzegovina', local: 'Bosna i Hercegovina', dial: '+387' },
  { code: 'bw', name: 'Botswana', local: 'Botswana', dial: '+267' },
  { code: 'br', name: 'Brazil', local: 'Brasil', dial: '+55' },
  { code: 'vg', name: 'British Virgin Islands', local: 'British Virgin Islands', dial: '+1284' },
  { code: 'bn', name: 'Brunei', local: 'Brunei', dial: '+673' },
  { code: 'bg', name: 'Bulgaria', local: 'България', dial: '+359' },
  { code: 'bf', name: 'Burkina Faso', local: 'Burkina Faso', dial: '+226' },
  { code: 'bi', name: 'Burundi', local: 'Uburundi', dial: '+257' },
  { code: 'kh', name: 'Cambodia', local: 'កម្ពុជា', dial: '+855' },
  { code: 'cm', name: 'Cameroon', local: 'Cameroun', dial: '+237' },
  { code: 'ca', name: 'Canada', local: 'Canada', dial: '+1' },
  { code: 'cv', name: 'Cabo Verde', local: 'Cabo Verde', dial: '+238' },
  { code: 'ky', name: 'Cayman Islands', local: 'Cayman Islands', dial: '+1345' },
  { code: 'cf', name: 'Central African Republic', local: 'République centrafricaine', dial: '+236' },
  { code: 'td', name: 'Chad', local: 'Tchad', dial: '+235' },
  { code: 'cl', name: 'Chile', local: 'Chile', dial: '+56' },
  { code: 'cn', name: 'China', local: '中国', dial: '+86' },
  { code: 'co', name: 'Colombia', local: 'Colombia', dial: '+57' },
  { code: 'km', name: 'Comoros', local: 'Komori', dial: '+269' },
  { code: 'cg', name: 'Congo - Brazzaville', local: 'Congo', dial: '+242' },
  { code: 'cd', name: 'Congo - Kinshasa', local: 'RD Congo', dial: '+243' },
  { code: 'ck', name: 'Cook Islands', local: 'Cook Islands', dial: '+682' },
  { code: 'cr', name: 'Costa Rica', local: 'Costa Rica', dial: '+506' },
  { code: 'ci', name: "Côte d'Ivoire", local: "Côte d'Ivoire", dial: '+225' },
  { code: 'hr', name: 'Croatia', local: 'Hrvatska', dial: '+385' },
  { code: 'cu', name: 'Cuba', local: 'Cuba', dial: '+53' },
  { code: 'cw', name: 'Curaçao', local: 'Curaçao', dial: '+599' },
  { code: 'cy', name: 'Cyprus', local: 'Κύπρος', dial: '+357' },
  { code: 'cz', name: 'Czechia', local: 'Česko', dial: '+420' },
  { code: 'dk', name: 'Denmark', local: 'Danmark', dial: '+45' },
  { code: 'dj', name: 'Djibouti', local: 'Jabuuti', dial: '+253' },
  { code: 'dm', name: 'Dominica', local: 'Dominica', dial: '+1767' },
  { code: 'do', name: 'Dominican Republic', local: 'República Dominicana', dial: '+1809' },
  { code: 'ec', name: 'Ecuador', local: 'Ecuador', dial: '+593' },
  { code: 'eg', name: 'Egypt', local: 'مصر', dial: '+20' },
  { code: 'sv', name: 'El Salvador', local: 'El Salvador', dial: '+503' },
  { code: 'gq', name: 'Equatorial Guinea', local: 'Guinea Ecuatorial', dial: '+240' },
  { code: 'er', name: 'Eritrea', local: 'ኤርትራ', dial: '+291' },
  { code: 'ee', name: 'Estonia', local: 'Eesti', dial: '+372' },
  { code: 'sz', name: 'Eswatini', local: 'eSwatini', dial: '+268' },
  { code: 'et', name: 'Ethiopia', local: 'ኢትዮጵያ', dial: '+251' },
  { code: 'fk', name: 'Falkland Islands', local: 'Falkland Islands', dial: '+500' },
  { code: 'fo', name: 'Faroe Islands', local: 'Føroyar', dial: '+298' },
  { code: 'fj', name: 'Fiji', local: 'Fiji', dial: '+679' },
  { code: 'fi', name: 'Finland', local: 'Suomi', dial: '+358' },
  { code: 'fr', name: 'France', local: 'France', dial: '+33' },
  { code: 'gf', name: 'French Guiana', local: 'Guyane française', dial: '+594' },
  { code: 'pf', name: 'French Polynesia', local: 'Polynésie française', dial: '+689' },
  { code: 'ga', name: 'Gabon', local: 'Gabon', dial: '+241' },
  { code: 'gm', name: 'Gambia', local: 'The Gambia', dial: '+220' },
  { code: 'ge', name: 'Georgia', local: 'საქართველო', dial: '+995' },
  { code: 'de', name: 'Germany', local: 'Deutschland', dial: '+49' },
  { code: 'gh', name: 'Ghana', local: 'Ghana', dial: '+233' },
  { code: 'gi', name: 'Gibraltar', local: 'Gibraltar', dial: '+350' },
  { code: 'gr', name: 'Greece', local: 'Ελλάδα', dial: '+30' },
  { code: 'gl', name: 'Greenland', local: 'Kalaallit Nunaat', dial: '+299' },
  { code: 'gd', name: 'Grenada', local: 'Grenada', dial: '+1473' },
  { code: 'gp', name: 'Guadeloupe', local: 'Guadeloupe', dial: '+590' },
  { code: 'gu', name: 'Guam', local: 'Guam', dial: '+1671' },
  { code: 'gt', name: 'Guatemala', local: 'Guatemala', dial: '+502' },
  { code: 'gg', name: 'Guernsey', local: 'Guernsey', dial: '+44' },
  { code: 'gn', name: 'Guinea', local: 'Guinée', dial: '+224' },
  { code: 'gw', name: 'Guinea-Bissau', local: 'Guiné-Bissau', dial: '+245' },
  { code: 'gy', name: 'Guyana', local: 'Guyana', dial: '+592' },
  { code: 'ht', name: 'Haiti', local: 'Haïti', dial: '+509' },
  { code: 'hn', name: 'Honduras', local: 'Honduras', dial: '+504' },
  { code: 'hk', name: 'Hong Kong', local: '香港', dial: '+852' },
  { code: 'hu', name: 'Hungary', local: 'Magyarország', dial: '+36' },
  { code: 'is', name: 'Iceland', local: 'Ísland', dial: '+354' },
  { code: 'in', name: 'India', local: 'भारत', dial: '+91' },
  { code: 'id', name: 'Indonesia', local: 'Indonesia', dial: '+62' },
  { code: 'ir', name: 'Iran', local: 'ایران', dial: '+98' },
  { code: 'iq', name: 'Iraq', local: 'العراق', dial: '+964' },
  { code: 'ie', name: 'Ireland', local: 'Éire', dial: '+353' },
  { code: 'im', name: 'Isle of Man', local: 'Isle of Man', dial: '+44' },
  { code: 'il', name: 'Israel', local: 'ישראל', dial: '+972' },
  { code: 'it', name: 'Italy', local: 'Italia', dial: '+39' },
  { code: 'jm', name: 'Jamaica', local: 'Jamaica', dial: '+1876' },
  { code: 'jp', name: 'Japan', local: '日本', dial: '+81' },
  { code: 'je', name: 'Jersey', local: 'Jersey', dial: '+44' },
  { code: 'jo', name: 'Jordan', local: 'الأردن', dial: '+962' },
  { code: 'kz', name: 'Kazakhstan', local: 'Қазақстан', dial: '+7' },
  { code: 'ke', name: 'Kenya', local: 'Kenya', dial: '+254' },
  { code: 'ki', name: 'Kiribati', local: 'Kiribati', dial: '+686' },
  { code: 'xk', name: 'Kosovo', local: 'Kosovë', dial: '+383' },
  { code: 'kw', name: 'Kuwait', local: 'الكويت', dial: '+965' },
  { code: 'kg', name: 'Kyrgyzstan', local: 'Кыргызстан', dial: '+996' },
  { code: 'la', name: 'Laos', local: 'ລາວ', dial: '+856' },
  { code: 'lv', name: 'Latvia', local: 'Latvija', dial: '+371' },
  { code: 'lb', name: 'Lebanon', local: 'لبنان', dial: '+961' },
  { code: 'ls', name: 'Lesotho', local: 'Lesotho', dial: '+266' },
  { code: 'lr', name: 'Liberia', local: 'Liberia', dial: '+231' },
  { code: 'ly', name: 'Libya', local: 'ليبيا', dial: '+218' },
  { code: 'li', name: 'Liechtenstein', local: 'Liechtenstein', dial: '+423' },
  { code: 'lt', name: 'Lithuania', local: 'Lietuva', dial: '+370' },
  { code: 'lu', name: 'Luxembourg', local: 'Luxembourg', dial: '+352' },
  { code: 'mo', name: 'Macao', local: '澳門', dial: '+853' },
  { code: 'mg', name: 'Madagascar', local: 'Madagasikara', dial: '+261' },
  { code: 'mw', name: 'Malawi', local: 'Malawi', dial: '+265' },
  { code: 'my', name: 'Malaysia', local: 'Malaysia', dial: '+60' },
  { code: 'mv', name: 'Maldives', local: 'Maldives', dial: '+960' },
  { code: 'ml', name: 'Mali', local: 'Mali', dial: '+223' },
  { code: 'mt', name: 'Malta', local: 'Malta', dial: '+356' },
  { code: 'mh', name: 'Marshall Islands', local: 'Marshall Islands', dial: '+692' },
  { code: 'mq', name: 'Martinique', local: 'Martinique', dial: '+596' },
  { code: 'mr', name: 'Mauritania', local: 'موريتانيا', dial: '+222' },
  { code: 'mu', name: 'Mauritius', local: 'Maurice', dial: '+230' },
  { code: 'yt', name: 'Mayotte', local: 'Mayotte', dial: '+262' },
  { code: 'mx', name: 'Mexico', local: 'México', dial: '+52' },
  { code: 'fm', name: 'Micronesia', local: 'Micronesia', dial: '+691' },
  { code: 'md', name: 'Moldova', local: 'Moldova', dial: '+373' },
  { code: 'mc', name: 'Monaco', local: 'Monaco', dial: '+377' },
  { code: 'mn', name: 'Mongolia', local: 'Монгол улс', dial: '+976' },
  { code: 'me', name: 'Montenegro', local: 'Crna Gora', dial: '+382' },
  { code: 'ms', name: 'Montserrat', local: 'Montserrat', dial: '+1664' },
  { code: 'ma', name: 'Morocco', local: 'المغرب', dial: '+212' },
  { code: 'mz', name: 'Mozambique', local: 'Moçambique', dial: '+258' },
  { code: 'mm', name: 'Myanmar', local: 'မြန်မာ', dial: '+95' },
  { code: 'na', name: 'Namibia', local: 'Namibia', dial: '+264' },
  { code: 'nr', name: 'Nauru', local: 'Nauru', dial: '+674' },
  { code: 'np', name: 'Nepal', local: 'नेपाल', dial: '+977' },
  { code: 'nl', name: 'Netherlands', local: 'Nederland', dial: '+31' },
  { code: 'nc', name: 'New Caledonia', local: 'Nouvelle-Calédonie', dial: '+687' },
  { code: 'nz', name: 'New Zealand', local: 'New Zealand', dial: '+64' },
  { code: 'ni', name: 'Nicaragua', local: 'Nicaragua', dial: '+505' },
  { code: 'ne', name: 'Niger', local: 'Niger', dial: '+227' },
  { code: 'ng', name: 'Nigeria', local: 'Nigeria', dial: '+234' },
  { code: 'nu', name: 'Niue', local: 'Niue', dial: '+683' },
  { code: 'nf', name: 'Norfolk Island', local: 'Norfolk Island', dial: '+672' },
  { code: 'kp', name: 'North Korea', local: '북한', dial: '+850' },
  { code: 'mk', name: 'North Macedonia', local: 'Северна Македонија', dial: '+389' },
  { code: 'mp', name: 'Northern Mariana Islands', local: 'Northern Mariana Islands', dial: '+1670' },
  { code: 'no', name: 'Norway', local: 'Norge', dial: '+47' },
  { code: 'om', name: 'Oman', local: 'عمان', dial: '+968' },
  { code: 'pk', name: 'Pakistan', local: 'پاکستان', dial: '+92' },
  { code: 'pw', name: 'Palau', local: 'Belau', dial: '+680' },
  { code: 'ps', name: 'Palestine', local: 'فلسطين', dial: '+970' },
  { code: 'pa', name: 'Panama', local: 'Panamá', dial: '+507' },
  { code: 'pg', name: 'Papua New Guinea', local: 'Papua Niugini', dial: '+675' },
  { code: 'py', name: 'Paraguay', local: 'Paraguay', dial: '+595' },
  { code: 'pe', name: 'Peru', local: 'Perú', dial: '+51' },
  { code: 'ph', name: 'Philippines', local: 'Pilipinas', dial: '+63' },
  { code: 'pl', name: 'Poland', local: 'Polska', dial: '+48' },
  { code: 'pt', name: 'Portugal', local: 'Portugal', dial: '+351' },
  { code: 'pr', name: 'Puerto Rico', local: 'Puerto Rico', dial: '+1787' },
  { code: 'qa', name: 'Qatar', local: 'قطر', dial: '+974' },
  { code: 're', name: 'Réunion', local: 'La Réunion', dial: '+262' },
  { code: 'ro', name: 'Romania', local: 'România', dial: '+40' },
  { code: 'ru', name: 'Russia', local: 'Россия', dial: '+7' },
  { code: 'rw', name: 'Rwanda', local: 'u Rwanda', dial: '+250' },
  { code: 'bl', name: 'Saint Barthélemy', local: 'Saint-Barthélemy', dial: '+590' },
  { code: 'sh', name: 'Saint Helena', local: 'Saint Helena', dial: '+290' },
  { code: 'kn', name: 'Saint Kitts and Nevis', local: 'Saint Kitts and Nevis', dial: '+1869' },
  { code: 'lc', name: 'Saint Lucia', local: 'Saint Lucia', dial: '+1758' },
  { code: 'mf', name: 'Saint Martin', local: 'Saint-Martin', dial: '+590' },
  { code: 'pm', name: 'Saint Pierre and Miquelon', local: 'Saint-Pierre-et-Miquelon', dial: '+508' },
  { code: 'vc', name: 'Saint Vincent and the Grenadines', local: 'Saint Vincent and the Grenadines', dial: '+1784' },
  { code: 'ws', name: 'Samoa', local: 'Samoa', dial: '+685' },
  { code: 'sm', name: 'San Marino', local: 'San Marino', dial: '+378' },
  { code: 'st', name: 'São Tomé & Príncipe', local: 'São Tomé e Príncipe', dial: '+239' },
  { code: 'sa', name: 'Saudi Arabia', local: 'السعودية', dial: '+966' },
  { code: 'sn', name: 'Senegal', local: 'Sénégal', dial: '+221' },
  { code: 'rs', name: 'Serbia', local: 'Србија', dial: '+381' },
  { code: 'sc', name: 'Seychelles', local: 'Sesel', dial: '+248' },
  { code: 'sl', name: 'Sierra Leone', local: 'Sierra Leone', dial: '+232' },
  { code: 'sg', name: 'Singapore', local: 'Singapore', dial: '+65' },
  { code: 'sx', name: 'Sint Maarten', local: 'Sint Maarten', dial: '+1721' },
  { code: 'sk', name: 'Slovakia', local: 'Slovensko', dial: '+421' },
  { code: 'si', name: 'Slovenia', local: 'Slovenija', dial: '+386' },
  { code: 'sb', name: 'Solomon Islands', local: 'Solomon Islands', dial: '+677' },
  { code: 'so', name: 'Somalia', local: 'Soomaaliya', dial: '+252' },
  { code: 'za', name: 'South Africa', local: 'South Africa', dial: '+27' },
  { code: 'kr', name: 'South Korea', local: '대한민국', dial: '+82' },
  { code: 'ss', name: 'South Sudan', local: 'South Sudan', dial: '+211' },
  { code: 'es', name: 'Spain', local: 'España', dial: '+34' },
  { code: 'lk', name: 'Sri Lanka', local: 'ශ්‍රී ලංකාව', dial: '+94' },
  { code: 'sd', name: 'Sudan', local: 'السودان', dial: '+249' },
  { code: 'sr', name: 'Suriname', local: 'Suriname', dial: '+597' },
  { code: 'se', name: 'Sweden', local: 'Sverige', dial: '+46' },
  { code: 'ch', name: 'Switzerland', local: 'Schweiz', dial: '+41' },
  { code: 'sy', name: 'Syria', local: 'سوريا', dial: '+963' },
  { code: 'tw', name: 'Taiwan', local: '臺灣', dial: '+886' },
  { code: 'tj', name: 'Tajikistan', local: 'Тоҷикистон', dial: '+992' },
  { code: 'tz', name: 'Tanzania', local: 'Tanzania', dial: '+255' },
  { code: 'th', name: 'Thailand', local: 'ประเทศไทย', dial: '+66' },
  { code: 'tl', name: 'Timor-Leste', local: 'Timor-Leste', dial: '+670' },
  { code: 'tg', name: 'Togo', local: 'Togo', dial: '+228' },
  { code: 'tk', name: 'Tokelau', local: 'Tokelau', dial: '+690' },
  { code: 'to', name: 'Tonga', local: 'Tonga', dial: '+676' },
  { code: 'tt', name: 'Trinidad and Tobago', local: 'Trinidad and Tobago', dial: '+1868' },
  { code: 'tn', name: 'Tunisia', local: 'تونس', dial: '+216' },
  { code: 'tr', name: 'Türkiye', local: 'Türkiye', dial: '+90' },
  { code: 'tm', name: 'Turkmenistan', local: 'Türkmenistan', dial: '+993' },
  { code: 'tc', name: 'Turks and Caicos Islands', local: 'Turks and Caicos Islands', dial: '+1649' },
  { code: 'tv', name: 'Tuvalu', local: 'Tuvalu', dial: '+688' },
  { code: 'ug', name: 'Uganda', local: 'Uganda', dial: '+256' },
  { code: 'ua', name: 'Ukraine', local: 'Україна', dial: '+380' },
  { code: 'ae', name: 'United Arab Emirates', local: 'الإمارات', dial: '+971' },
  { code: 'gb', name: 'United Kingdom', local: 'United Kingdom', dial: '+44' },
  { code: 'us', name: 'United States', local: 'United States', dial: '+1' },
  { code: 'vi', name: 'US Virgin Islands', local: 'US Virgin Islands', dial: '+1340' },
  { code: 'uy', name: 'Uruguay', local: 'Uruguay', dial: '+598' },
  { code: 'uz', name: 'Uzbekistan', local: 'Oʻzbekiston', dial: '+998' },
  { code: 'vu', name: 'Vanuatu', local: 'Vanuatu', dial: '+678' },
  { code: 'va', name: 'Vatican City', local: 'Città del Vaticano', dial: '+39' },
  { code: 've', name: 'Venezuela', local: 'Venezuela', dial: '+58' },
  { code: 'vn', name: 'Vietnam', local: 'Việt Nam', dial: '+84' },
  { code: 'wf', name: 'Wallis and Futuna', local: 'Wallis-et-Futuna', dial: '+681' },
  { code: 'ye', name: 'Yemen', local: 'اليمن', dial: '+967' },
  { code: 'zm', name: 'Zambia', local: 'Zambia', dial: '+260' },
  { code: 'zw', name: 'Zimbabwe', local: 'Zimbabwe', dial: '+263' },
]

const FLAG_STORAGE_KEY = 'WhatsAppweb.countryFlags.v1'

export function getCountryFlagUrl(code: string): string {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`
}

let flagCache: Record<string, string> = {}
let storageLoaded = false
let storageLoadPromise: Promise<Record<string, string>> | null = null
const inflightDownloads = new Map<string, Promise<string | null>>()
const flagListeners = new Set<() => void>()

function notifyFlagListeners(): void {
  flagListeners.forEach((listener) => listener())
}

function subscribeFlags(listener: () => void): () => void {
  flagListeners.add(listener)
  return () => flagListeners.delete(listener)
}

async function loadFlagsFromStorage(): Promise<Record<string, string>> {
  if (storageLoaded) return flagCache
  if (storageLoadPromise) return storageLoadPromise

  storageLoadPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(FLAG_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>
        if (parsed && typeof parsed === 'object') {
          flagCache = { ...parsed, ...flagCache }
        }
      }
    } catch {
      // Ignore storage read failure
    } finally {
      storageLoaded = true
      storageLoadPromise = null
      notifyFlagListeners()
    }
    return flagCache
  })()

  return storageLoadPromise
}

async function persistFlagsToStorage(): Promise<void> {
  try {
    await AsyncStorage.setItem(FLAG_STORAGE_KEY, JSON.stringify(flagCache))
  } catch {
    // Ignore storage write failure
  }
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const FileReaderCtor = (globalThis as unknown as {
        FileReader?: new () => {
          result: string | ArrayBuffer | null
          onloadend: (() => void) | null
          onerror: (() => void) | null
          readAsDataURL: (b: Blob) => void
        }
      }).FileReader
      if (!FileReaderCtor) {
        resolve(null)
        return
      }
      const reader = new FileReaderCtor()
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null)
      }
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    } catch {
      resolve(null)
    }
  })
}

export async function cacheCountryFlag(code: string): Promise<string | null> {
  const cleanCode = code.trim().toLowerCase()
  if (!cleanCode) return null

  await loadFlagsFromStorage()
  if (flagCache[cleanCode]) {
    return flagCache[cleanCode]
  }

  const existingTask = inflightDownloads.get(cleanCode)
  if (existingTask) return existingTask

  const task = (async () => {
    try {
      const response = await fetch(getCountryFlagUrl(cleanCode))
      if (!response.ok) return null
      const blob = await response.blob()
      const dataUrl = await blobToDataUrl(blob)
      if (!dataUrl || !dataUrl.startsWith('data:image/')) return null

      flagCache = {
        ...flagCache,
        [cleanCode]: dataUrl,
      }
      await persistFlagsToStorage()
      notifyFlagListeners()
      return dataUrl
    } catch {
      return null
    } finally {
      inflightDownloads.delete(cleanCode)
    }
  })()

  inflightDownloads.set(cleanCode, task)
  return task
}

export function prefetchCountryFlags(countries: CountryOption[]): void {
  void loadFlagsFromStorage().then(() => {
    for (const country of countries) {
      const cleanCode = country.code.trim().toLowerCase()
      if (cleanCode && !flagCache[cleanCode]) {
        void cacheCountryFlag(cleanCode)
      }
    }
  })
}

function CountryFlagImage({
  code,
  style,
}: {
  code: string
  style: object
}) {
  const cleanCode = code.trim().toLowerCase()
  const [, forceTick] = useState(0)

  useEffect(() => {
    const unsub = subscribeFlags(() => forceTick((n) => n + 1))
    void loadFlagsFromStorage().then(() => {
      if (!flagCache[cleanCode]) {
        void cacheCountryFlag(cleanCode)
      }
    })
    return unsub
  }, [cleanCode])

  const storedUri = flagCache[cleanCode]
  const uri = storedUri || getCountryFlagUrl(cleanCode)

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode="cover"
      onLoadEnd={() => {
        if (!flagCache[cleanCode]) {
          void cacheCountryFlag(cleanCode)
        }
      }}
    />
  )
}

interface CountrySelectProps {
  value: CountryOption
  onChange: (country: CountryOption) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  countries?: CountryOption[]
}

export function CountrySelect({
  value,
  onChange,
  open,
  onOpenChange,
  countries = WORLD_COUNTRIES,
}: CountrySelectProps) {
  const [search, setSearch] = useState('')

  useEffect(() => {
    void loadFlagsFromStorage()
  }, [])

  useEffect(() => {
    if (open) {
      prefetchCountryFlags(countries)
    } else {
      setSearch('')
    }
  }, [countries, open])

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return countries
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.local.toLowerCase().includes(q) ||
        c.dial.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q),
    )
  }, [countries, search])

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.trigger, open && styles.triggerOpen]}
        onPress={() => onOpenChange(!open)}
        activeOpacity={0.8}
      >
        <View style={styles.triggerLeft}>
          <CountryFlagImage code={value.code} style={styles.flagSmall} />
          <Text style={styles.triggerText} numberOfLines={1} ellipsizeMode="tail">
            {value.name}
          </Text>
        </View>
        {open ? (
          <ChevronUp size={16} color="#8696a0" strokeWidth={2} />
        ) : (
          <ChevronDown size={16} color="#8696a0" strokeWidth={2} />
        )}
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => onOpenChange(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => onOpenChange(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.searchWrap}>
              <TextInput
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                placeholder="Search any country or code..."
                placeholderTextColor="#8696a0"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <ScrollView style={styles.listScroll} keyboardShouldPersistTaps="handled">
              {filteredCountries.length === 0 ? (
                <Text style={styles.emptyText}>No country found</Text>
              ) : (
                filteredCountries.map((country) => {
                  const isSelected =
                    country.code === value.code && country.dial === value.dial
                  return (
                    <TouchableOpacity
                      key={`${country.code}-${country.dial}`}
                      style={[styles.row, isSelected && styles.rowSelected]}
                      onPress={() => {
                        onChange(country)
                        onOpenChange(false)
                      }}
                      activeOpacity={0.75}
                    >
                      <View style={styles.rowLeft}>
                        <CountryFlagImage code={country.code} style={styles.flagRow} />
                        <View style={styles.nameCol}>
                          <Text
                            style={[styles.countryName, isSelected && styles.countryNameSelected]}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                          >
                            {country.name}
                          </Text>
                          <Text
                            style={styles.countryLocal}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                          >
                            {country.local}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.rowRight}>
                        <Text style={styles.dialCode}>{country.dial}</Text>
                        {isSelected ? (
                          <Check size={16} color="#25d366" strokeWidth={2.4} />
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  )
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  trigger: {
    height: 50,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 16,
    gap: 10,
  },
  triggerOpen: {
    borderColor: '#25d366',
  },
  triggerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flagSmall: {
    width: 24,
    height: 16,
    borderRadius: 2,
    backgroundColor: '#202c33',
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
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
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  searchWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    backgroundColor: '#111b21',
  },
  searchInput: {
    height: 40,
    borderRadius: 999,
    backgroundColor: '#0b141a',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#e9edef',
  },
  listScroll: {
    maxHeight: 340,
  },
  emptyText: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    textAlign: 'center',
    fontSize: 13.5,
    color: '#8696a0',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 10,
  },
  rowSelected: {
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flagRow: {
    width: 24,
    height: 16,
    borderRadius: 2,
    backgroundColor: '#202c33',
  },
  nameCol: {
    flex: 1,
    flexDirection: 'column',
  },
  countryName: {
    fontSize: 14.5,
    lineHeight: 18,
    color: '#e9edef',
  },
  countryNameSelected: {
    color: '#25d366',
    fontWeight: '600',
  },
  countryLocal: {
    marginTop: 2,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#8696a0',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dialCode: {
    fontSize: 13.5,
    color: '#8696a0',
  },
})
