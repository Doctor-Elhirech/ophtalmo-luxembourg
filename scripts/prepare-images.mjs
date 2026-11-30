import sharp from 'sharp';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isCmsImage } from '../src/config/cms-media.mjs';

const choices = JSON.parse(
  readFileSync(new URL('../src/content/cms/photos.json', import.meta.url), 'utf8'),
);
const slots = {
  'exterior-wide': 'Img-5.png',
  exterior: 'Img-4.png',
  consultation: 'Img-1.png',
  examination: 'Img-2.png',
  'examination-alternate': 'Img-3.png',
  'street-reference': 'Img-6.png',
};
const photoKeys = {
  'exterior-wide': 'exteriorWide',
  exterior: 'exterior',
  consultation: 'consultation',
  examination: 'examination',
  'examination-alternate': 'examinationAlternate',
  'street-reference': 'streetReference',
};
await mkdir('public/images', { recursive: true });
const report = [];
const slotMetadata = {};
const cmsReport = [];
const cmsMetadata = {};
const generatedFiles = new Set();
const imageWidths = [480, 640, 800, 960, 1600];

function selectedPhoto(key) {
  const path = choices[key];
  if (!path) return undefined;
  if (!isCmsImage(path)) {
    throw new Error('Website photos: select a supported upload for ' + key + '.');
  }
  return join('public', path.slice(1));
}

function cmsOutput(filename) {
  generatedFiles.add(filename);
  return 'public/images/' + filename;
}

async function prepareSlot(slot, file, base, destination) {
  const { width, height } = (await sharp(file).metadata()).autoOrient;
  const metadata = {
    base,
    width,
    height,
    avif: slot === 'street-reference' || slot === 'exterior',
  };
  for (const size of imageWidths) {
    const filename = `${base}-${size}.webp`;
    const output = base === slot ? 'public/images/' + filename : cmsOutput(filename);
    const info = await sharp(file)
      .rotate()
      .resize({ width: size, withoutEnlargement: true })
      .webp({ quality: 85, effort: 5 })
      .toFile(output);
    destination.push({
      slot,
      source: file.split(/[\\/]/).at(-1),
      output,
      width: info.width,
      height: info.height,
      bytes: info.size,
      originalWidth: metadata.width,
    });
  }
  if (metadata.avif) {
    const widths = imageWidths.filter(
      (size, index) =>
        index === 0 ||
        Math.min(size, metadata.width) > Math.min(imageWidths[index - 1], metadata.width),
    );
    for (const size of widths) {
      const filename = `${base}-${size}.avif`;
      const output = base === slot ? 'public/images/' + filename : cmsOutput(filename);
      const info = await sharp(file)
        .rotate()
        .resize({ width: size, withoutEnlargement: true })
        .avif({ quality: 55, effort: 6 })
        .toFile(output);
      destination.push({
        slot,
        source: file.split(/[\\/]/).at(-1),
        output,
        width: info.width,
        height: info.height,
        bytes: info.size,
        originalWidth: metadata.width,
      });
    }
  }
  return metadata;
}
for (const [slot, source] of Object.entries(slots)) {
  slotMetadata[slot] = await prepareSlot(slot, 'Photos/' + source, slot, report);
  const replacement = selectedPhoto(photoKeys[slot]);
  if (replacement)
    cmsMetadata[slot] = await prepareSlot(slot, replacement, 'cms-' + slot, cmsReport);
}
// Keep the newer entrance reference intact; CSS fits it to each layout's
// existing photo frame without modifying the source image.
const entranceMetadata = await sharp('Photos/Img-7.png').metadata();
slotMetadata['entrance-detail'] = {
  base: 'entrance-detail',
  width: entranceMetadata.width,
  height: entranceMetadata.height,
};
const entranceOutput = 'public/images/entrance-detail.webp';
const entranceInfo = await sharp('Photos/Img-7.png')
  .rotate()
  .webp({ quality: 88, effort: 5 })
  .toFile(entranceOutput);
report.push({
  slot: 'entrance-detail',
  source: 'Img-7.png',
  output: entranceOutput,
  width: entranceInfo.width,
  height: entranceInfo.height,
  bytes: entranceInfo.size,
  originalWidth: entranceMetadata.width,
});
const replacementEntrance = selectedPhoto('entranceDetail');
if (replacementEntrance) {
  const info = await sharp(replacementEntrance)
    .rotate()
    .webp({ quality: 88, effort: 5 })
    .toFile(cmsOutput('cms-entrance-detail.webp'));
  cmsMetadata['entrance-detail'] = {
    base: 'cms-entrance-detail',
    width: info.width,
    height: info.height,
  };
}
const sharing = selectedPhoto('sharing');
if (sharing) {
  await sharp(sharing)
    .rotate()
    .resize(1200, 630, { fit: 'cover' })
    .jpeg({ quality: 88 })
    .toFile(cmsOutput('cms-sharing.jpg'));
}
await writeFile('public/images/manifest.json', JSON.stringify(report, null, 2) + '\n');
await writeFile('src/config/image-metadata.json', JSON.stringify(slotMetadata, null, 2) + '\n');
await writeFile('src/config/cms-image-metadata.json', JSON.stringify(cmsMetadata, null, 2) + '\n');
if (cmsReport.length)
  await writeFile(cmsOutput('cms-manifest.json'), JSON.stringify(cmsReport, null, 2) + '\n');
const generatedVariant = new RegExp(
  '^cms-(?:' + Object.keys(slots).join('|') + ')-[0-9]+\\.(?:webp|avif)$',
);
const staleFiles = (await readdir('public/images')).filter(
  (filename) =>
    (generatedVariant.test(filename) ||
      ['cms-entrance-detail.webp', 'cms-sharing.jpg', 'cms-manifest.json'].includes(filename)) &&
    !generatedFiles.has(filename),
);
await Promise.all(staleFiles.map((filename) => unlink(join('public/images', filename))));
console.log(`Prepared ${report.length + cmsReport.length} responsive image variants.`);
