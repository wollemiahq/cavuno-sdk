/**
 * ISO 3166-1 alpha-2 country lexicon — the `country` slice of the remote-
 * permit taxonomy (`GET /v1/taxonomies/remote-permits`), published so a
 * picker on any surface offers exactly the set the API accepts. Mirrors the
 * platform's canonical `COUNTRIES` dataset (`world-countries` minus `KP`,
 * plus `XK`/Kosovo); an  parity test asserts the mirror cannot
 * drift. Codes only — display names localize at render via
 * `countryOptions(language)`.
 */

import { normalizeLocale } from './locale';

export const COUNTRY_CODES = [
  'AD',
  'AE',
  'AF',
  'AG',
  'AI',
  'AL',
  'AM',
  'AO',
  'AQ',
  'AR',
  'AS',
  'AT',
  'AU',
  'AW',
  'AX',
  'AZ',
  'BA',
  'BB',
  'BD',
  'BE',
  'BF',
  'BG',
  'BH',
  'BI',
  'BJ',
  'BL',
  'BM',
  'BN',
  'BO',
  'BQ',
  'BR',
  'BS',
  'BT',
  'BV',
  'BW',
  'BY',
  'BZ',
  'CA',
  'CC',
  'CD',
  'CF',
  'CG',
  'CH',
  'CI',
  'CK',
  'CL',
  'CM',
  'CN',
  'CO',
  'CR',
  'CU',
  'CV',
  'CW',
  'CX',
  'CY',
  'CZ',
  'DE',
  'DJ',
  'DK',
  'DM',
  'DO',
  'DZ',
  'EC',
  'EE',
  'EG',
  'EH',
  'ER',
  'ES',
  'ET',
  'FI',
  'FJ',
  'FK',
  'FM',
  'FO',
  'FR',
  'GA',
  'GB',
  'GD',
  'GE',
  'GF',
  'GG',
  'GH',
  'GI',
  'GL',
  'GM',
  'GN',
  'GP',
  'GQ',
  'GR',
  'GS',
  'GT',
  'GU',
  'GW',
  'GY',
  'HK',
  'HM',
  'HN',
  'HR',
  'HT',
  'HU',
  'ID',
  'IE',
  'IL',
  'IM',
  'IN',
  'IO',
  'IQ',
  'IR',
  'IS',
  'IT',
  'JE',
  'JM',
  'JO',
  'JP',
  'KE',
  'KG',
  'KH',
  'KI',
  'KM',
  'KN',
  'KR',
  'KW',
  'KY',
  'KZ',
  'LA',
  'LB',
  'LC',
  'LI',
  'LK',
  'LR',
  'LS',
  'LT',
  'LU',
  'LV',
  'LY',
  'MA',
  'MC',
  'MD',
  'ME',
  'MF',
  'MG',
  'MH',
  'MK',
  'ML',
  'MM',
  'MN',
  'MO',
  'MP',
  'MQ',
  'MR',
  'MS',
  'MT',
  'MU',
  'MV',
  'MW',
  'MX',
  'MY',
  'MZ',
  'NA',
  'NC',
  'NE',
  'NF',
  'NG',
  'NI',
  'NL',
  'NO',
  'NP',
  'NR',
  'NU',
  'NZ',
  'OM',
  'PA',
  'PE',
  'PF',
  'PG',
  'PH',
  'PK',
  'PL',
  'PM',
  'PN',
  'PR',
  'PS',
  'PT',
  'PW',
  'PY',
  'QA',
  'RE',
  'RO',
  'RS',
  'RU',
  'RW',
  'SA',
  'SB',
  'SC',
  'SD',
  'SE',
  'SG',
  'SH',
  'SI',
  'SJ',
  'SK',
  'SL',
  'SM',
  'SN',
  'SO',
  'SR',
  'SS',
  'ST',
  'SV',
  'SX',
  'SY',
  'SZ',
  'TC',
  'TD',
  'TF',
  'TG',
  'TH',
  'TJ',
  'TK',
  'TL',
  'TM',
  'TN',
  'TO',
  'TR',
  'TT',
  'TV',
  'TW',
  'TZ',
  'UA',
  'UG',
  'UM',
  'US',
  'UY',
  'UZ',
  'VA',
  'VC',
  'VE',
  'VG',
  'VI',
  'VN',
  'VU',
  'WF',
  'WS',
  'XK',
  'YE',
  'YT',
  'ZA',
  'ZM',
  'ZW',
] as const;

export type IsoCountryCode = (typeof COUNTRY_CODES)[number];

export interface CountryOption {
  code: IsoCountryCode;
  name: string;
}

function regionNames(language: string): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([language], { type: 'region' });
  } catch {
    return null;
  }
}

function collator(language: string): Intl.Collator {
  try {
    return new Intl.Collator(language);
  } catch {
    // Default collator (runtime locale) only for sort stability when the
    // board language is unusable — names still fall back to ISO codes.
    return new Intl.Collator();
  }
}

const COUNTRY_OPTIONS_CACHE_MAX = 32;
const countryOptionsCache = new Map<string, readonly CountryOption[]>();
const INVALID_LOCALE_COUNTRY_OPTIONS: readonly CountryOption[] = [
  ...COUNTRY_CODES,
]
  .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  .map((code) => ({ code, name: code }));

/**
 * The complete country option list, display-named in the BOARD language
 * and sorted by that language's
 * collation — the shape a country picker renders. Falls back to the bare
 * code when the runtime cannot name a region. When the board language is
 * invalid or unsupported (`normalizeLocale` → `null`), returns ISO codes
 * as names sorted by code — never host-default English names/collation.
 */
export function countryOptions(language: string): CountryOption[] {
  const locale = normalizeLocale(language);
  if (!locale) {
    return INVALID_LOCALE_COUNTRY_OPTIONS.map((option) => ({ ...option }));
  }
  let cached = countryOptionsCache.get(locale);
  if (!cached) {
    const names = regionNames(locale);
    const compare = collator(locale).compare;
    cached = COUNTRY_CODES.map((code) => ({
      code,
      name: names?.of(code) ?? code,
    })).sort((a, b) => compare(a.name, b.name));
    if (countryOptionsCache.size >= COUNTRY_OPTIONS_CACHE_MAX) {
      countryOptionsCache.clear();
    }
    countryOptionsCache.set(locale, cached);
  }
  return cached.map((option) => ({ ...option }));
}
