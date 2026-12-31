// Ordered list of site adapters. The first adapter whose detect() proves its
// source wins, so specific applications come before the frameworks they use.
//
// Adding a website: write adapters/<name>.js, then add it here. See docs/ADDING-A-SITE.md.
import { apiphim } from './adapters/apiphim.js';
import { chibiflix } from './adapters/chibiflix.js';
import { dooplay } from './adapters/dooplay.js';
import { mct } from './adapters/mct.js';
import { myui } from './adapters/myui.js';
import { nextCity } from './adapters/next-city.js';
import { nextNative } from './adapters/next-native.js';
import { nextQQ } from './adapters/next-qq.js';
import { nextRevive } from './adapters/next-revive.js';
import { nextjs } from './adapters/nextjs.js';
import { nuxt } from './adapters/nuxt.js';
import { ophim, ophimClassic } from './adapters/ophim.js';
import { phimhay } from './adapters/phimhay.js';
import { vn2 } from './adapters/vn2.js';
import { unknown, wrapper } from './adapters/wrapper.js';
import { pageSignals } from './core/signals.js';

export const SITE_ADAPTERS = [
  apiphim,
  dooplay,
  myui,
  chibiflix,
  nextRevive,
  nextCity,
  nextQQ,
  phimhay,
  nextNative,
  nextjs,
  nuxt,
  vn2,
  mct,
  ophimClassic,
  ophim,
  wrapper,
];

const byId = new Map([...SITE_ADAPTERS, unknown].map((adapter) => [adapter.id, adapter]));

export const adapterById = (id) => byId.get(id) || unknown;

export function detectAdapter(doc = document, pageUrl = location.href) {
  const page = pageSignals(doc, pageUrl);
  return SITE_ADAPTERS.find((adapter) => adapter.detect(page)) || unknown;
}
