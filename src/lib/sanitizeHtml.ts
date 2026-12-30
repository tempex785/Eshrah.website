// Allowlist sanitiser for course content coming from the database.
// Course/module HTML is admin-authored, but it was rendered raw via
// dangerouslySetInnerHTML — one compromised or careless record would run
// script in every student's browser. Parse it and keep only safe formatting
// plus legitimate video embeds; strip scripts, event handlers, inline
// styles and unsafe URL schemes.

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'UL', 'OL', 'LI',
  'BLOCKQUOTE', 'H2', 'H3', 'H4', 'H5', 'H6', 'SPAN', 'DIV',
  'A', 'IMG', 'VIDEO', 'SOURCE', 'IFRAME', 'TABLE', 'THEAD', 'TBODY',
  'TR', 'TD', 'TH', 'HR', 'PRE', 'CODE',
]);

const IFRAME_HOSTS = [
  'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
  'player.vimeo.com', 'iframe.mediadelivery.net',
];

function safeUrl(value: string | null, schemes: string[]): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim(), window.location.origin);
    return schemes.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function clean(node: Node): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;

    if (!ALLOWED_TAGS.has(el.tagName)) {
      // Drop the element but keep its text, except for active content
      // which is removed entirely.
      if (['SCRIPT', 'STYLE', 'OBJECT', 'EMBED', 'FORM', 'LINK', 'META'].includes(el.tagName)) {
        el.remove();
      } else {
        el.replaceWith(...Array.from(el.childNodes));
      }
      continue;
    }

    // Strip every attribute first, then re-add only the safe ones per tag.
    const attrs: Record<string, string> = {};
    for (const attr of Array.from(el.attributes)) attrs[attr.name.toLowerCase()] = attr.value;
    for (const attr of Array.from(el.attributes)) el.removeAttribute(attr.name);
    if (attrs.class) el.setAttribute('class', attrs.class);
    if (attrs.dir === 'rtl' || attrs.dir === 'ltr') el.setAttribute('dir', attrs.dir);

    if (el.tagName === 'A') {
      const href = safeUrl(attrs.href, ['http:', 'https:', 'mailto:']);
      if (href) {
        el.setAttribute('href', href);
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    } else if (el.tagName === 'IMG') {
      const src = safeUrl(attrs.src, ['http:', 'https:']);
      if (!src) { el.remove(); continue; }
      el.setAttribute('src', src);
      if (attrs.alt) el.setAttribute('alt', attrs.alt);
      el.setAttribute('loading', 'lazy');
      el.setAttribute('decoding', 'async');
    } else if (el.tagName === 'VIDEO') {
      const src = safeUrl(attrs.src, ['http:', 'https:']);
      if (src) el.setAttribute('src', src);
      el.setAttribute('controls', '');
      el.setAttribute('playsinline', '');
      el.setAttribute('preload', 'metadata');
    } else if (el.tagName === 'SOURCE') {
      const src = safeUrl(attrs.src, ['http:', 'https:']);
      if (!src) { el.remove(); continue; }
      el.setAttribute('src', src);
      if (attrs.type) el.setAttribute('type', attrs.type);
    } else if (el.tagName === 'IFRAME') {
      const src = safeUrl(attrs.src, ['https:']);
      let host = '';
      try { host = src ? new URL(src).hostname : ''; } catch { host = ''; }
      const isSupabase = host.endsWith('.supabase.co');
      if (!src || (!IFRAME_HOSTS.includes(host) && !isSupabase)) {
        el.remove();
        continue;
      }
      el.setAttribute('src', src);
      el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups');
      el.setAttribute('loading', 'lazy');
      el.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      el.setAttribute('allowfullscreen', '');
      el.setAttribute('allow', 'accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen');
    } else if (el.tagName === 'TD' || el.tagName === 'TH') {
      for (const name of ['colspan', 'rowspan']) {
        if (attrs[name] && /^\d+$/.test(attrs[name])) el.setAttribute(name, attrs[name]);
      }
    }

    clean(el);
  }
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  clean(doc.body);
  return doc.body.innerHTML;
}
