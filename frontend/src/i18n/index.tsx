import { Fragment, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import en from "./en";
import da from "./da";
import it from "./it";

export type MessageKey = keyof typeof en;
/** Every language must translate every key; a missing one is a type error. */
export type Messages = Record<MessageKey, string>;

/** Keys that come in `_one` / `_other` forms, named without the suffix. */
export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}_one` ? Base : never;
}[MessageKey];

type Vars = Record<string, string | number>;

/** Language names are written in their own language, so anyone can find theirs. */
export const LOCALES = {
  en: "English",
  da: "Dansk",
  it: "Italiano",
} as const;

export type Locale = keyof typeof LOCALES;

const CATALOGS: Record<Locale, Messages> = { en, da, it };
const STORAGE_KEY = "kanidm-admin.locale";

function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in LOCALES;
}

function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage can be blocked; fall back to the browser's languages.
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const language = tag.split("-")[0]?.toLowerCase();
    if (isLocale(language)) return language;
  }
  return "en";
}

let currentLocale: Locale = detectLocale();
document.documentElement.lang = currentLocale;
const listeners = new Set<() => void>();

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale) {
  if (locale === currentLocale) return;
  currentLocale = locale;
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Not remembering the choice is fine; it still applies to this visit.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** Translates a message into the current language, filling in `{name}` placeholders. */
export function t(key: MessageKey, vars?: Vars): string {
  return interpolate(CATALOGS[currentLocale][key] ?? en[key], vars);
}

/** Picks the singular or plural form for `count`; `{count}` is available in the message. */
export function plural(key: PluralKey, count: number, vars?: Vars): string {
  const form = new Intl.PluralRules(currentLocale).select(count) === "one" ? "one" : "other";
  return t(`${key}_${form}` as MessageKey, { count, ...vars });
}

/** Like `t`, but placeholders can be filled with elements such as `<strong>` or links. */
export function tRich(key: MessageKey, vars: Record<string, ReactNode>): ReactNode {
  const parts = t(key).split(/\{(\w+)\}/);
  return parts.map((part, i) => (
    // Odd indices are placeholder names captured by the split.
    <Fragment key={i}>{i % 2 === 1 ? (vars[part] ?? `{${part}}`) : part}</Fragment>
  ));
}

/**
 * Locale for dates and numbers. Prefers the browser's regional variant when it
 * speaks the same language (so English readers keep en-GB or en-US dates).
 */
export function formattingLocale(): string {
  const browser = navigator.language;
  return browser?.toLowerCase().startsWith(currentLocale) ? browser : currentLocale;
}

/**
 * Re-renders the calling component when the language changes. Every component
 * that shows text should call it, even if it only uses the plain `t` helpers.
 */
export function useI18n() {
  const locale = useSyncExternalStore(subscribe, getLocale);
  return { locale, setLocale, t, plural, tRich };
}
