import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';

import { today } from '../../engine/dates';
import { DEALS_CHECKED } from '../../engine/deals';
import { raceDayFuel } from '../../engine/fuel';
import { buildGearPlan } from '../../engine/gear';
import { useStore } from '../../state/store';
import { DealCard } from '../../ui/DealCard';
import { Body, Card, Divider, H1, H2, Label, Muted, Progress, Row, Screen } from '../../ui/kit';
import { colors, space } from '../../ui/theme';

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const checkedOn = new Date(`${DEALS_CHECKED}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function GearScreen() {
  const { profile, plan, gearStatus, logGear, undoGear } = useStore();
  const gear = useMemo(() => (profile && plan ? buildGearPlan(profile, plan, today()) : undefined), [profile, plan]);
  if (!profile || !plan || !gear) return <Screen><Muted>Loading…</Muted></Screen>;
  const fuel = raceDayFuel(profile);
  const over = gear.remaining < 0;

  return (
    <Screen>
      <H1>Fuel & Gear</H1>
      <Muted>Real deals on only what your goal needs, inside your budget. No premium upsells.</Muted>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Muted>Recommended spend</Muted>
          <Body style={{ fontWeight: '700' }}>
            {money(gear.total)} / {money(gear.budget)}
          </Body>
        </Row>
        <Progress value={gear.budget ? gear.total / gear.budget : 1} color={over ? colors.red : colors.green} />
        <Muted style={{ color: over ? colors.red : colors.green }}>
          {over
            ? `The essentials are ${money(-gear.remaining)} over your budget. See the cheaper options below.`
            : `${money(gear.remaining)} left over — you don't need to spend it.`}
        </Muted>
        {gear.savedVsPremium > 0 ? (
          <>
            <Divider />
            <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Label>Kept in your pocket</Label>
                <Muted style={{ fontSize: 13 }}>vs. buying the premium version of each item</Muted>
              </View>
              <Text style={{ color: colors.green, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 }}>{money(gear.savedVsPremium)}</Text>
            </Row>
            {gear.savedVsList > 0 ? (
              <Muted style={{ fontSize: 13 }}>Plus {money(gear.savedVsList)} off list price on the deals we found.</Muted>
            ) : null}
          </>
        ) : null}
        {Object.keys(gearStatus).length ? (
          <Muted>
            Checklist: {Object.values(gearStatus).filter((x) => x === 'bought').length} bought ·{' '}
            {Object.values(gearStatus).filter((x) => x === 'already_had').length} already had ·{' '}
            {Object.values(gearStatus).filter((x) => x === 'skipped').length} skipped
          </Muted>
        ) : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>What to get</Label>
          <Muted style={{ fontSize: 12 }}>
            {gear.livePicks} of {gear.picks.length} live deals
          </Muted>
        </Row>
        {gear.picks.map((p) => (
          <DealCard
            key={p.item.id}
            pick={p}
            status={gearStatus[p.item.id]}
            onLog={(action, price) => logGear(p.item.id, action, price)}
            onUndo={() => undoGear(p.item.id)}
          />
        ))}
        <Row style={{ alignItems: 'flex-start', paddingHorizontal: space.xs }}>
          <Ionicons name="shield-checkmark" size={14} color={colors.muted} style={{ marginTop: 2 }} />
          <Muted style={{ fontSize: 12, flex: 1 }}>
            Ranked by price only, never by commission. Prices checked {checkedOn} at US retailers and change often, so confirm
            at checkout.
          </Muted>
        </Row>
      </View>

      {gear.skipped.length ? (
        <Card>
          <Label>Left out to stay in budget</Label>
          {gear.skipped.map((i) => (
            <Muted key={i.id}>• {i.name} — {i.why}</Muted>
          ))}
        </Card>
      ) : null}

      {gear.owned.length ? (
        <Card>
          <Label>You already have</Label>
          <Muted>{gear.owned.map((i) => i.name).join(', ')}</Muted>
        </Card>
      ) : null}

      <H2>Race-day fuel</H2>
      <Card>
        {fuel.carbLoad ? (
          <>
            <Row style={{ alignItems: 'flex-start' }}>
              <Ionicons name="restaurant" size={18} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '700' }}>Carb load</Body>
                <Muted>{fuel.carbLoad}</Muted>
              </View>
            </Row>
            <Divider />
          </>
        ) : null}
        <Row style={{ alignItems: 'flex-start' }}>
          <Ionicons name="sunny" size={18} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: '700' }}>Race morning</Body>
            <Muted>{fuel.breakfast}</Muted>
          </View>
        </Row>
        <Divider />
        <Row style={{ alignItems: 'flex-start' }}>
          <Ionicons name="flash" size={18} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: '700' }}>During the race</Body>
            <Muted>{fuel.during}</Muted>
          </View>
        </Row>
      </Card>
      <Muted style={{ fontSize: 12 }}>
        Items marked “estimate” use typical retail prices. General guidance, not medical advice — talk to a doctor or dietitian if you have a health condition.
      </Muted>
    </Screen>
  );
}
