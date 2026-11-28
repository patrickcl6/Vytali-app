import React, { useState } from 'react';
import { View } from 'react-native';

import { useStore } from '../state/store';
import { useHealthSync } from '../state/useHealthSync';
import { Badge, Body, Button, Card, Divider, Label, Muted, Row } from './kit';
import { colors, space } from './theme';

const HOW_TO = [
  {
    app: 'Garmin',
    steps: 'Garmin Connect app → More (☰) → Settings → Connected Apps → Apple Health → turn on Activities.',
  },
  {
    app: 'Strava',
    steps: 'Strava app → You → ⚙︎ Settings → Applications, Services and Devices → Health → allow Strava to write Workouts.',
  },
  {
    app: 'Coros / Polar / Suunto / Wahoo',
    steps: 'In their app, look for "Apple Health" under connected apps or partners and switch it on.',
  },
];

export function HealthCard() {
  const { health } = useStore();
  const { supported, connect, sync } = useHealthSync();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [showHow, setShowHow] = useState(false);

  const run = async (fn: () => Promise<{ activities: unknown[] }>) => {
    setBusy(true);
    setMsg(null);
    try {
      const n = (await fn()).activities.length;
      setMsg({ text: n ? `Found ${n} workouts. Matching sessions are marked done automatically.` : 'Connected. No workouts found yet in the last 60 days.' });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Could not read Apple Health.', error: true });
    } finally {
      setBusy(false);
    }
  };

  const sources = [...new Set(health.activities.map((a) => a.sourceName))];
  const { restingHr, vo2max, weightKg } = health.metrics;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Apple Health</Label>
        {health.connected ? <Badge text="connected" color={colors.green} bg={colors.greenSoft} /> : null}
      </Row>
      <Muted>
        Garmin, Strava, Apple Watch, Coros and Polar all share workouts with Apple Health. Vytali reads them on your phone and checks off
        your sessions automatically.
      </Muted>

      {!supported ? (
        <Muted style={{ color: colors.yellow }}>Available in the iPhone app.</Muted>
      ) : health.connected ? (
        <>
          {sources.length ? <Body>Syncing from: {sources.join(', ')}</Body> : null}
          {restingHr || vo2max || weightKg ? (
            <Muted>
              {[restingHr && `Resting HR ${restingHr}`, vo2max && `VO₂max ${vo2max}`, weightKg && `${weightKg} kg`].filter(Boolean).join(' · ')}
            </Muted>
          ) : null}
          {health.lastSync ? <Muted style={{ fontSize: 12 }}>Last sync {new Date(health.lastSync).toLocaleString()}</Muted> : null}
          <Button small variant="secondary" title="Sync now" onPress={() => run(sync)} disabled={busy} />
        </>
      ) : (
        <Button small title="Connect Apple Health" onPress={() => run(connect)} disabled={busy} />
      )}
      {msg ? <Muted style={{ color: msg.error ? colors.red : colors.green }}>{msg.text}</Muted> : null}

      <Divider />
      <Button small variant="ghost" title={showHow ? 'Hide setup steps' : 'Using Garmin or Strava? Set up sharing'} onPress={() => setShowHow((s) => !s)} />
      {showHow ? (
        <View style={{ gap: space.sm }}>
          {HOW_TO.map((h) => (
            <View key={h.app} style={{ gap: 2 }}>
              <Body style={{ fontWeight: '700' }}>{h.app}</Body>
              <Muted>{h.steps}</Muted>
            </View>
          ))}
          <Muted style={{ fontSize: 12 }}>Menu names can differ slightly between app versions.</Muted>
        </View>
      ) : null}
    </Card>
  );
}
