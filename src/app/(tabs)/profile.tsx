import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { dayShort, formatDate, today } from '../../engine/dates';
import { RACES } from '../../engine/races';
import { calendarSupported, exportICS, removeFromDeviceCalendar, SYNC_DAYS, syncToDeviceCalendar } from '../../lib/calendar';
import { useStore } from '../../state/store';
import { AccountCard } from '../../ui/AccountCard';
import { HealthCard } from '../../ui/HealthCard';
import { Badge, Body, Button, Card, Divider, H1, Label, Muted, Row, Screen } from '../../ui/kit';
import { colors, space } from '../../ui/theme';

export default function ProfileScreen() {
  const { profile, plan, calendar, setCalendar, adjustments, reset } = useStore();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!profile || !plan) return <Screen><Muted>Loading…</Muted></Screen>;

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      setMsg({ text: await fn() });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Something went wrong.', error: true });
    } finally {
      setBusy(false);
    }
  };

  const sync = () =>
    run(async () => {
      const next = await syncToDeviceCalendar(plan, profile, today(), calendar);
      setCalendar(next);
      return `Added ${Object.keys(next.eventIds).length} sessions to your calendar. It updates automatically when your plan changes.`;
    });

  const unsync = () =>
    run(async () => {
      setCalendar(await removeFromDeviceCalendar(calendar));
      return 'Removed Vytali sessions from your calendar.';
    });

  const ics = () =>
    run(async () => {
      await exportICS(plan, profile, today());
      return 'Calendar file ready. Open it to import into Google Calendar, Outlook or Apple Calendar.';
    });

  const spec = RACES[profile.race];
  const recent = [...adjustments].filter((a) => a.type !== 'missed').slice(-5).reverse();

  return (
    <Screen>
      <H1>{profile.name || 'You'}</H1>

      <Card>
        <Label>Goal</Label>
        <Body style={{ fontWeight: '700' }}>{profile.raceName || spec.label}</Body>
        <Muted>
          {spec.distance} · {formatDate(profile.raceDate)}
        </Muted>
        <Divider />
        <Muted>
          {profile.level} · {profile.currentWeeklyHours} h/week now · trains {profile.availableDays.map(dayShort).join(', ')} ({profile.preferredTime})
        </Muted>
        <Muted>Budget ${profile.budget}</Muted>
        <Button small variant="secondary" title="Edit goal, schedule or budget" onPress={() => router.push('/onboarding')} />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Calendar</Label>
          {calendar.enabled ? <Badge text="synced" color={colors.green} bg={colors.greenSoft} /> : null}
        </Row>
        {calendarSupported ? (
          <>
            <Muted>
              Puts the next {SYNC_DAYS / 7} weeks of sessions in your phone&apos;s calendar at your preferred time, with a reminder 30 min before.
              Shows up in Google Calendar if your Google account is on this phone.
            </Muted>
            {calendar.lastSync ? <Muted style={{ fontSize: 12 }}>Last synced {new Date(calendar.lastSync).toLocaleString()}</Muted> : null}
            <Button small title={calendar.enabled ? 'Sync now' : 'Add sessions to my calendar'} onPress={sync} disabled={busy} />
            {calendar.enabled ? <Button small variant="ghost" title="Remove from calendar" onPress={unsync} disabled={busy} /> : null}
          </>
        ) : (
          <Muted>Download your full plan as a calendar file and import it into Google Calendar or any calendar app.</Muted>
        )}
        <Button small variant="secondary" title="Export full plan (.ics)" onPress={ics} disabled={busy} />
        {msg ? <Muted style={{ color: msg.error ? colors.red : colors.green }}>{msg.text}</Muted> : null}
      </Card>

      <HealthCard />

      <AccountCard />


      {recent.length ? (
        <Card>
          <Label>Recent changes</Label>
          {recent.map((a) => (
            <Muted key={a.id}>
              • {formatDate(a.date)}: {a.type}
              {a.days ? ` (${a.days} days)` : ''}
              {a.note ? ` — ${a.note}` : ''}
            </Muted>
          ))}
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        {confirmReset ? (
          <>
            <Muted>This deletes your plan and history on this device.</Muted>
            <Row>
              <Button small variant="secondary" title="Cancel" onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
              <Button
                small
                variant="danger"
                title="Delete everything"
                style={{ flex: 1 }}
                onPress={async () => {
                  if (calendar.enabled) await removeFromDeviceCalendar(calendar).catch(() => {});
                  reset();
                  router.replace('/onboarding');
                }}
              />
            </Row>
          </>
        ) : (
          <Button small variant="ghost" title="Start over" onPress={() => setConfirmReset(true)} />
        )}
      </View>
    </Screen>
  );
}
