import { z } from 'astro/zod';
import { locales, type Locale } from './locales';

export const requiredText = z.string().trim().min(1);
export const omittedText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value ?? '');
export const slug = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const order = z
  .number()
  .int()
  .min(0)
  .nullish()
  .transform((value) => value ?? 10);

export function isSiteLink(value: string) {
  return (
    /^\/(?!\/)[^\\\s]*$/.test(value) ||
    /^#[\w-]+$/.test(value) ||
    z.url({ protocol: /^https$/ }).safeParse(value).success
  );
}

export function allLanguages<T extends z.ZodType>(schema: T) {
  return z.object({ fr: schema, en: schema, lb: schema });
}

export function readPublishedEntries<T extends { order: number }>(
  files: Record<string, unknown>,
  schema: z.ZodType<T>,
) {
  return Object.entries(files)
    .flatMap(([file, raw]) => {
      // A new entry can be saved while its content is still being drafted.
      if (
        raw &&
        typeof raw === 'object' &&
        (!('published' in raw) || raw.published == null || raw.published === false)
      )
        return [];
      const result = schema.safeParse(raw);
      if (!result.success) throw new Error(file + ': ' + z.prettifyError(result.error));
      const id = file.slice(file.lastIndexOf('/') + 1, -'.json'.length);
      return [{ id, ...result.data }];
    })
    .sort((first, second) => first.order - second.order || first.id.localeCompare(second.id));
}

export function checkUniqueSlugs<T>(items: T[], getSlug: (item: T, locale: Locale) => string) {
  for (const locale of locales) {
    const seen = new Set<string>();
    for (const item of items) {
      const value = getSlug(item, locale);
      if (seen.has(value)) throw new Error('Duplicate published URL in ' + locale + ': ' + value);
      seen.add(value);
    }
  }
}
