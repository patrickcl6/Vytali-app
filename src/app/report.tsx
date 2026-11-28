import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, formatDate, today } from '../engine/dates';
import type { AdjustmentType } from '../engine/types';
import { useStore } from '../state/store';
import { Body, Button, Card, Chip, Field, H1, Label, Muted, Row, Screen, Wrap } from '../ui/kit';
import { colors, space } from '../ui/theme';

type Kind = Exclude<AdjustmentType, 'missed'>;

const OPTIONS: { id: Kind; title: string; hint: string; icon: keyof typeof Ionicons.glyphMap; days: number[] }[] = [
  { id: 'fatigue', title: "I'm tired / sore", hint: 'Next sessions become easy and shorter', icon: 'battery-half', days: [2, 3, 5] },
  { id: 'busy', title: 'Busy few days', hint: 'Sessions shrink to 30 min so you keep the habit', icon: 'briefcase', days: [3, 5, 7] },
  { id: 'sick', title: "I'm sick", hint: 'Full rest, then a gentle return', icon: 'medkit', days: [2, 3, 5, 7] },
  { id: 'injury', title: 'Something hurts', hint: 'Running swaps to low-impact cross-training', icon: 'bandage', days: [5, 7, 14] },
];

export default function Report() {
  const { addAdjustment } = useStore();
  const [kind, setKind] = useState<Kind | null>(null);
  const [days, setDays] = useState(3);
  const [startTomorrow, setStartTomorrow] = useState(false);
  const [note, setNote] = useState('');
  const opt = OPTIONS.find((o) => o.id === kind);

  const save = () => {
    if (!kind) return;
    addAdjustment({ type: kind, date: startTomorrow ? addDays(today(), 1) : today(), days, note: note.trim() || undefined });
    router.back();
  };

  return (
    <Screen
      footer={
        <Row>
          <Button variant="secondary" title="Cancel" onPress={() => router.back()} style={{ flex: 1 }} />
          <Button title="Rebuild my plan" onPress={save} disabled={!kind} style={{ flex: 2 }} />
        </Row>
      }
    >
      <H1>What happened?</H1>
      <Muted>Tell us and the plan adjusts itself — no manual replanning.</Muted>

      <View style={{ gap: space.sm }}>
        {OPTIONS.map((o) => (
          <Pressable
            key={o.id}
            onPress={() => {
              setKind(o.id);
              setDays(o.days[1] ?? o.days[0]);
            }}
          >
            <Card style={kind === o.id ? { borderColor: colors.accent, backgroundColor: colors.accentSoft } : undefined}>
              <Row>
                <Ionicons name={o.icon} size={22} color={kind === o.id ? colors.accent : colors.muted} />
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: '700' }}>{o.title}</Body>
                  <Muted>{o.hint}</Muted>
                </View>
              </Row>
            </Card>
          </Pressable>
        ))}
      </View>

      {opt ? (
        <>
          <Label>Starting</Label>
          <Wrap>
            <Chip label={`Today (${formatDate(today())})`} selected={!startTomorrow} onPress={() => setStartTomorrow(false)} />
            <Chip label="Tomorrow" selected={startTomorrow} onPress={() => setStartTomorrow(true)} />
          </Wrap>
          <Label>For how long</Label>
          <Wrap>
            {opt.days.map((d) => (
              <Chip key={d} label={`${d} days`} selected={days === d} onPress={() => setDays(d)} />
            ))}
          </Wrap>
          <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. left calf tight" />
          {kind === 'injury' ? (
            <Muted style={{ color: colors.yellow }}>
              Sharp pain, swelling or pain that gets worse while training means stop and see a physio or doctor.
            </Muted>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
