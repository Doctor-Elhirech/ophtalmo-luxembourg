import { z } from 'astro/zod';
import originalImageMetadata from './image-metadata.json';
import { resolveSiteSettings } from './site.mjs';
import details from '../content/cms/practice.json';

const httpsLink = z.url({ protocol: /^https$/ });
const bookingProvider = z.object({ profileUrl: httpsLink, bookingUrl: httpsLink });
const { phone, whatsappNumber, name, brandName, ...content } = z
  .object({
    name: z.string().trim().min(1),
    brandName: z.string().trim().min(1),
    doctor: z.string().trim().min(1),
    listingName: z.string().trim().min(1),
    address: z.object({
      street: z.string().min(1),
      postalCity: z.string().min(1),
      country: z.string().min(1),
    }),
    phone: z.string().regex(/^\+[0-9 ()-]+$/),
    whatsappNumber: z
      .string()
      .regex(/^(?:[1-9][0-9]{6,14})?$/)
      .nullish(),
    email: z.email(),
    bookingUrl: httpsLink,
    directionsUrl: httpsLink,
    profileUrl: httpsLink,
    registrationUrl: httpsLink,
    reviewListingUrl: httpsLink,
    mapEmbedUrl: httpsLink.refine((link) => {
      const url = new URL(link);
      return url.hostname === 'www.google.com' && url.pathname === '/maps/embed';
    }, 'Use a Google Maps embed link.'),
    openingHours: z
      .array(
        z.object({
          day: z.enum([
            'monday',
            'tuesday',
            'wednesday',
            'thursday',
            'friday',
            'saturday',
            'sunday',
          ]),
          periods: z.array(z.string().trim().min(1)).min(1),
        }),
      )
      .default([]),
    doctipro: z.object({ fr: bookingProvider, en: bookingProvider }),
  })
  .parse(details);

const phoneDigits = phone.replace(/\D/g, '');
if (!/^[1-9][0-9]{6,14}$/.test(phoneDigits))
  throw new Error('Practice details: enter an international phone number.');

const hoursByDay = Map.groupBy(content.openingHours, ({ day }) => day);
const openingHours = Array.from(hoursByDay, ([day, rows]) => ({
  day,
  periods: Array.from(new Set(rows.flatMap(({ periods }) => periods))),
}));

export const practice = {
  ...content,
  openingHours,
  name,
  brandName,
  fullName: [name, brandName].join(' '),
  phone,
  phoneHref: 'tel:+' + phoneDigits,
  whatsappNumber: whatsappNumber || phoneDigits,
};

const practiceDetails: Record<string, string> = {
  practiceName: practice.name,
  brandName: practice.brandName,
  doctorName: practice.doctor,
  email: practice.email,
  street: practice.address.street,
  postalCity: practice.address.postalCity,
};

export function fillPracticeDetails(text: string) {
  return text.replace(/\{\{(\w+)\}\}/g, (token, name: string) =>
    Object.hasOwn(practiceDetails, name) ? practiceDetails[name] : token,
  );
}

const generatedImageMetadata = import.meta.glob<Partial<typeof originalImageMetadata>>(
  './cms-image-metadata.json',
  {
    eager: true,
    import: 'default',
  },
);
const imageMetadata = {
  ...originalImageMetadata,
  ...generatedImageMetadata['./cms-image-metadata.json'],
};
export const entrancePhoto = imageMetadata['entrance-detail'];

export const photoSlots = {
  exteriorWide: imageMetadata['exterior-wide'],
  exterior: imageMetadata.exterior,
  consultation: imageMetadata.consultation,
  examination: imageMetadata.examination,
  examinationAlternate: imageMetadata['examination-alternate'],
  streetReference: imageMetadata['street-reference'],
};
export type PhotoSlot = keyof typeof photoSlots;

export const siteSettings = resolveSiteSettings({
  PUBLIC_SITE_ORIGIN: import.meta.env.PUBLIC_SITE_ORIGIN,
  PUBLIC_SITE_INDEXABLE: import.meta.env.PUBLIC_SITE_INDEXABLE,
  DEV: import.meta.env.DEV,
  VERCEL: import.meta.env.VERCEL,
  VERCEL_ENV: import.meta.env.VERCEL_ENV,
  VERCEL_TARGET_ENV: import.meta.env.VERCEL_TARGET_ENV,
  NETLIFY: import.meta.env.NETLIFY,
  CONTEXT: import.meta.env.CONTEXT,
});
