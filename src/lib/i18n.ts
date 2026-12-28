export type SupportedLocale = "en" | "es" | "fr" | "de" | "ar" | "hi";

export interface LocaleConfig {
  code: SupportedLocale;
  label: string;
  dir: "ltr" | "rtl";
}

export const SUPPORTED_LOCALES: LocaleConfig[] = [
  { code: "en", label: "English", dir: "ltr" },
  { code: "es", label: "Español (Beta)", dir: "ltr" },
  { code: "fr", label: "Français (Beta)", dir: "ltr" },
  { code: "de", label: "Deutsch (Beta)", dir: "ltr" },
  { code: "ar", label: "العربية (Beta)", dir: "rtl" },
  { code: "hi", label: "हिन्दी (Beta)", dir: "ltr" },
];

// MVP dictionary: UI chrome only. Financial and legal terms remain in reviewed English by default.
const DICTIONARY: Record<SupportedLocale, Record<string, string>> = {
  en: {
    dashboardTitle: "Accounts Receivable Dashboard",
    invoicesTitle: "Invoices",
    customersTitle: "Customers",
  },
  es: {
    dashboardTitle: "Panel de Cuentas por Cobrar",
    invoicesTitle: "Facturas",
    customersTitle: "Clientes",
  },
  fr: {
    dashboardTitle: "Tableau de Bord Créances",
    invoicesTitle: "Factures",
    customersTitle: "Clients",
  },
  de: {
    dashboardTitle: "Debitorenbuchhaltung",
    invoicesTitle: "Rechnungen",
    customersTitle: "Kunden",
  },
  ar: {
    dashboardTitle: "لوحة الذمم المدينة",
    invoicesTitle: "الفواتير",
    customersTitle: "العملاء",
  },
  hi: {
    dashboardTitle: "प्राप्य खाते डैशबोर्ड",
    invoicesTitle: "चालान",
    customersTitle: "ग्राहक",
  },
};

export function translate(locale: string | undefined, key: string): string {
  const code = (locale || "en") as SupportedLocale;
  return DICTIONARY[code]?.[key] ?? DICTIONARY.en[key] ?? key;
}

export function getLocaleDirection(locale: string | undefined): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
