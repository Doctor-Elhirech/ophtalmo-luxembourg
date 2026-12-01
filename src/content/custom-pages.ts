import { existsSync } from 'node:fs';
import { z } from 'astro/zod';
import { isCmsImage } from '../config/cms-media.mjs';
import {
  allLanguages,
  checkUniqueSlugs,
  isSiteLink,
  omittedText,
  order,
  readPublishedEntries,
  requiredText,
  slug,
} from './cms-schema';
import { homepageSelection, localePath, type Locale } from './translations';

const imagePath = z
  .string()
  .refine(
    (path) => isCmsImage(path) && existsSync('public' + path),
    'Choose an image that still exists in Website photos.',
  );
const linkPath = z
  .string()
  .refine(
    isSiteLink,
    'Use a website path beginning with /, a section link beginning with #, or an https:// link.',
  );

const section = z.discriminatedUnion('_block', [
  z.object({ _block: z.literal('text'), heading: omittedText, body: requiredText }),
  z.object({
    _block: z.literal('photo'),
    image: imagePath,
    alt: requiredText,
    caption: omittedText,
  }),
  z.object({
    _block: z.literal('faq'),
    heading: requiredText,
    items: z.array(z.object({ question: requiredText, answer: requiredText })).min(1),
  }),
  z.object({
    _block: z.literal('links'),
    heading: omittedText,
    links: z.array(z.object({ label: requiredText, url: linkPath })).min(1),
  }),
  z.object({ _block: z.literal('booking'), heading: requiredText, text: omittedText }),
]);

const content = z.object({
  slug,
  title: requiredText,
  menuTitle: omittedText,
  intro: omittedText,
  description: requiredText,
  sections: z.array(section).default([]),
});

const pageSchema = z.object({
  published: z.literal(true),
  showInFooter: z.boolean().nullish(),
  order,
  translation: allLanguages(content),
});

const files = import.meta.glob('./cms/pages/*.json', { eager: true, import: 'default' });
export const customPages = readPublishedEntries(files, pageSchema);
checkUniqueSlugs(customPages, 'Additional pages', (page, locale) => page.translation[locale].slug);

export type PublishedPage = (typeof customPages)[number];
export const customHomepage = customPages.find(
  ({ id }) => homepageSelection === 'src/content/cms/pages/' + id + '.json',
);
export const customPagePath = (locale: Locale, page: PublishedPage) =>
  page.id === customHomepage?.id
    ? localePath(locale)
    : localePath(locale) + 'pages/' + page.translation[locale].slug + '/';
