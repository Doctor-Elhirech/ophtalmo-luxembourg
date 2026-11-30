export const locales = ['fr', 'en', 'lb'] as const;
export type Locale = (typeof locales)[number];

export function localizedCopy<T extends Record<string, Record<Locale, unknown>>>(
  copy: T,
  locale: Locale,
) {
  return Object.fromEntries(Object.entries(copy).map(([key, value]) => [key, value[locale]])) as {
    [Key in keyof T]: T[Key][Locale];
  };
}
