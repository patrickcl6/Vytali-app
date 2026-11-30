import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { paceLabel, type Activity } from '../engine/activities';
import { formatDate, formatMinutes } from '../engine/dates';
import type { Discipline, Session, SessionStatus } from '../engine/types';
import { Badge, Body, Button, Muted, Row } from './kit';
import { colors, intensityColor, radius, space } from './theme';

const ICON: Record<Discipline, keyof typeof Ionicons.glyphMap> = {
  run: 'walk',
  bike: 'bicycle',
  swim: 'water',
  strength: 'barbell',
  mixed: 'flash',
  mobility: 'body',
};

export function SessionCard({
  session,
  status,
  showDate,
  defaultOpen,
  onStatus,
  onClear,
  activity,
}: {
  session: Session;
  activity?: Activity;
  status?: SessionStatus;
  showDate?: boolean;
  defaultOpen?: boolean;
  onStatus?: (s: SessionStatus) => void;
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const color = session.kind === 'race' ? colors.accent : intensityColor[session.intensity];

  return (
    <Pressable onPress={() => setOpen((o) => !o)} style={[styles.card, status === 'done' && { opacity: 0.6 }]}>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
          <Ionicons name={session.kind === 'race' ? 'flag' : ICON[session.discipline]} size={20} color={color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {showDate ? <Muted style={{ fontSize: 12 }}>{formatDate(session.date)}</Muted> : null}
          <Body style={{ fontWeight: '700', fontSize: 16 }}>{session.title}</Body>
          <Row style={{ gap: 6 }}>
            <Muted>{formatMinutes(session.minutes)}</Muted>
            <Muted>·</Muted>
            <Muted style={{ color }}>{session.intensity}</Muted>
            {session.key ? <Badge text="key" /> : null}
          </Row>
          {session.target ? <Muted style={{ color: colors.accent, fontWeight: '600' }}>{session.target}</Muted> : null}
        </View>
        {status === 'done' ? <Ionicons name="checkmark-circle" size={24} color={colors.green} /> : null}
        {status === 'missed' ? <Ionicons name="close-circle" size={24} color={colors.red} /> : null}
      </Row>

      {session.adjusted ? (
        <Row style={styles.adjusted}>
          <Ionicons name="sync" size={14} color={colors.yellow} />
          <Muted style={{ color: colors.yellow, fontSize: 13, flex: 1 }}>{session.adjusted}</Muted>
        </Row>
      ) : null}

      {activity ? (
        <Row style={styles.done}>
          <Ionicons name="pulse" size={14} color={colors.green} />
          <Muted style={{ color: colors.green, fontSize: 13, flex: 1 }}>
            {[
              `From ${activity.sourceName}`,
              formatMinutes(activity.minutes),
              activity.distanceKm ? `${activity.distanceKm.toFixed(1)} km` : undefined,
              paceLabel(activity),
              activity.avgHr ? `${activity.avgHr} bpm` : undefined,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Muted>
        </Row>
      ) : null}

      {open ? (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <Body>{session.description}</Body>
          {session.fuel ? (
            <Row style={{ alignItems: 'flex-start' }}>
              <Ionicons name="nutrition" size={16} color={colors.accent} style={{ marginTop: 2 }} />
              <Muted style={{ flex: 1 }}>{session.fuel}</Muted>
            </Row>
          ) : null}
          {onStatus && !activity ? (
            status ? (
              <Button small variant="ghost" title="Undo" onPress={() => onClear?.()} />
            ) : (
              <Row>
                <Button small title="Done" onPress={() => onStatus('done')} style={{ flex: 1 }} />
                {session.kind !== 'race' ? (
                  <Button small variant="secondary" title="Missed it" onPress={() => onStatus('missed')} style={{ flex: 1 }} />
                ) : null}
              </Row>
            )
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: space.xs,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  done: { marginTop: space.xs, backgroundColor: colors.greenSoft, borderRadius: radius.sm, padding: space.sm },
  adjusted: { marginTop: space.xs, backgroundColor: colors.yellowSoft, borderRadius: radius.sm, padding: space.sm },
});
