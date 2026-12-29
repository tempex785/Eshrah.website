import type React from 'react';

// Remote images (course covers, semester covers, exam images) are stored at
// whatever size they were uploaded at — often several MB each — while cards
// display them at a few hundred pixels. Route them through an image CDN that
// resizes + converts to WebP on the fly, and fall back to the original URL
// if the CDN ever fails (see onImageError below).

const IMAGE_CDN = 'https://images.weserv.nl/';

export function optimizedImage(url: string | null | undefined, width = 640, quality = 75): string | undefined {
  if (!url) return undefined;
  // Local/bundled assets, data URIs and already-optimized CDN URLs pass through.
  if (!/^https?:\/\//i.test(url) || url.startsWith(IMAGE_CDN)) return url;
  const bare = url.replace(/^https?:\/\//i, '');
  return `${IMAGE_CDN}?url=${encodeURIComponent(bare)}&w=${width}&q=${quality}&output=webp`;
}

/** onError handler: if the optimized copy fails, load the original once. */
export function imageFallback(original: string | null | undefined) {
  return (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (original && img.src !== original) img.src = original;
  };
}
