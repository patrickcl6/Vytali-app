import { quote, type Quote } from './deals';
import { gelsNeeded } from './fuel';
import { RACES, type Sport } from './races';
import type { Plan, Profile, RaceId } from './types';

export interface GearTier {
  label: string;
  example: string;
  price: number; // typical USD
  search?: string; // shopping search query
}

export interface GearItem {
  id: string;
  name: string;
  category: 'gear' | 'fuel';
  priority: 1 | 2 | 3; // 1 = needed, 2 = recommended, 3 = nice to have
  sports?: Sport[];
  races?: RaceId[];
  why: string;
  /** cheapest first */
  tiers: GearTier[];
  /** index of the tier we recommend — the adequate one, never the premium one */
  recommended: number;
}

const LONG_RUNS: RaceId[] = ['half', 'marathon', 'olympic_tri', 'half_ironman'];

export const CATALOG: GearItem[] = [
  {
    id: 'run_shoes',
    name: 'Running shoes',
    category: 'gear',
    priority: 1,
    why: 'The one thing you really need. A neutral daily trainer that fits well beats an expensive race shoe.',
    tiers: [
      { label: 'Last-season trainer', example: 'Previous model of a daily trainer (Brooks Ghost, ASICS Gel-Pulse, Saucony Ride)', price: 85, search: 'previous model daily running shoe' },
      { label: 'Current trainer', example: 'Current daily trainer', price: 140, search: 'daily trainer running shoe' },
      { label: 'Carbon race shoe', example: 'Carbon-plated super shoe', price: 250, search: 'carbon plated running shoe' },
    ],
    recommended: 0,
  },
  {
    id: 'socks',
    name: 'Running socks',
    category: 'gear',
    priority: 2,
    sports: ['run', 'tri', 'hyrox'],
    why: 'Technical socks prevent blisters on long sessions.',
    tiers: [{ label: '2-pack', example: 'Synthetic running socks, 2 pairs', price: 15, search: 'running socks 2 pack' }],
    recommended: 0,
  },
  {
    id: 'watch',
    name: 'GPS tracking',
    category: 'gear',
    priority: 3,
    why: 'Your phone is enough to track pace and distance. A watch is a convenience, not a requirement.',
    tiers: [
      { label: 'Use your phone', example: 'Phone + Apple Health / Strava (free)', price: 0 },
      { label: 'Entry GPS watch', example: 'Entry-level GPS running watch', price: 180, search: 'entry level gps running watch' },
    ],
    recommended: 0,
  },
  {
    id: 'bottle',
    name: 'Hydration for long runs',
    category: 'gear',
    priority: 2,
    races: ['half', 'marathon', 'half_ironman'],
    why: 'Long sessions over 75 minutes need fluid you can carry.',
    tiers: [{ label: 'Handheld / soft flask', example: 'Handheld bottle or 500 ml soft flask', price: 20, search: 'running handheld water bottle' }],
    recommended: 0,
  },
  {
    id: 'goggles',
    name: 'Swim goggles',
    category: 'gear',
    priority: 1,
    sports: ['tri'],
    why: 'Needed for every swim session.',
    tiers: [{ label: 'Anti-fog goggles', example: 'Anti-fog training goggles', price: 20, search: 'anti fog swim goggles' }],
    recommended: 0,
  },
  {
    id: 'bike',
    name: 'Road bike',
    category: 'gear',
    priority: 1,
    sports: ['tri'],
    why: 'Any working road bike does the job for your first triathlons. Fit matters more than weight.',
    tiers: [
      { label: 'Borrow or rent', example: 'Borrow from a friend or rent for race day', price: 0 },
      { label: 'Budget aluminium road bike', example: 'New entry aluminium road bike, or a used one with a fit check', price: 500, search: 'aluminium road bike' },
      { label: 'New carbon tri bike', example: 'New carbon triathlon bike', price: 3000, search: 'triathlon bike' },
    ],
    recommended: 1,
  },
  {
    id: 'helmet',
    name: 'Bike helmet',
    category: 'gear',
    priority: 1,
    sports: ['tri'],
    why: 'Mandatory in every triathlon.',
    tiers: [{ label: 'Certified road helmet', example: 'CPSC-certified road helmet', price: 50, search: 'road bike helmet' }],
    recommended: 0,
  },
  {
    id: 'flat_kit',
    name: 'Flat repair kit',
    category: 'gear',
    priority: 1,
    sports: ['tri'],
    why: 'Spare tube, levers and a mini pump so a flat does not end your ride.',
    tiers: [{ label: 'Basic kit', example: 'Spare tube + tyre levers + mini pump', price: 30, search: 'bike flat repair kit mini pump' }],
    recommended: 0,
  },
  {
    id: 'wetsuit',
    name: 'Wetsuit',
    category: 'gear',
    priority: 2,
    sports: ['tri'],
    why: 'For cold open-water races. Renting for race day is enough.',
    tiers: [
      { label: 'Rent for race', example: 'Triathlon wetsuit rental', price: 60, search: 'triathlon wetsuit rental' },
      { label: 'Entry wetsuit', example: 'Entry-level triathlon wetsuit', price: 250, search: 'entry level triathlon wetsuit' },
    ],
    recommended: 0,
  },
  {
    id: 'trisuit',
    name: 'Tri suit',
    category: 'gear',
    priority: 3,
    sports: ['tri'],
    why: 'Swim, bike and run in one outfit. Shorts + top also work.',
    tiers: [{ label: 'Entry tri suit', example: 'Entry-level one-piece tri suit', price: 70, search: 'triathlon suit' }],
    recommended: 0,
  },
  {
    id: 'gloves',
    name: 'Training gloves',
    category: 'gear',
    priority: 2,
    sports: ['hyrox'],
    why: 'Grip and skin protection on sled pulls and farmer carries.',
    tiers: [{ label: 'Grip gloves', example: 'Lightweight workout gloves', price: 15, search: 'workout grip gloves' }],
    recommended: 0,
  },
  {
    id: 'bands',
    name: 'Resistance bands',
    category: 'gear',
    priority: 3,
    sports: ['run'],
    why: 'Lets you do the strength sessions at home.',
    tiers: [{ label: 'Band set', example: 'Mini-band set', price: 15, search: 'resistance mini band set' }],
    recommended: 0,
  },
  {
    id: 'foam_roller',
    name: 'Foam roller',
    category: 'gear',
    priority: 3,
    why: 'Helps recovery between sessions.',
    tiers: [{ label: 'Basic roller', example: 'Standard foam roller', price: 20, search: 'foam roller' }],
    recommended: 0,
  },
  {
    id: 'electrolytes',
    name: 'Electrolytes',
    category: 'fuel',
    priority: 2,
    races: [...LONG_RUNS],
    why: 'Replaces the salt you lose on sessions over 90 minutes.',
    tiers: [{ label: 'Tub / tabs', example: 'Electrolyte drink tabs or powder', price: 15, search: 'electrolyte tablets' }],
    recommended: 0,
  },
];

export interface GearPick {
  item: GearItem;
  tier: GearTier;
  quantity: number;
  total: number;
  status: 'pick' | 'over_budget';
  /** real-offer pricing for the chosen tier */
  quote: Quote;
  skippedPremium?: GearTier;
  premiumQuote?: Quote;
  /** what skipping the premium tier saves, in USD */
  savedVsPremium: number;
}

export interface GearPlan {
  picks: GearPick[];
  skipped: GearItem[];
  owned: GearItem[];
  total: number;
  budget: number;
  remaining: number;
  /** total saved by not buying the premium upsell on every pick */
  savedVsPremium: number;
  /** total saved vs retailers' list prices on the deals we picked */
  savedVsList: number;
  /** how many picks are priced from real offers */
  livePicks: number;
}

const GEL_PRICE = 1.75;

function applies(item: GearItem, p: Profile): boolean {
  const spec = RACES[p.race];
  if (item.races && !item.races.includes(p.race)) return false;
  if (item.sports && !item.sports.includes(spec.sport)) return false;
  return true;
}


export function buildGearPlan(p: Profile, plan: Plan, fromDate: string): GearPlan {
  const relevant = CATALOG.filter((i) => applies(i, p));
  const owned = relevant.filter((i) => p.ownedGear.includes(i.id));
  const needed = relevant.filter((i) => !p.ownedGear.includes(i.id));
  const tierQuote = (item: GearItem, index: number, qty: number) => quote(item.id, index, item.tiers[index].price, qty, p.race);

  // Gels are a consumable sized from the actual plan.
  const gels = gelsNeeded(plan, fromDate);
  const gelItem: GearItem = {
    id: 'gels',
    name: 'Energy gels',
    category: 'fuel',
    priority: 1,
    why: `Sized from your plan: ${gels} gels for long sessions and race day. Buy in bulk — it is far cheaper than single gels.`,
    tiers: [
      { label: 'Bulk box', example: 'Bulk box of energy gels', price: GEL_PRICE, search: 'energy gels bulk box' },
      { label: 'Pro hydrogel', example: 'Premium hydrogel energy gels', price: 3.75, search: 'hydrogel energy gel' },
    ],
    recommended: 0,
  };
  if (gels > 0) needed.push(gelItem);

  needed.sort((a, b) => a.priority - b.priority);
  let remaining = p.budget;
  const picks: GearPick[] = [];
  const skipped: GearItem[] = [];

  for (const item of needed) {
    const qty = item.id === 'gels' ? gels : 1;
    let tierIndex = item.recommended;
    let q = tierQuote(item, tierIndex, qty);
    while (tierIndex > 0 && q.total > remaining) {
      tierIndex--;
      q = tierQuote(item, tierIndex, qty);
    }
    const tier = item.tiers[tierIndex];
    const premiumIndex = item.tiers.length - 1 > item.recommended ? item.tiers.length - 1 : undefined;
    const premium = premiumIndex !== undefined ? item.tiers[premiumIndex] : undefined;
    const premiumQuote = premiumIndex !== undefined ? tierQuote(item, premiumIndex, qty) : undefined;
    const savedVsPremium = premiumQuote ? Math.max(0, Math.round(premiumQuote.total - q.total)) : 0;
    const base = { item, tier, quantity: qty, total: q.total, quote: q, skippedPremium: premium, premiumQuote, savedVsPremium };

    if (q.total <= remaining) {
      picks.push({ ...base, status: 'pick' });
      remaining -= q.total;
    } else if (item.priority === 1) {
      picks.push({ ...base, status: 'over_budget' });
      remaining -= q.total;
    } else {
      skipped.push(item);
    }
  }

  const total = picks.reduce((s, x) => s + x.total, 0);
  return {
    picks,
    skipped,
    owned,
    total: Math.round(total),
    budget: p.budget,
    remaining: Math.round(p.budget - total),
    savedVsPremium: picks.reduce((s, x) => s + x.savedVsPremium, 0),
    savedVsList: Math.round(picks.reduce((s, x) => s + (x.quote.listTotal ? x.quote.listTotal - x.total : 0), 0)),
    livePicks: picks.filter((x) => x.quote.live).length,
  };
}

export function shoppingUrl(query: string): string {
  return `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(query)}`;
}

export function gearForRace(race: RaceId): GearItem[] {
  const fake = { race } as Profile;
  return CATALOG.filter((i) => applies(i, fake));
}
