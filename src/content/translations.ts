import { practice, fillPracticeDetails } from '../config/practice';
import { legalContent } from './legal';
import { localizedCopy, locales, type Locale } from './locales';
import general from './cms/copy/general.json';
import home from './cms/copy/home.json';
import doctor from './cms/copy/doctor.json';
import eyeCare from './cms/copy/care.json';
import practiceCopy from './cms/copy/practice.json';
import contact from './cms/copy/contact.json';
import visibility from './cms/visibility.json';

export { locales, type Locale } from './locales';

export const pageKeys = [
  'home',
  'doctor',
  'expertise',
  'practice',
  'contact',
  'legal',
  'privacy',
] as const;
export type PageKey = (typeof pageKeys)[number];

const routes: Record<Locale, Record<PageKey, string>> = {
  fr: {
    home: '/',
    doctor: '/medecin/',
    expertise: '/expertises/',
    practice: '/cabinet/',
    contact: '/contact/',
    legal: '/mentions-legales/',
    privacy: '/confidentialite/',
  },
  en: {
    home: '/en/',
    doctor: '/en/doctor/',
    expertise: '/en/expertise/',
    practice: '/en/practice/',
    contact: '/en/contact/',
    legal: '/en/legal-notice/',
    privacy: '/en/privacy/',
  },
  lb: {
    home: '/lb/',
    doctor: '/lb/dokter/',
    expertise: '/lb/leeschtungen/',
    practice: '/lb/praxis/',
    contact: '/lb/kontakt/',
    legal: '/lb/rechtlech-hiweiser/',
    privacy: '/lb/dateschutz/',
  },
};

export const localePath = (locale: Locale, page: PageKey = 'home') => routes[locale][page];
const { homepage, ...mainPageVisibility } = visibility;
export const homepageSelection = homepage;
export const pageEnabled = (page: PageKey) => page === 'home' || mainPageVisibility[page] !== false;
export const pageKeysPublished = pageKeys.filter(pageEnabled);

function buildTranslation(locale: Locale) {
  const { homeMeta, ...homeCopy } = localizedCopy(home, locale);
  const { doctorMeta, ...doctorCopy } = localizedCopy(doctor, locale);
  const { expertiseMeta, ...careCopy } = localizedCopy(eyeCare, locale);
  const { practiceMeta, ...visitCopy } = localizedCopy(practiceCopy, locale);
  const { contactMeta, ...contactCopy } = localizedCopy(contact, locale);
  const { nav, ...generalCopy } = localizedCopy(general, locale);
  const { legal, privacy } = legalContent[locale].pages;

  return {
    ...practice,
    doctipro: practice.doctipro[locale === 'en' ? 'en' : 'fr'],
    localeNames: { fr: 'Français', en: 'English', lb: 'Lëtzebuergesch' },
    languageShort: { fr: 'FR', en: 'EN', lb: 'LU' },
    numbers: ['01', '02', '03', '04', '05', '06'],
    slash: '/',
    copyright: '©',
    year: '2026',
    ...generalCopy,
    ...homeCopy,
    ...doctorCopy,
    ...careCopy,
    ...visitCopy,
    ...contactCopy,
    hero: { ...homeCopy.hero, eyebrow: fillPracticeDetails(homeCopy.hero.eyebrow) },
    faq: {
      ...contactCopy.faq,
      items: contactCopy.faq.items.map((item) => ({
        ...item,
        answer: fillPracticeDetails(item.answer),
      })),
    },
    nav: { ...nav, legal: legal.title, privacy: privacy.title },
    pageMeta: {
      home: homeMeta,
      doctor: doctorMeta,
      expertise: expertiseMeta,
      practice: practiceMeta,
      contact: contactMeta,
      legal: { title: legal.title + ' | ' + practice.name, description: legal.description },
      privacy: { title: privacy.title + ' | ' + practice.name, description: privacy.description },
    },
  };
}

export type Translation = ReturnType<typeof buildTranslation>;
export const translations = Object.fromEntries(
  locales.map((locale) => [locale, buildTranslation(locale)]),
) as Record<Locale, Translation>;
