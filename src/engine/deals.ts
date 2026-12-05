/**
 * Real gear deals: named products, real US retailers, checked prices.
 *
 * Every product sits on one tier of a gear item (see CATALOG in gear.ts). The
 * gear plan prices each tier from the cheapest live offer here and falls back
 * to the tier's typical price when no verified offer exists yet.
 *
 * Ranking is by price only. Commission never changes the order.
 */

import type { RaceId } from './types';

export const DEALS_CHECKED = '2026-12-05';

export interface Offer {
  retailer: string;
  /** price of one pack (or one item when packSize is 1) in USD */
  price: number;
  /** retailer's regular / compare-at price, when shown */
  listPrice?: number;
  url: string;
  note?: string;
}

export interface Product {
  id: string;
  itemId: string;
  /** index into the gear item's tiers */
  tier: number;
  brand: string;
  name: string;
  /** why this product is enough for the goal */
  spec: string;
  /** races this product is adequate for. Omit = every race the gear item applies to. */
  suits?: RaceId[];
  /** units per pack, e.g. 24 gels per box. Default 1. */
  packSize?: number;
  offers: Offer[];
}

export const PRODUCTS: Product[] = [
  // ── Running shoes · last-season daily trainer (recommended tier) ──
  {
    id: 'asics_gel_pulse_15',
    itemId: 'run_shoes',
    tier: 0,
    brand: 'ASICS',
    name: 'GEL-Pulse 15',
    spec: 'Neutral daily trainer with rearfoot GEL cushioning. Plenty for 5K–10K and sprint-tri training.',
    suits: ['5k', '10k', 'sprint_tri', 'hyrox'],
    offers: [
      { retailer: 'Academy', price: 55.98, listPrice: 79.97, url: 'https://www.academy.com/p/asics-mens-gel-pulse-15-running-shoes', note: "Men's" },
      { retailer: "Kohl's", price: 70, listPrice: 100, url: 'https://www.kohls.com/product/prd-6443120/asics-gel-pulse-15-mens-running-shoes.jsp', note: "Men's, clearance" },
    ],
  },
  {
    id: 'saucony_ride_17',
    itemId: 'run_shoes',
    tier: 0,
    brand: 'Saucony',
    name: 'Ride 17',
    spec: 'Last season’s PWRRUN+ daily trainer. Replaced by the Ride 18, so it’s discounted.',
    offers: [
      { retailer: 'Saucony', price: 70.95, listPrice: 140, url: 'https://www.saucony.com/en/ride-17-wide/58857M.html', note: "Men's wide" },
      { retailer: 'Champs Sports', price: 84.99, listPrice: 140, url: 'https://www.champssports.com/product/~/20924136.html', note: "Men's" },
      { retailer: 'REI', price: 105.93, listPrice: 140, url: 'https://rei.com/product/228953/saucony-ride-17-road-running-shoes-mens', note: "Men's" },
    ],
  },
  {
    id: 'brooks_ghost_16',
    itemId: 'run_shoes',
    tier: 0,
    brand: 'Brooks',
    name: 'Ghost 16',
    spec: 'Cushioned, durable daily trainer that handles half and full marathon mileage.',
    offers: [
      { retailer: 'Running Warehouse', price: 99.88, listPrice: 140, url: 'https://www.runningwarehouse.com/Brooks_Ghost_16/descpage-B16MGH2.html', note: "Men's, clearance" },
      { retailer: 'Brooks', price: 99.95, listPrice: 140, url: 'https://www.brooksrunning.com/en_us/mens/shoes/road-running-shoes/ghost-16/1104181D125.120.html' },
      { retailer: 'REI', price: 100.93, listPrice: 140, url: 'https://www.rei.com/product/229745/brooks-ghost-16-road-running-shoes-mens', note: "Men's" },
    ],
  },
  // ── Running shoes · carbon race shoe (the premium we tell you to skip) ──
  {
    id: 'nike_alphafly_3',
    itemId: 'run_shoes',
    tier: 2,
    brand: 'Nike',
    name: 'Alphafly 3',
    spec: 'Carbon-plated marathon racing shoe.',
    offers: [{ retailer: 'Nike', price: 285, url: 'https://nike.com/t/alphafly-3-mens-road-racing-shoes-5gZBgL/FD8311-103' }],
  },

  // ── Socks ──
  {
    id: 'kiprun_run500_thin',
    itemId: 'socks',
    tier: 0,
    brand: 'Kiprun',
    name: 'Run 500 Thin No-Show Socks, 2-pack',
    spec: 'Synthetic, ventilated running socks. All you need to prevent blisters.',
    offers: [{ retailer: 'Decathlon', price: 9.99, url: 'https://www.decathlon.com/collections/socks/products/kiprun-pack-of-2-pairs-of-run-500-thin-invisible-running-socks-348089' }],
  },
  {
    id: 'kiprun_run500_thick',
    itemId: 'socks',
    tier: 0,
    brand: 'Kiprun',
    name: 'Run 500 Thick Mid-Calf Socks, 2-pack',
    spec: 'Extra cushioning for long runs and cold mornings.',
    offers: [{ retailer: 'Decathlon', price: 14.99, url: 'https://decathlon.com/products/kiprun-pack-of-2-pairs-of-run500-thick-mid-calf-running-socks-348201' }],
  },

  // ── GPS watch (optional: your phone is the recommended tier) ──
  {
    id: 'garmin_fr55',
    itemId: 'watch',
    tier: 1,
    brand: 'Garmin',
    name: 'Forerunner 55',
    spec: 'Entry GPS running watch, about 2-week battery, syncs to Apple Health.',
    offers: [
      { retailer: 'Best Buy', price: 169, listPrice: 199, url: 'https://www.bestbuy.com/site/garmin-forerunner-55-gps-smartwatch-42mm-fiber-reinforced-polymer-whitestone/6464945.p' },
      { retailer: 'Walmart', price: 169, listPrice: 199.99, url: 'https://www.walmart.com/ip/625639058' },
    ],
  },
  {
    id: 'coros_pace_3',
    itemId: 'watch',
    tier: 1,
    brand: 'COROS',
    name: 'PACE 3',
    spec: 'Light multisport GPS watch with triathlon mode.',
    offers: [{ retailer: 'Best Buy', price: 199, listPrice: 229, url: 'https://www.bestbuy.com/site/coros-pace-3-gps-sport-watch-chalk-white/6607274.p' }],
  },

  // ── Hydration ──
  {
    id: 'nathan_qs_lite_12',
    itemId: 'bottle',
    tier: 0,
    brand: 'Nathan',
    name: 'QuickSqueeze Lite Handheld 12 oz',
    spec: 'Grip-free handheld flask with a stash pocket. Enough for runs up to about 2 h.',
    offers: [
      { retailer: 'REI', price: 18.97, listPrice: 28, url: 'https://www.rei.com/product/C17326/nathan-quicksqueeze-lite-water-bottle-12-fl-oz', note: 'REI Outlet' },
      { retailer: 'Nathan', price: 21, listPrice: 28, url: 'https://nathansports.com/products/quicksqueeze-lite-handheld-12oz' },
    ],
  },

  // ── Swim ──
  {
    id: 'speedo_vanquisher_2',
    itemId: 'goggles',
    tier: 0,
    brand: 'Speedo',
    name: 'Vanquisher 2.0 Goggles',
    spec: 'Anti-fog, low-profile goggles. A pool and race-day staple.',
    offers: [
      { retailer: 'SwimOutlet', price: 18.75, listPrice: 20, url: 'https://www.swimoutlet.com/products/speedo-vanquisher-20-goggle-13162' },
      { retailer: 'Speedo', price: 20, listPrice: 25, url: 'https://us.speedo.com/vanquisher-2.0-goggle/13248417.html', note: 'Final sale' },
    ],
  },
  {
    id: 'sports_basement_wetsuit_rental',
    itemId: 'wetsuit',
    tier: 0,
    brand: 'Sports Basement',
    name: 'Sleeveless tri wetsuit rental (weekend)',
    spec: 'Rent for race weekend instead of buying. Rental fees count toward a purchase within 30 days.',
    offers: [{ retailer: 'Sports Basement', price: 45, url: 'https://shop.sportsbasement.com/pages/wetsuit-rental-rates', note: 'Bay Area stores; full-sleeve $70' }],
  },

  // ── Bike ──
  {
    id: 'triban_rc120',
    itemId: 'bike',
    tier: 1,
    brand: 'Triban',
    name: 'RC120 Disc Aluminum Road Bike',
    spec: 'New aluminum road bike for about the price of a used one: carbon fork, disc brakes, 2×8 gears.',
    offers: [
      {
        retailer: 'Decathlon',
        price: 499,
        listPrice: 899,
        url: 'https://decathlon.com/collections/road-gravel-bikes/products/rc-120-disc-326838',
        note: 'Pick up in store, or have a shop check the assembly',
      },
    ],
  },
  {
    id: 'giro_register_mips',
    itemId: 'helmet',
    tier: 0,
    brand: 'Giro',
    name: 'Register MIPS Helmet',
    spec: 'CPSC-certified with MIPS rotational protection. Race-legal for every triathlon.',
    offers: [
      { retailer: 'Backcountry', price: 48.97, listPrice: 69.95, url: 'https://www.backcountry.com/giro-register-mips-helmet' },
      { retailer: 'Competitive Cyclist', price: 48.97, listPrice: 69.95, url: 'https://www.competitivecyclist.com/giro-register-mips-helmet' },
    ],
  },
  {
    id: 'giro_register_mips_ii',
    itemId: 'helmet',
    tier: 0,
    brand: 'Giro',
    name: 'Register MIPS II Helmet',
    spec: 'Newer version with MIPS Evolve Core and a removable visor.',
    offers: [{ retailer: 'Giro', price: 59.99, listPrice: 84.95, url: 'https://www.giro.com/p/register-mips-ii-bike-helmet/GR-7157777.html', note: 'Red/white' }],
  },

  // ── HYROX ──
  {
    id: 'harbinger_pro',
    itemId: 'gloves',
    tier: 0,
    brand: 'Harbinger',
    name: 'Pro Gloves',
    spec: 'Leather palm grip for sled pulls and farmer carries.',
    offers: [
      { retailer: 'Walmart', price: 19.97, url: 'https://www.walmart.com/ip/Harbinger-Weightlifting-Pro-Gloves-2-0-Black-Large/2032200813' },
      { retailer: 'Academy', price: 24.99, url: 'https://www.academy.com/p/harbinger-mens-pro-gloves-30', note: 'Pro Gloves 3.0' },
    ],
  },

  // ── Fuel ──
  {
    id: 'gu_energy_24',
    itemId: 'gels',
    tier: 0,
    brand: 'GU',
    name: 'Energy Gel, 24-pack',
    spec: '22 g carbs per gel plus electrolytes. Buying the box costs well under half the single-gel price.',
    packSize: 24,
    offers: [
      { retailer: 'Steep & Cheap', price: 36, listPrice: 48, url: 'https://www.steepandcheap.com/gu-energy-gel-24-pack', note: 'Flavor-dependent' },
      { retailer: 'Target', price: 38.49, url: 'https://www.target.com/p/-/A-84013311', note: 'Mixed flavors' },
      { retailer: 'Walmart', price: 40.52, url: 'https://www.walmart.com/ip/GU-Energy-Gel-Raspberry-Lemonade-24-ct-Box/2961594488', note: 'Raspberry Lemonade' },
    ],
  },
  {
    id: 'maurten_gel_100_12',
    itemId: 'gels',
    tier: 1,
    brand: 'Maurten',
    name: 'GEL 100, 12-pack',
    spec: 'Hydrogel used by the pros.',
    packSize: 12,
    offers: [{ retailer: 'Running Warehouse', price: 45, url: 'https://www.runningwarehouse.com/Maurten_Gel_100_12-Pack/descpage-MAU100.html' }],
  },
  {
    id: 'nuun_sport_tube',
    itemId: 'electrolytes',
    tier: 0,
    brand: 'Nuun',
    name: 'Sport Electrolyte Tablets, 10 servings',
    spec: '5 electrolytes, 1 g sugar per tablet. One tube covers your longest sessions.',
    offers: [
      { retailer: 'REI', price: 7.5, url: 'https://www.rei.com/product/156097' },
      { retailer: 'Walmart', price: 11.88, url: 'https://www.walmart.com/ip/seort/191037990', note: 'Lemon Lime' },
    ],
  },
];

export interface OfferRef {
  product: Product;
  offer: Offer;
  /** price per single unit (per gel, per pair…) */
  unitPrice: number;
}

/** All offers for a tier that suit the race, cheapest per unit first. */
export function offersFor(itemId: string, tier: number, race?: RaceId): OfferRef[] {
  const refs: OfferRef[] = [];
  for (const product of PRODUCTS) {
    if (product.itemId !== itemId || product.tier !== tier) continue;
    if (race && product.suits && !product.suits.includes(race)) continue;
    for (const offer of product.offers) refs.push({ product, offer, unitPrice: offer.price / (product.packSize ?? 1) });
  }
  return refs.sort((a, b) => a.unitPrice - b.unitPrice || a.offer.retailer.localeCompare(b.offer.retailer));
}

export interface Quote {
  /** what it costs to buy `quantity` units, rounded to cents */
  total: number;
  /** retailer list price for the same packs, when known */
  listTotal?: number;
  quantity: number;
  /** number of packs bought, when the product comes in packs */
  packs?: number;
  best?: OfferRef;
  offers: OfferRef[];
  /** true when priced from a real offer, false when it's a typical estimate */
  live: boolean;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** Prices a tier for a quantity: cheapest real offer, else the typical tier price. */
export function quote(itemId: string, tier: number, typicalUnitPrice: number, quantity: number, race?: RaceId): Quote {
  const offers = offersFor(itemId, tier, race);
  const best = offers[0];
  if (!best) return { total: cents(typicalUnitPrice * quantity), quantity, offers, live: false };
  const packSize = best.product.packSize ?? 1;
  const packs = Math.ceil(quantity / packSize);
  return {
    total: cents(best.offer.price * packs),
    listTotal: best.offer.listPrice ? cents(best.offer.listPrice * packs) : undefined,
    quantity,
    packs: packSize > 1 ? packs : undefined,
    best,
    offers,
    live: true,
  };
}

export function discountPct(o: Offer): number | undefined {
  if (!o.listPrice || o.listPrice <= o.price) return undefined;
  return Math.round((1 - o.price / o.listPrice) * 100);
}
