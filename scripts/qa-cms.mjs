import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  access,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { parse } from 'yaml';

const root = fileURLToPath(new URL('../', import.meta.url));
const tempRoot = await realpath(tmpdir());
const prefix = 'ophtalmo-cms-';
const fixture = await mkdtemp(join(tempRoot, prefix));
const env = {
  ...process.env,
  ASTRO_TELEMETRY_DISABLED: '1',
  PUBLIC_SITE_ORIGIN: 'https://www.example.com',
  PUBLIC_SITE_INDEXABLE: 'true',
  PUBLIC_GA_MEASUREMENT_ID: 'G-CMSTEST',
  PUBLIC_GA_PRIVACY_NOTICE_READY: 'true',
  VERCEL_ENV: 'production',
  VERCEL_TARGET_ENV: 'production',
  CONTEXT: 'production',
};
const cms = 'src/content/cms/';
const json = async (path) => JSON.parse(await readFile(join(fixture, path), 'utf8'));
const save = (path, data) => writeFile(join(fixture, path), JSON.stringify(data, null, 2) + '\n');
const built = (path) => readFile(join(fixture, 'dist', path), 'utf8');
const locales = ['fr', 'en', 'lb'];
const localize = (fn) => Object.fromEntries(locales.map((locale) => [locale, fn(locale)]));
const home = (locale) => (locale === 'fr' ? '' : locale + '/');
const pageRoute = (locale) => home(locale) + 'pages/cms-example-' + locale + '/';
const pathToPage = cms + 'pages/cms-example.json';
const duplicatePage = cms + 'pages/cms-duplicate.json';
const originalGuide = cms + 'guides/cataract.json';
const addedGuide = cms + 'guides/cms-guide.json';

function runNode(args) {
  return execFileSync(process.execPath, args, {
    cwd: fixture,
    env,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 180_000,
  });
}

function build() {
  return runNode([resolve(root, 'node_modules/astro/bin/astro.mjs'), 'build']);
}

function expectPublishError(...messages) {
  assert.throws(build, (error) => {
    const output = String(error.stderr) + String(error.stdout);
    for (const message of messages) assert.match(output, message);
    return true;
  });
}

async function missing(path) {
  await assert.rejects(access(join(fixture, 'dist', path)), { code: 'ENOENT' });
}

try {
  const config = parse(await readFile(join(root, '.pages.yml'), 'utf8'));
  assert.deepEqual(
    config.i18n.locales.map(({ code }) => code),
    locales,
  );
  const editors = config.content.flatMap((entry) => entry.items ?? [entry]);
  for (const { path } of editors) await access(join(root, path));
  const homeFields = editors.find(({ name }) => name === 'home').fields;
  const fieldsOf = (group) => homeFields.find(({ name }) => name === group).fields;
  assert.ok(!fieldsOf('hero').some(({ name }) => name === 'bookingNote'));
  assert.ok(!fieldsOf('reviews').some(({ name }) => /^(pause|resume)/.test(name)));
  const captions = fieldsOf('practiceSection').find(({ name }) => name === 'captions');
  assert.equal(captions.list.max, 2);
  const contactFields = editors.find(({ name }) => name === 'contact').fields;
  const bookingFields = contactFields.find(({ name }) => name === 'contactPage').fields;
  assert.ok(!bookingFields.some(({ name }) => /^(doctena|doctipro)Label$/.test(name)));
  for (const name of ['extra-pages', 'guides']) {
    const editor = editors.find((entry) => entry.name === name);
    assert.equal(editor.operations.create, true);
    assert.equal(editor.operations.delete, true);
    assert.equal(editor.i18n.scheme, 'fields');
    const entry = editor.fields.find(({ name }) => name === 'translation');
    assert.ok(entry.fields.every((field) => !field.required));
  }

  await Promise.all(
    ['astro.config.mjs', 'tsconfig.json', 'package.json', 'src', 'public', 'Photos'].map((path) =>
      cp(join(root, path), join(fixture, path), { recursive: true }),
    ),
  );
  await mkdir(join(fixture, 'scripts'));
  await cp(join(root, 'scripts/prepare-images.mjs'), join(fixture, 'scripts/prepare-images.mjs'));
  await symlink(
    join(root, 'node_modules'),
    join(fixture, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  const page = {
    label: 'CMS example',
    published: false,
    showInFooter: true,
    order: 1,
    translation: localize((locale) => ({
      slug: 'cms-example-' + locale,
      title: 'CMS page ' + locale.toUpperCase(),
      menuTitle: 'CMS link ' + locale.toUpperCase(),
      description: 'A description for the CMS page in ' + locale,
      sections: [
        {
          _block: 'text',
          heading: 'Patient information',
          body: '**Formatted text**\n\n<script>window.bad = true</script>',
        },
        { _block: 'photo', image: '/uploads/cms-example.jpg', alt: 'Replacement photo ' + locale },
        {
          _block: 'faq',
          heading: 'Questions',
          items: [{ question: 'A question?', answer: 'The answer.' }],
        },
        { _block: 'links', links: [{ label: 'Homepage', url: '/' + home(locale) }] },
        { _block: 'booking', heading: 'Book a visit' },
      ],
    })),
  };
  await save(pathToPage, { label: page.label, published: false });
  await save(addedGuide, { label: 'CMS guide draft', published: false });
  build();
  await missing(pageRoute('fr') + 'index.html');
  assert.doesNotMatch(await built('sitemap.xml'), /cms-example/);
  assert.match(await built('index.html'), /data-analytics-consent/);

  const copy = await json(cms + 'copy/home.json');
  for (const locale of locales) {
    copy.hero[locale].line1 = 'Homepage edit ' + locale;
    assert.equal(copy.practiceSection[locale].captions.length, captions.list.max);
  }
  await save(cms + 'copy/home.json', copy);

  const reviews = await json(cms + 'reviews.json');
  reviews.entries.push({
    reviewer: 'CMS review fixture',
    url: 'https://example.com/review',
    rating: 4,
    quote: { fr: 'Extrait français de test', en: ' ' },
  });
  reviews.entries.push({
    reviewer: 'Unrated CMS review',
    url: 'https://example.com/unrated-review',
    quote: { en: 'An excerpt without a saved rating.' },
  });
  await save(cms + 'reviews.json', reviews);

  const details = await json(cms + 'practice.json');
  details.phone = '+352 123 456 789';
  details.whatsappNumber = '';
  details.email = 'cms-qa@example.com';
  details.bookingUrl = 'https://example.com/booking';
  details.openingHours.push({ day: 'monday', periods: ['10:00 – 11:00'] });
  await save(cms + 'practice.json', details);
  const visibility = await json(cms + 'visibility.json');
  const photos = await json(cms + 'photos.json');
  Object.assign(photos, {
    streetReference: '/uploads/cms-example.jpg',
    entranceDetail: '/uploads/cms-example.jpg',
    sharing: '/uploads/cms-example.jpg',
  });
  await save(cms + 'photos.json', photos);
  await sharp({ create: { width: 900, height: 550, channels: 3, background: '#174634' } })
    .jpeg()
    .toFile(join(fixture, 'public/uploads/cms-example.jpg'));
  runNode(['scripts/prepare-images.mjs']);

  page.published = true;
  await save(pathToPage, {
    ...page,
    translation: { ...page.translation, lb: { ...page.translation.lb, title: '' } },
  });
  expectPublishError(/cms-example\.json/, /translation\.lb\.title/, /Enter a value/);
  await save(pathToPage, page);
  const guide = await json(originalGuide);
  await save(duplicatePage, { ...page, label: 'Duplicate CMS page' });
  expectPublishError(/Additional pages/, /en: "cms-example-en"/, /cms-example\.json/, /cms-duplicate\.json/);
  await unlink(join(fixture, duplicatePage));
  await save(addedGuide, {
    ...guide,
    translation: { ...guide.translation, fr: { ...guide.translation.fr, sections: [] } },
  });
  expectPublishError(/cms-guide\.json/, /translation\.fr\.sections/, /Add at least one guide section/);
  await save(addedGuide, { ...guide, label: 'Duplicate CMS guide' });
  expectPublishError(/Care guides/, /en: "cataract"/, /cataract\.json/, /cms-guide\.json/);
  for (const locale of locales) guide.translation[locale].slug = 'cms-guide-' + locale;
  await save(addedGuide, { ...guide, label: 'CMS guide', order: 10 });
  await unlink(join(fixture, originalGuide));
  build();

  const sitemap = await built('sitemap.xml');
  const guideRoots = { fr: 'expertises/', en: 'en/expertise/', lb: 'lb/leeschtungen/' };
  const removedSlugs = { fr: 'cataracte', en: 'cataract', lb: 'groe-star' };
  const privacy = { fr: 'confidentialite/', en: 'en/privacy/', lb: 'lb/dateschutz/' };
  const contact = { fr: 'contact/', en: 'en/contact/', lb: 'lb/kontakt/' };
  for (const locale of locales) {
    const homepage = await built(home(locale) + 'index.html');
    assert.match(homepage, new RegExp('Homepage edit ' + locale));
    if (locale === 'fr') {
      const cards = [...homepage.matchAll(/<figure class="review-card"[^>]*>[\s\S]*?<\/figure>/g)];
      const rated = cards.find(([card]) => card.includes('CMS review fixture'))?.[0];
      assert.ok(rated);
      assert.match(rated, /Extrait français de test/);
      assert.match(rated, /aria-label="4 étoiles sur 5"/);
      assert.equal([...rated.matchAll(/class="star-svg"/g)].length, 4);
      assert.equal([...rated.matchAll(/class="star-mini"/g)].length, 4);
    } else {
      assert.doesNotMatch(homepage, /CMS review fixture|Extrait français de test/);
    }
    if (locale === 'en') {
      const cards = [...homepage.matchAll(/<figure class="review-card"[^>]*>[\s\S]*?<\/figure>/g)];
      const unrated = cards.find(([card]) => card.includes('Unrated CMS review'))?.[0];
      assert.ok(unrated);
      assert.doesNotMatch(unrated, /star-svg|star-mini|Verified Google review/);
    }
    assert.match(homepage, /cms-street-reference-800\.webp/);
    assert.match(
      homepage,
      /og:image" content="https:\/\/www\.example\.com\/images\/cms-sharing\.jpg"/,
    );
    assert.match(homepage, /tel:\+352123456789/);
    assert.match(homepage, /data-booking-doctena="https:\/\/example\.com\/booking"/);
    const contactPage = await built(contact[locale] + 'index.html');
    assert.match(contactPage, /data-phone="352123456789"/);
    assert.match(contactPage, /10:00 – 11:00/);
    assert.match(await built(privacy[locale] + 'index.html'), /mailto:cms-qa@example\.com/);
    assert.ok(homepage.includes('href="/' + pageRoute(locale) + '"'));

    const newPage = await built(pageRoute(locale) + 'index.html');
    assert.match(newPage, new RegExp('CMS page ' + locale.toUpperCase()));
    assert.match(newPage, /<strong>Formatted text<\/strong>/);
    assert.doesNotMatch(newPage, /<script>window\.bad/);
    assert.match(newPage, /A question\?/);
    assert.match(newPage, /\/uploads\/cms-example\.jpg/);
    for (const language of locales) {
      assert.ok(
        newPage.includes(
          'hreflang="' + language + '" href="https://www.example.com/' + pageRoute(language) + '"',
        ),
      );
    }
    assert.ok(sitemap.includes('/' + pageRoute(locale)));
    assert.match(await built(guideRoots[locale] + 'index.html'), new RegExp('cms-guide-' + locale));
    await access(join(fixture, 'dist', guideRoots[locale], 'cms-guide-' + locale, 'index.html'));
    await missing(guideRoots[locale] + removedSlugs[locale] + '/index.html');
  }
  const sharing = await sharp(join(fixture, 'dist/images/cms-sharing.jpg')).metadata();
  assert.deepEqual([sharing.width, sharing.height], [1200, 630]);
  for (const filename of ['cms-entrance-detail.webp', 'cms-street-reference-800.avif']) {
    await access(join(fixture, 'dist/images', filename));
  }

  // Selecting a replacement homepage must keep the original URL and omit duplicate page URLs.
  Object.assign(visibility, {
    homepage: pathToPage,
    expertise: false,
    contact: false,
    privacy: false,
    legal: false,
  });
  await save(cms + 'visibility.json', visibility);
  build();
  for (const locale of locales) {
    const homepage = await built(home(locale) + 'index.html');
    assert.match(homepage, new RegExp('CMS page ' + locale.toUpperCase()));
    assert.doesNotMatch(homepage, /data-analytics-consent/);
    await missing(pageRoute(locale) + 'index.html');
    await missing(guideRoots[locale] + 'index.html');
    await missing(privacy[locale] + 'index.html');
    await missing(contact[locale] + 'index.html');
    const guidePage = await built(guideRoots[locale] + 'cms-guide-' + locale + '/index.html');
    for (const folder of [guideRoots[locale], contact[locale], privacy[locale]]) {
      assert.ok(
        !guidePage.includes('href="/' + folder + '"'),
        'Guide links to hidden page ' + folder,
      );
    }
  }

  await unlink(join(fixture, pathToPage));
  await unlink(join(fixture, addedGuide));
  build();
  const finalSitemap = await built('sitemap.xml');
  assert.doesNotMatch(finalSitemap, /cms-guide|cms-example/);
  for (const locale of locales) {
    assert.match(await built(home(locale) + 'index.html'), new RegExp('Homepage edit ' + locale));
    await missing(guideRoots[locale] + 'cms-guide-' + locale + '/index.html');
  }
  console.log(
    'Pages CMS QA passed for drafts, edits, media, publishing, navigation, SEO and deletion across all three languages.',
  );
} finally {
  const path = await realpath(fixture);
  assert.equal(dirname(path), tempRoot);
  assert.ok(basename(path).startsWith(prefix));
  await unlink(join(path, 'node_modules')).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  await rm(path, { recursive: true, force: true });
}
