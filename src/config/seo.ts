import { practice, photoSlots, siteSettings } from './practice';
import { localePath, locales, pageEnabled, pageKeysPublished, translations, type Locale, type PageKey } from '../content/translations';
import { publishedGuides, careGuidePath, type PublishedGuide } from '../content/care-guides';
import { customHomepage, customPages, customPagePath, type PublishedPage } from '../content/custom-pages';
import photoChoices from '../content/cms/photos.json';

export type SeoRoute = {
  locale: Locale;
  path: string;
} & (
  | { page: PageKey; guide?: never; custom?: never }
  | { page: 'expertise'; guide: PublishedGuide; custom?: never }
  | { page: 'home' | 'custom'; guide?: never; custom: PublishedPage }
);

export const seoRoutes: SeoRoute[] = locales.flatMap((locale) => [
  ...pageKeysPublished.map((page) => {
    const path = localePath(locale, page);
    return page === 'home' && customHomepage ? { locale, page, path, custom: customHomepage } : { locale, page, path };
  }),
  ...publishedGuides.map((guide) => ({ locale, page: 'expertise' as const, guide, path: careGuidePath(locale, guide) })),
  ...customPages.filter(({ id }) => id !== customHomepage?.id)
    .map((custom) => ({ locale, page: 'custom' as const, custom, path: customPagePath(locale, custom) })),
]);

export function pageAlternates(route: SeoRoute): Record<Locale, string> {
  const path = (locale: Locale) => {
    if (route.custom) return customPagePath(locale, route.custom);
    if (route.guide) return careGuidePath(locale, route.guide);
    return localePath(locale, route.page);
  };
  return { fr: path('fr'), en: path('en'), lb: path('lb') };
}

export function pageMetadata(route: SeoRoute) {
  if (route.custom) return route.custom.translation[route.locale];
  if (route.guide) return route.guide.translation[route.locale];
  return translations[route.locale].pageMeta[route.page];
}

export const absoluteUrl = (path: string) => new URL(path, siteSettings.origin).href;
const sharingPhoto = photoSlots.examination;
const practiceImage = {
  url: absoluteUrl(`/images/${sharingPhoto.base}-1600.webp`),
  width: Math.min(1600, sharingPhoto.width),
  height: Math.round(sharingPhoto.height * Math.min(1600, sharingPhoto.width) / sharingPhoto.width),
};

export const sharingImage = {
  url: absoluteUrl(photoChoices.sharing ? '/images/cms-sharing.jpg' : '/images/og-image.jpg'),
  width: 1200,
  height: 630,
  type: 'image/jpeg',
};

/** Only supported identity facts belong here; hours, counts and clinical promises are omitted. */
export function structuredData(route: SeoRoute) {
  const { locale, page, guide } = route;
  const t = translations[locale];
  const guideContent = guide?.translation[locale];
  const metadata = pageMetadata(route);
  // Use the same sources readers can open on the guide, without claiming clinical review.
  const citations = guideContent
    ? [...new Set([...guideContent.sections, ...guideContent.questions]
      .flatMap(({ source }) => source ? [source.url] : []))]
    : [];
  const url = absoluteUrl(route.path);
  const practiceId = absoluteUrl('/#practice');
  const doctorId = absoluteUrl('/#doctor');
  const websiteId = absoluteUrl('/#website');
  const imageId = absoluteUrl('/#practice-image');
  const pageId = `${url}#webpage`;
  const breadcrumbId = `${url}#breadcrumb`;
  const breadcrumbs = [{ '@type': 'ListItem', position: 1, name: t.nav.home, item: absoluteUrl(localePath(locale)) }];
  if (page === 'custom') {
    breadcrumbs.push({ '@type': 'ListItem', position: 2, name: metadata.title, item: url });
  } else if (page !== 'home' && pageEnabled(page)) {
    breadcrumbs.push({ '@type': 'ListItem', position: 2, name: t.nav[page], item: absoluteUrl(localePath(locale, page)) });
  }
  if (guideContent) {
    breadcrumbs.push({ '@type': 'ListItem', position: breadcrumbs.length + 1, name: guideContent.name, item: url });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Physician',
        '@id': practiceId,
        name: practice.fullName,
        alternateName: [practice.name, practice.listingName],
        url: absoluteUrl('/'),
        telephone: practice.phone,
        email: practice.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: practice.address.street,
          addressLocality: practice.address.postalCity.replace(/^[A-Z-]*\d+\s*/, ''),
          postalCode: practice.address.postalCity.match(/\d+/)?.[0],
          addressCountry: 'LU',
        },
        medicalSpecialty: 'https://schema.org/Ophthalmologic',
        image: { '@id': imageId },
        hasMap: practice.directionsUrl,
        sameAs: [practice.profileUrl, practice.doctipro.fr.profileUrl],
      },
      {
        '@type': 'Person',
        '@id': doctorId,
        name: practice.doctor,
        jobTitle: t.doctorSection.role,
        ...(pageEnabled('doctor') ? { url: absoluteUrl(localePath(locale, 'doctor')) } : {}),
        worksFor: { '@id': practiceId },
        sameAs: [practice.profileUrl, practice.doctipro.fr.profileUrl],
      },
      {
        '@type': 'ImageObject',
        '@id': imageId,
        contentUrl: practiceImage.url,
        width: practiceImage.width,
        height: practiceImage.height,
        caption: t.photos.examination,
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: absoluteUrl('/'),
        name: practice.fullName,
        alternateName: practice.name,
        inLanguage: [...locales],
        publisher: { '@id': practiceId },
      },
      {
        '@type': guide ? 'MedicalWebPage' : page === 'contact' ? 'ContactPage' : page === 'doctor' ? 'AboutPage' : 'WebPage',
        '@id': pageId,
        url,
        name: metadata.title,
        description: metadata.description,
        inLanguage: locale,
        isPartOf: { '@id': websiteId },
        publisher: { '@id': practiceId },
        ...(page === 'doctor' ? { mainEntity: { '@id': doctorId } } : {}),
        ...(guideContent ? {
          about: { '@type': 'Thing', name: guideContent.name },
          citation: citations,
        } : {}),
        ...(page !== 'home' ? { breadcrumb: { '@id': breadcrumbId } } : {}),
      },
      ...(page !== 'home' ? [{ '@type': 'BreadcrumbList', '@id': breadcrumbId, itemListElement: breadcrumbs }] : []),
    ],
  };
}

export function xmlEscape(value: string) {
  const entities: Record<string, string> = {
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  };
  return value.replace(/[<>&"']/g, (character) => entities[character] ?? character);
}
