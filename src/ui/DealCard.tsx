import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { discountPct, type OfferRef } from '../engine/deals';
import type { GearPick } from '../engine/gear';
import { shoppingUrl } from '../engine/gear';
import { Badge, Body, Button, Card, Muted, Row } from './kit';
import { colors, radius, space } from './theme';

const usd = (n: number) => (n % 1 === 0 ? `$${n}` : `$${n.toFixed(2)}`);
const round = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

type Status = 'bought' | 'already_had' | 'skipped';
const STATUS_LABEL: Record<Status, string> = { bought: 'bought', already_had: 'already had', skipped: 'skipped' };

function productLabel(ref: OfferRef) {
  return `${ref.product.brand} ${ref.product.name}`;
}

export function DealCard({
  pick,
  status,
  onLog,
  onUndo,
}: {
  pick: GearPick;
  status?: Status;
  onLog: (action: Status, price?: number) => void;
  onUndo: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { item, quote, tier } = pick;
  const best = quote.best;
  const pct = best ? discountPct(best.offer) : undefined;
  const others = quote.offers.slice(1);
  const premiumBest = pick.premiumQuote?.best;
  const free = pick.total === 0;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1, flexWrap: 'wrap' }}>
          <Body style={{ fontWeight: '700' }}>{item.name}</Body>
          {item.priority === 1 ? <Badge text="needed" /> : null}
          {pick.status === 'over_budget' ? <Badge text="over budget" color={colors.red} bg={colors.redSoft} /> : null}
        </Row>
        {quote.live ? (
          <Badge text="live deal" color={colors.green} bg={colors.greenSoft} />
        ) : (
          <Badge text="estimate" color={colors.muted} bg={colors.cardHigh} />
        )}
      </Row>

      {best ? (
        <View style={styles.deal}>
          <View style={{ flex: 1, gap: 2 }}>
            <Body style={{ fontWeight: '800' }}>{productLabel(best)}</Body>
            <Muted style={{ fontSize: 13 }}>
              at {best.offer.retailer}
              {best.offer.note ? ` · ${best.offer.note}` : ''}
            </Muted>
            {quote.packs ? (
              <Muted style={{ fontSize: 13 }}>
                {quote.packs} × {best.product.packSize}-pack · you need {quote.quantity}
              </Muted>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text style={styles.price}>{usd(pick.total)}</Text>
            {quote.listTotal && quote.listTotal > pick.total ? <Text style={styles.strike}>{usd(quote.listTotal)}</Text> : null}
            {pct ? <Badge text={`-${pct}%`} color={colors.green} bg={colors.greenSoft} /> : null}
          </View>
        </View>
      ) : (
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Muted style={{ flex: 1 }}>
            {tier.example}
            {pick.quantity > 1 ? ` × ${pick.quantity}` : ''}
          </Muted>
          <Body style={{ fontWeight: '800' }}>{free ? 'Free' : `~${round(pick.total)}`}</Body>
        </Row>
      )}

      <Muted style={{ fontSize: 13 }}>{best ? best.product.spec : item.why}</Muted>
      {best ? <Muted style={{ fontSize: 12, color: colors.faint }}>{item.why}</Muted> : null}

      {pick.skippedPremium && pick.savedVsPremium > 0 ? (
        <View style={styles.skip}>
          <Ionicons name="remove-circle" size={14} color={colors.faint} />
          <Muted style={{ fontSize: 12, flex: 1 }}>
            Skip {premiumBest ? productLabel(premiumBest) : pick.skippedPremium.label} (
            {round(pick.premiumQuote!.total)}). Not needed for your goal.{' '}
            <Text style={{ color: colors.green, fontWeight: '700' }}>You keep {round(pick.savedVsPremium)}.</Text>
          </Muted>
        </View>
      ) : null}

      {others.length ? (
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" style={styles.toggle}>
          <Muted style={{ fontSize: 13, fontWeight: '600' }}>
            {open ? 'Hide' : 'Compare'} {others.length} more offer{others.length > 1 ? 's' : ''}
          </Muted>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.muted} />
        </Pressable>
      ) : null}
      {open
        ? others.map((ref) => (
            <Pressable
              key={`${ref.product.id}-${ref.offer.retailer}`}
              onPress={() => Linking.openURL(ref.offer.url)}
              accessibilityRole="link"
              style={({ pressed }) => [styles.offer, pressed && { opacity: 0.7 }]}
            >
              <View style={{ flex: 1 }}>
                <Body style={{ fontSize: 14 }} numberOfLines={1}>
                  {productLabel(ref)}
                </Body>
                <Muted style={{ fontSize: 12 }} numberOfLines={1}>
                  {ref.offer.retailer}
                  {ref.offer.note ? ` · ${ref.offer.note}` : ''}
                </Muted>
              </View>
              <Body style={{ fontWeight: '700' }}>{usd(ref.offer.price)}</Body>
              <Ionicons name="open-outline" size={14} color={colors.muted} />
            </Pressable>
          ))
        : null}

      {status ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge
            text={STATUS_LABEL[status]}
            color={status === 'skipped' ? colors.muted : colors.green}
            bg={status === 'skipped' ? colors.cardHigh : colors.greenSoft}
          />
          <Button small variant="ghost" title="Undo" onPress={onUndo} />
        </Row>
      ) : (
        <>
          {best ? (
            <Button small title={`View deal at ${best.offer.retailer}`} onPress={() => Linking.openURL(best.offer.url)} />
          ) : tier.search ? (
            <Button small variant="secondary" title="Find the best price" onPress={() => Linking.openURL(shoppingUrl(tier.search!))} />
          ) : null}
          <Row>
            <Button small variant="secondary" title="Bought" style={{ flex: 1 }} onPress={() => onLog('bought', pick.total)} />
            <Button small variant="secondary" title="Already have" style={{ flex: 1.3 }} onPress={() => onLog('already_had')} />
            <Button small variant="ghost" title="Skip" style={{ flex: 0.8 }} onPress={() => onLog('skipped')} />
          </Row>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  deal: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'flex-start',
    backgroundColor: colors.cardHigh,
    borderRadius: radius.md,
    padding: space.md,
  },
  price: { color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  strike: { color: colors.faint, fontSize: 13, textDecorationLine: 'line-through' },
  skip: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 2 },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
