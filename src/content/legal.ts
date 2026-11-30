import { fillPracticeDetails } from '../config/practice';
import copy from './cms/copy/legal.json';
import { locales, localizedCopy, type Locale } from './locales';
import { isSiteLink } from './cms-schema';

export type LegalPage = 'legal' | 'privacy';

interface LegalSection {
  id?: string;
  title: string;
  paragraphs?: string[];
  links?: { label: string; href: string }[];
}

function prepareSections(sections: LegalSection[]) {
  const ids = new Set(sections.flatMap(({ id }) => (id ? [id] : [])));
  return sections.map((section, index) => {
    let id = section.id;
    if (!id) {
      let number = index + 1;
      do id = 'section-' + number++;
      while (ids.has(id));
      ids.add(id);
    }
    return {
      ...section,
      id,
      paragraphs: (section.paragraphs ?? []).map(fillPracticeDetails),
      links: section.links
        ?.map(({ label, href }) => ({ label, href: fillPracticeDetails(href) }))
        .filter(({ href }) => isSiteLink(href) || /^mailto:[^\s@]+@[^\s@]+$/.test(href)),
    };
  });
}

function prepareLegalCopy(locale: Locale) {
  const { labels, legal, privacy } = localizedCopy(copy, locale);
  return {
    ...labels,
    pages: {
      legal: { ...legal, sections: prepareSections(legal.sections) },
      privacy: { ...privacy, sections: prepareSections(privacy.sections) },
    },
  };
}

type LegalCopy = ReturnType<typeof prepareLegalCopy>;
export const legalContent = Object.fromEntries(
  locales.map((locale) => [locale, prepareLegalCopy(locale)]),
) as Record<Locale, LegalCopy>;
