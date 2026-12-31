// Permission boundaries: which origins may exchange player data with us.
// Never used to decide which site adapter applies.
import { url } from './url.js';

const shards = (prefix, suffix, count = 30) => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}.${suffix}`);

// Adding a player host = one row here. The build derives every userscript's
// `@match` line from `match`; `path` limits which documents are players.
export const EMBED_PROVIDERS = [
  // HDCPlayer mounts these routes after the site signs the selected server URL.
  {
    hosts: ['tiktok.phimhdc.com'],
    path: /^\/embed\/[a-z0-9_-]{8,64}\/?$/i,
    match: ['https://tiktok.phimhdc.com/embed/*'],
    playerRoutesOnly: true,
    signedPlayer: true,
  },
  {
    hosts: ['play.streamxemphimhd.site'],
    path: /^\/video\/[a-f0-9]{32}\/?$/i,
    match: ['https://play.streamxemphimhd.site/video/*'],
    playerRoutesOnly: true,
    signedPlayer: true,
  },
  { hosts: ['fcloud.live'], path: /^\/cinema\//, match: ['https://fcloud.live/cinema/*'] },
  { hosts: ['player.phimapi.com'], path: /^\/player\/?$/, match: ['https://player.phimapi.com/player/*'] },
  { hosts: ['maztoycdn.xyz'], path: /^\/watch\//, match: ['https://maztoycdn.xyz/watch/*'] },
  { hosts: ['player.cbplay.cc'], path: /^\/embed\//, match: ['https://player.cbplay.cc/embed/*'] },
  { hosts: ['player.cloudbeta.win'], path: /^\/embed\//, match: ['https://player.cloudbeta.win/embed/*'] },
  { hosts: ['cdn.loadvid.com'], path: /^\/videos\/play\//, match: ['https://cdn.loadvid.com/videos/play/*'] },
  { hosts: ['embed13.streamc.xyz'], path: /^\/.+/, match: ['https://embed13.streamc.xyz/*'] },
  // Stream Panel R25 (JW). Shard numbers rotate per film.
  {
    hosts: ['embed.streamc.xyz', ...shards('embed', 'streamc.xyz')],
    path: /^\/embed\.php$/,
    match: ['https://*.streamc.xyz/embed.php*'],
  },
  // VSMOV (JW + origin.js). motchillbi.biz used 23 different shards on 2026-12-22.
  {
    hosts: [...shards('v', 'streamvsmov.com'), ...shards('s', 'streamvsmov.com')],
    path: /^\/video\//,
    match: ['https://*.streamvsmov.com/video/*'],
  },
  // Relay of motchillhd.io; holds the chosen server in #embed-frame.
  { hosts: ['api.phimhay.lat'], path: /^\/player\/?$/, match: ['https://api.phimhay.lat/player*'] },
  { hosts: ['playembed.vip'], path: /^\/player\//, match: ['https://playembed.vip/player/*'] },
  // JW player of motchillhh.net.
  { hosts: ['vn2data.com'], path: /^\/play\//, match: ['https://vn2data.com/play/*'] },
  // Only a real player route counts: this origin also serves unrelated pages.
  {
    hosts: ['api.clubc.live'],
    path: /^\/embed\/[1-9]\d*\/?$/,
    match: ['https://api.clubc.live/embed/*'],
    playerRoutesOnly: true,
  },
  // JW player of motchillv.us (MyUI).
  {
    hosts: ['motphimapi.top'],
    path: /^\/embed\/e\/[a-z0-9_-]{8,128}\/?$/i,
    match: ['https://motphimapi.top/embed/*'],
    playerRoutesOnly: true,
  },
  // JW player of motchillqq.com (500phim / Next.js).
  {
    hosts: ['embeddi.site'],
    path: /^\/e\/[a-f0-9]{16,64}\/?$/i,
    match: ['https://embeddi.site/e/*'],
    playerRoutesOnly: true,
  },
];

const providerFor = (hostname) => EMBED_PROVIDERS.find((provider) => provider.hosts.includes(hostname));

export const embedHosts = new Set(EMBED_PROVIDERS.flatMap((provider) => provider.hosts));
export const isMotchill = (host) => /(^|\.)[^.]*motchill[^.]*\./i.test(host);

export function isSignedPlayer(target) {
  const provider = providerFor(target.hostname);
  return (
    !!provider?.signedPlayer && target.origin === 'https://' + target.hostname && provider.path.test(target.pathname)
  );
}

export function knownEmbedPage(value = location.href) {
  const parsed = url(value);
  if (!parsed || parsed.username || parsed.password) return false;
  const provider = providerFor(parsed.hostname);
  return provider?.signedPlayer ? isSignedPlayer(parsed) : !!provider?.path.test(parsed.pathname);
}

/** May this iframe source be treated as a player frame of the page? */
export function isPlayerSource(target) {
  if (isMotchill(target.hostname)) return true;
  const provider = providerFor(target.hostname);
  return !!provider && (!provider.playerRoutesOnly || knownEmbedPage(target.href));
}

export function trustedParentOrigin(value) {
  const parsed = url(value);
  if (!parsed || parsed.username || parsed.password) return '';
  return isMotchill(parsed.hostname) || embedHosts.has(parsed.hostname) ? parsed.origin : '';
}

/** Do two source URLs name the same media? */
export function mediaSourceMatches(actual, expected) {
  const source = url(actual),
    target = url(expected);
  if (!source || !target || source.username || source.password || target.username || target.password) return false;
  if (source.href === target.href) return true;
  // HDC declares an unsigned data-link. The loaded iframe appends only
  // short-lived signing fields. Never discard another provider's media query.
  if (
    isSignedPlayer(source) &&
    source.origin === target.origin &&
    source.pathname === target.pathname &&
    !target.search &&
    !target.hash &&
    !source.hash &&
    source.searchParams.has('et') &&
    [...source.searchParams.keys()].every(
      (key) => /^e[tfkau]$/.test(key) && source.searchParams.getAll(key).length === 1,
    )
  )
    return true;
  // Signed first-party Motchill embeds (e.g. a.motchill.rip/embed/4/239784?ts=...&sig=...)
  // rotate their HMAC timestamp query; identity is origin + /embed/<sv>/<id>.
  if (
    source.origin === target.origin &&
    source.pathname === target.pathname &&
    isMotchill(source.hostname) &&
    /^\/embed\/\d+\/\d+\/?$/.test(source.pathname)
  )
    return true;
  // Captured fcloud -> phimapi wrapper declares the exact m3u8 in one `url`
  // parameter while JW exposes a blob currentSrc. No generic query decoding,
  // substring checks, repeated params or unrelated player hosts are evidence.
  if (
    source.origin !== 'https://player.phimapi.com' ||
    !/^\/player\/?$/.test(source.pathname) ||
    source.searchParams.getAll('url').length !== 1
  )
    return false;
  const declared = url(source.searchParams.get('url'));
  return !!declared && !declared.username && !declared.password && declared.href === target.href;
}
