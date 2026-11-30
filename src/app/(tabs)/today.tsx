import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { addDays, diffDays, formatDate, formatMinutes, today } from '../../engine/dates';
import { formatDuration } from '../../engine/paces';
import { weekOf } from '../../engine/plan';
import { RACES } from '../../engine/races';
import { useStore } from '../../state/store';
import { Badge, Body, Button, Card, H1, H2, Label, Muted, Progress, Row, Screen } from '../../ui/kit';
import { SessionCard } from '../../ui/SessionCard';
import { colors, space } from '../../ui/theme';

const PHASE_LABEL = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper', race: 'Race week' } as const;

export default function Today() {
  const { profile, plan, paces, status: log, matched, setStatus, clearStatus } = useStore();
  if (!profile || !plan) return <Screen><Muted>Loading…</Muted></Screen>;

  const t = today();
  const spec = RACES[profile.race];
  const daysToRace = diffDays(profile.raceDate, t);
  const all = plan.weeks.flatMap((w) => w.sessions);
  const todays = all.filter((s) => s.date === t);
  const upcoming = all.filter((s) => s.date > t).slice(0, 4);
  const catchUp = all.filter((s) => s.date < t && s.date >= addDays(t, -7) && !log[s.id]).slice(-3);
  const week = weekOf(plan, t);
  const weekPlanned = week?.sessions.reduce((sum, s) => sum + s.minutes, 0) ?? 0;
  const weekDone = week?.sessions.filter((s) => log[s.id] === 'done').reduce((sum, s) => sum + s.minutes, 0) ?? 0;

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Label style={{ color: colors.accent }}>VYTALI</Label>
        <H1>{profile.name ? `Hi ${profile.name}` : 'Today'}</H1>
        <Muted>{formatDate(t)}</Muted>
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Muted>{profile.raceName || spec.label}</Muted>
            <H2>
              {daysToRace > 0 ? `${daysToRace} days to go` : daysToRace === 0 ? 'Race day! 🏁' : 'Race done'}
            </H2>
          </View>
          {week ? <Badge text={PHASE_LABEL[week.phase] + (week.deload ? ' · recovery' : '')} /> : null}
        </Row>
        {paces?.predictedRunMinutes ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Muted>{spec.sport === 'tri' ? 'Predicted run leg' : 'Predicted finish'}</Muted>
            <Body style={{ fontWeight: '700' }}>
              {formatDuration(paces.predictedRunMinutes)}
              <Muted style={{ fontSize: 12 }}>{paces.source === 'race' ? '  from your race result' : '  from your recent runs'}</Muted>
            </Body>
          </Row>
        ) : null}
        {week ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted>This week</Muted>
              <Muted>
                {formatMinutes(weekDone)} / {formatMinutes(weekPlanned)}
              </Muted>
            </Row>
            <Progress value={weekPlanned ? weekDone / weekPlanned : 0} color={colors.green} />
          </>
        ) : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <Label>Today</Label>
        {todays.length ? (
          todays.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              activity={matched[s.id]}
              status={log[s.id]}
              defaultOpen
              onStatus={(st) => setStatus(s, st)}
              onClear={() => clearStatus(s.id)}
            />
          ))
        ) : (
          <Card>
            <Body style={{ fontWeight: '700' }}>Rest day</Body>
            <Muted>Recovery is where the fitness happens. Walk, stretch, sleep well.</Muted>
          </Card>
        )}
      </View>

      <Button variant="ghost" title="Something came up? Adjust my plan" onPress={() => router.push('/report')} />

      {catchUp.length ? (
        <View style={{ gap: space.sm }}>
          <Label>Did you do these?</Label>
          <Muted>Log them so your plan can adapt.</Muted>
          {catchUp.map((s) => (
            <SessionCard key={s.id} session={s} activity={matched[s.id]} showDate onStatus={(st) => setStatus(s, st)} onClear={() => clearStatus(s.id)} />
          ))}
        </View>
      ) : null}

      {upcoming.length ? (
        <View style={{ gap: space.sm }}>
          <Label>Up next</Label>
          {upcoming.map((s) => (
            <SessionCard key={s.id} session={s} activity={matched[s.id]} showDate status={log[s.id]} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
