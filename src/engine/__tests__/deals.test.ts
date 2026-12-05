import { test, expect } from "@jest/globals";
import { buildPlan } from '../plan';
import { buildGearPlan, CATALOG } from '../gear';
import { PRODUCTS, discountPct, offersFor, quote } from '../deals';
import type { Profile } from '../types';

const base: Profile = {
  name: 'T', race: 'half', raceDate: '2027-04-18', planStart: '2026-12-07', level: 'beginner',
  currentWeeklyHours: 2, longestRecentMinutes: 45, availableDays: [1, 3, 5, 6], preferredTime: 'morning',
  weekdayMaxMinutes: 60, weekendMaxMinutes: 150, budget: 200, ownedGear: [], weightKg: 70,
};

test('every product points at a real catalog tier with https offers', () => {
  const tiers = new Map(CATALOG.map((i) => [i.id, i.tiers.length]));
  tiers.set('gels', 2);
  for (const p of PRODUCTS) {
    expect(tiers.has(p.itemId)).toBe(true);
    expect(p.tier).toBeLessThan(tiers.get(p.itemId)!);
    expect(p.offers.length).toBeGreaterThan(0);
    for (const o of p.offers) {
      expect(o.url.startsWith('https://')).toBe(true);
      expect(o.price).toBeGreaterThan(0);
      if (o.listPrice) expect(o.listPrice).toBeGreaterThanOrEqual(o.price);
    }
  }
});

test('offers are ranked by price only', () => {
  const offers = offersFor('run_shoes', 0);
  for (let i = 1; i < offers.length; i++) expect(offers[i].unitPrice).toBeGreaterThanOrEqual(offers[i - 1].unitPrice);
});

test('packs round up and price by the box', () => {
  const q = quote('gels', 0, 1.75, 30);
  expect(q.live).toBe(true);
  expect(q.packs).toBe(2);
  expect(q.total).toBe(q.best!.offer.price * 2);
});

test('falls back to the typical price when no verified offer exists', () => {
  const q = quote('foam_roller', 0, 20, 1);
  expect(q.live).toBe(false);
  expect(q.total).toBe(20);
});

test('gear plan uses real prices, stays in budget and reports premium savings', () => {
  const g = buildGearPlan(base, buildPlan(base, []), base.planStart);
  const shoes = g.picks.find((p) => p.item.id === 'run_shoes')!;
  expect(shoes.quote.live).toBe(true);
  expect(shoes.total).toBe(offersFor('run_shoes', 0, 'half')[0].offer.price);
  // a 5K-10K shoe is never suggested for a half marathon
  expect(shoes.quote.offers.some((o) => o.product.id === 'asics_gel_pulse_15')).toBe(false);
  expect(shoes.savedVsPremium).toBeGreaterThan(0);
  expect(g.total).toBeLessThanOrEqual(200);
  expect(g.savedVsPremium).toBeGreaterThan(0);
  expect(g.livePicks).toBeGreaterThan(0);
});

test('discount percentage', () => {
  expect(discountPct({ retailer: 'x', price: 70, listPrice: 140, url: 'https://x' })).toBe(50);
  expect(discountPct({ retailer: 'x', price: 70, url: 'https://x' })).toBeUndefined();
});
