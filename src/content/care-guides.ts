import { z } from 'astro/zod';
import {
  allLanguages,
  checkUniqueSlugs,
  omittedText,
  order,
  readPublishedEntries,
  requiredText,
  slug,
} from './cms-schema';
import { localePath, type Locale } from './translations';

const source = z.object({ label: requiredText, url: z.url({ protocol: /^https$/ }) }).nullish();
const guideContent = z.object({
  slug,
  title: requiredText,
  description: requiredText,
  name: requiredText,
  heroLabel: requiredText,
  heroTitle: requiredText,
  heroEmphasis: omittedText,
  intro: requiredText,
  profileNote: requiredText,
  sections: z
    .array(
      z.object({
        heading: requiredText,
        paragraphs: z.array(requiredText).default([]),
        bullets: z.array(requiredText).nullish(),
        source,
      }),
    )
    .min(1, 'Add at least one guide section.'),
  questions: z
    .array(z.object({ question: requiredText, answer: requiredText, source }))
    .default([]),
  bookingIntro: requiredText,
});

const guideSchema = z.object({
  published: z.literal(true),
  order,
  translation: allLanguages(guideContent),
});

const files = import.meta.glob('./cms/guides/*.json', { eager: true, import: 'default' });
export const publishedGuides = readPublishedEntries(files, guideSchema);
checkUniqueSlugs(publishedGuides, 'Care guides', (guide, locale) => guide.translation[locale].slug);
export type PublishedGuide = (typeof publishedGuides)[number];
export const careGuidePath = (locale: Locale, guide: PublishedGuide) =>
  localePath(locale, 'expertise') + guide.translation[locale].slug + '/';
