/** @param {unknown} path A public path stored by the Pages CMS image picker. */
export function isCmsImage(path) {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/uploads/') ||
    /[\\?#%:"<>|*\u0000-\u001f]/.test(path)
  )
    return false;
  const segments = path.slice('/uploads/'.length).split('/');
  if (
    segments.some(
      (segment) => !segment || segment === '.' || segment === '..' || /[. ]$/.test(segment),
    )
  )
    return false;
  return /\.(?:jpe?g|png|webp|avif)$/i.test(path);
}
