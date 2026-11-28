import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { formatDate, formatMinutes, mondayOf, today } from '../../engine/dates';
import { useStore } from '../../state/store';
import { Badge, Body, Card, H1, Label, Muted, Row, Screen } from '../../ui/kit';
import { SessionCard } from '../../ui/SessionCard';
import { colors, space } from '../../ui/theme';

const PHASE_COLOR = {
  base: colors.green,
  build: colors.yellow,
  peak: colors.accent,
  taper: '#64D2FF',
  race: colors.accent,
} as const;

export default function PlanScreen() {
  const { plan, status: log, matched, setStatus, clearStatus } = useStore();
  const thisMonday = mondayOf(today());
  const [open, setOpen] = useState<string | null>(thisMonday);
  const [showPast, setShowPast] = useState(false);
  if (!plan) return <Screen><Muted>Loading…</Muted></Screen>;

  const weeks = plan.weeks.filter((w) => showPast || w.start >= thisMonday);
  const pastCount = plan.weeks.length - plan.weeks.filter((w) => w.start >= thisMonday).length;

  return (
    <Screen>
      <H1>Your plan</H1>
      <Muted>
        {plan.weeks.length} weeks to race day. Tap a week to see the sessions. Every change you report rebuilds what is ahead.
      </Muted>

      {plan.notes.map((n) => (
        <Card key={n} style={{ backgroundColor: colors.yellowSoft, borderColor: colors.yellow }}>
          <Body style={{ color: colors.yellow }}>{n}</Body>
        </Card>
      ))}

      {pastCount > 0 ? (
        <Pressable onPress={() => setShowPast((s) => !s)}>
          <Muted style={{ color: colors.accent }}>{showPast ? 'Hide past weeks' : `Show ${pastCount} past week${pastCount > 1 ? 's' : ''}`}</Muted>
        </Pressable>
      ) : null}

      {weeks.map((w) => {
        const minutes = w.sessions.reduce((s, x) => s + x.minutes, 0);
        const done = w.sessions.filter((s) => log[s.id] === 'done').length;
        const isOpen = open === w.start;
        const current = w.start === thisMonday;
        return (
          <View key={w.start} style={{ gap: space.sm }}>
            <Pressable onPress={() => setOpen(isOpen ? null : w.start)}>
              <Card style={current ? { borderColor: colors.accent } : undefined}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ gap: 2 }}>
                    <Label>
                      Week {w.index + 1}
                      {current ? ' · now' : ''}
                    </Label>
                    <Body style={{ fontWeight: '700' }}>{formatDate(w.start)}</Body>
                  </View>
                  <Row>
                    <Badge
                      text={w.deload ? 'recovery' : w.phase}
                      color={PHASE_COLOR[w.phase]}
                      bg={`${PHASE_COLOR[w.phase]}22`}
                    />
                    <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={18} />
                  </Row>
                </Row>
                <Muted>
                  {w.sessions.length} sessions · {formatMinutes(minutes)}
                  {done ? ` · ${done} done` : ''}
                </Muted>
              </Card>
            </Pressable>
            {isOpen
              ? w.sessions.map((s) => (
                  <SessionCard
                    key={s.id}
                    session={s}
              activity={matched[s.id]}
                    showDate
                    status={log[s.id]}
                    onStatus={s.date <= today() ? (st) => setStatus(s, st) : undefined}
                    onClear={() => clearStatus(s.id)}
                  />
                ))
              : null}
          </View>
        );
      })}
    </Screen>
  );
}
