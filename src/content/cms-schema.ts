import { z } from 'astro/zod';
import { locales, type Locale } from './locales';

export const requiredText = z.string().trim().min(1, 'Enter a value.');
export const omittedText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value ?? '');
export const slug = z
  .string()
  .max(100, 'Use at most 100 characters for the web address ending.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.');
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
  const errors: string[] = [];
  const entries = Object.entries(files).flatMap(([file, raw]) => {
    // A new entry can be saved while its content is still being drafted.
    if (
      raw &&
      typeof raw === 'object' &&
      (!('published' in raw) || raw.published == null || raw.published === false)
    )
      return [];
    const result = schema.safeParse(raw);
    if (!result.success) {
      errors.push(`${file}\n${z.prettifyError(result.error)}`);
      return [];
    }
    const id = file.slice(file.lastIndexOf('/') + 1, -'.json'.length);
    return [{ id, ...result.data }];
  });

  if (errors.length) {
    throw new Error(
      'Pages CMS could not publish these entries. Complete the fields listed below or turn off "Show on website".\n\n' +
        errors.join('\n\n'),
    );
  }

  return entries.sort((first, second) => first.order - second.order || first.id.localeCompare(second.id));
}

export function checkUniqueSlugs<T extends { id: string }>(
  items: T[],
  collection: string,
  getSlug: (item: T, locale: Locale) => string,
) {
  const errors: string[] = [];
  for (const locale of locales) {
    const seen = new Map<string, string>();
    for (const item of items) {
      const value = getSlug(item, locale);
      const previous = seen.get(value);
      if (previous) {
        errors.push(`${locale}: "${value}" is used by ${previous}.json and ${item.id}.json.`);
      } else {
        seen.set(value, item.id);
      }
    }
  }
  if (errors.length) {
    throw new Error(
      `Pages CMS could not publish ${collection}. Change one "Web address ending" for each conflict below.\n\n` +
        errors.join('\n'),
    );
  }
}
