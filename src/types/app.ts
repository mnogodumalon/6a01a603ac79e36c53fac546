// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Ausgabenerfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    kategorie?: LookupValue;
    betrag?: number;
    waehrung?: LookupValue;
    zahlungsart?: LookupValue;
    ort?: string;
    beleg?: string;
    notiz?: string;
  };
}

export const APP_IDS = {
  AUSGABENERFASSUNG: '6a01a5ec54dd820c5da178ac',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'ausgabenerfassung': {
    kategorie: [{ key: "unterkunft", label: "Unterkunft" }, { key: "verpflegung", label: "Verpflegung" }, { key: "transport", label: "Transport" }, { key: "aktivitaeten", label: "Aktivitäten & Ausflüge" }, { key: "einkaufen", label: "Einkaufen & Souvenirs" }, { key: "gesundheit", label: "Gesundheit & Apotheke" }, { key: "kommunikation", label: "Kommunikation" }, { key: "sonstiges", label: "Sonstiges" }],
    waehrung: [{ key: "eur", label: "Euro (EUR)" }, { key: "usd", label: "US-Dollar (USD)" }, { key: "gbp", label: "Britisches Pfund (GBP)" }, { key: "chf", label: "Schweizer Franken (CHF)" }, { key: "jpy", label: "Japanischer Yen (JPY)" }, { key: "try", label: "Türkische Lira (TRY)" }, { key: "hrk", label: "Kroatische Kuna (HRK)" }, { key: "sonstige", label: "Sonstige" }],
    zahlungsart: [{ key: "bargeld", label: "Bargeld" }, { key: "kreditkarte", label: "Kreditkarte" }, { key: "ec_karte", label: "EC-Karte" }, { key: "sonstige_zahlung", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'ausgabenerfassung': {
    'datum': 'date/date',
    'kategorie': 'lookup/select',
    'betrag': 'number',
    'waehrung': 'lookup/select',
    'zahlungsart': 'lookup/radio',
    'ort': 'string/text',
    'beleg': 'file',
    'notiz': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateAusgabenerfassung = StripLookup<Ausgabenerfassung['fields']>;