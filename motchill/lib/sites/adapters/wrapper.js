// A page that only embeds another Motchill film page. Film data comes from that iframe.
import { defineSite } from '../core/adapter.js';
import { isMotchill } from '../core/hosts.js';
import { url } from '../core/url.js';

export const wrapper = defineSite({
  id: 'iframe-wrapper',
  wrapper: true,
  // Không coi iframe quảng cáo/YouTube/trình phát m3u8 là bản web gốc.
  detect: ({ doc, pageUrl }) =>
    [...doc.querySelectorAll('iframe[src]')].some((el) => {
      const target = url(el.getAttribute('src'), pageUrl);
      return target && isMotchill(target.hostname) && /\/(?:xem-phim|phim|play)\//.test(target.pathname);
    }),
});

/** Pages without evidence of any known source: nothing is guessed. */
export const unknown = defineSite({ id: 'unknown', supported: false, detect: () => true });
