import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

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

export function getCountryFlagUrl(code: string): string {
  return `https://flagcdn.com/w40/${code}.png`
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
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) {
      setSearch('')
      return
    }
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open, onOpenChange])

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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex h-[50px] w-full cursor-pointer items-center justify-between rounded-full border border-[#8696a0] bg-white px-4 text-[15px] text-[#111b21] transition-colors hover:border-[#008069] focus:border-[#008069] focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <img
            src={getCountryFlagUrl(value.code)}
            alt={`${value.name} flag`}
            className="h-[16px] w-[24px] shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(17,27,33,0.12)]"
          />
          <span className="truncate text-[15px] text-[#111b21]">{value.name}</span>
        </span>
        <ChevronDown
          className={`size-[18px] shrink-0 text-[#3b4a54] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute top-[56px] right-0 left-0 z-30 overflow-hidden rounded-[16px] bg-white shadow-[0_8px_24px_rgba(11,20,26,0.14),0_0_0_1px_rgba(17,27,33,0.06)]">
          <div className="sticky top-0 z-10 bg-white px-3.5 pt-3 pb-2.5">
            <div className="flex h-[38px] w-full items-center gap-2.5 rounded-full bg-[#f0f2f5] px-3.5">
              <Search className="size-4 shrink-0 text-[#54656f]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search any country or code..."
                autoFocus
                className="w-full border-none bg-transparent text-[14px] text-[#111b21] outline-none"
              />
            </div>
          </div>

          <ul className="max-h-[240px] list-none overflow-y-auto pb-1.5">
            {filteredCountries.length === 0 ? (
              <li className="px-4 py-4 text-center text-[13.5px] text-[#667781]">
                No country found
              </li>
            ) : (
              filteredCountries.map((country) => {
                const isSelected =
                  country.code === value.code && country.dial === value.dial
                return (
                  <li key={`${country.code}-${country.dial}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(country)
                        onOpenChange(false)
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-[#f5f6f6] ${
                        isSelected ? 'bg-[#f0f2f5]' : ''
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <img
                          src={getCountryFlagUrl(country.code)}
                          alt={`${country.name} flag`}
                          loading="lazy"
                          className="h-[16px] w-[24px] shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(17,27,33,0.12)]"
                        />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-[14.5px] leading-[1.25] text-[#111b21]">
                            {country.name}
                          </span>
                          <span className="mt-0.5 truncate text-[12.5px] leading-[1.25] text-[#54656f]">
                            {country.local}
                          </span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2.5">
                        <span className="text-[13.5px] text-[#54656f]">{country.dial}</span>
                        {isSelected && <Check className="size-[18px] text-[#008069]" />}
                      </span>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
