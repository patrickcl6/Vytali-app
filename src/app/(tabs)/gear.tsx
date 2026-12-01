import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Linking, View } from 'react-native';

import { today } from '../../engine/dates';
import { raceDayFuel } from '../../engine/fuel';
import { buildGearPlan, shoppingUrl } from '../../engine/gear';
import { useStore } from '../../state/store';
import { Badge, Body, Button, Card, Divider, H1, H2, Label, Muted, Progress, Row, Screen } from '../../ui/kit';
import { colors, space } from '../../ui/theme';

const money = (n: number) => `$${Math.round(n)}`;

const GEAR_LABEL = { bought: 'bought', already_had: 'already had', skipped: 'skipped' } as const;

export default function GearScreen() {
  const { profile, plan, gearStatus, logGear, undoGear } = useStore();
  const gear = useMemo(() => (profile && plan ? buildGearPlan(profile, plan, today()) : undefined), [profile, plan]);
  if (!profile || !plan || !gear) return <Screen><Muted>Loading…</Muted></Screen>;
  const fuel = raceDayFuel(profile);
  const over = gear.remaining < 0;

  return (
    <Screen>
      <H1>Fuel & Gear</H1>
      <Muted>Only what your goal needs, inside your budget. No premium upsells.</Muted>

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
        {Object.keys(gearStatus).length ? (
          <Muted>
            Checklist: {Object.values(gearStatus).filter((x) => x === 'bought').length} bought ·{' '}
            {Object.values(gearStatus).filter((x) => x === 'already_had').length} already had ·{' '}
            {Object.values(gearStatus).filter((x) => x === 'skipped').length} skipped
          </Muted>
        ) : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <Label>What to get</Label>
        {gear.picks.map((p) => (
          <Card key={p.item.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row>
                  <Body style={{ fontWeight: '700' }}>{p.item.name}</Body>
                  {p.item.priority === 1 ? <Badge text="needed" /> : null}
                  {p.status === 'over_budget' ? <Badge text="over budget" color={colors.red} bg={colors.redSoft} /> : null}
                </Row>
                <Muted>
                  {p.tier.example}
                  {p.quantity > 1 ? ` × ${p.quantity}` : ''}
                </Muted>
              </View>
              <Body style={{ fontWeight: '800' }}>{p.total === 0 ? 'Free' : `~${money(p.total)}`}</Body>
            </Row>
            <Muted style={{ fontSize: 13 }}>{p.item.why}</Muted>
            {p.skippedPremium ? (
              <Muted style={{ fontSize: 12, color: colors.faint }}>
                Skip: {p.skippedPremium.label} (~{money(p.skippedPremium.price)}) — not needed for your goal.
              </Muted>
            ) : null}
            {gearStatus[p.item.id] ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <Badge
                  text={GEAR_LABEL[gearStatus[p.item.id]]}
                  color={gearStatus[p.item.id] === 'skipped' ? colors.muted : colors.green}
                  bg={gearStatus[p.item.id] === 'skipped' ? colors.cardHigh : colors.greenSoft}
                />
                <Button small variant="ghost" title="Undo" onPress={() => undoGear(p.item.id)} />
              </Row>
            ) : (
              <Row>
                <Button small variant="secondary" title="Bought" style={{ flex: 1 }} onPress={() => logGear(p.item.id, 'bought', p.total)} />
                <Button small variant="secondary" title="Already have" style={{ flex: 1.3 }} onPress={() => logGear(p.item.id, 'already_had')} />
                <Button small variant="ghost" title="Skip" style={{ flex: 0.8 }} onPress={() => logGear(p.item.id, 'skipped')} />
              </Row>
            )}
            {p.tier.search && !gearStatus[p.item.id] ? (
              <Button small variant="secondary" title="Find the best price" onPress={() => Linking.openURL(shoppingUrl(p.tier.search!))} />
            ) : null}
          </Card>
        ))}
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
        Prices are typical retail estimates. General guidance, not medical advice — talk to a doctor or dietitian if you have a health condition.
      </Muted>
    </Screen>
  );
}
