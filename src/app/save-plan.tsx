import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';

import { useStore } from '../state/store';
import { Body, Card, H1, Label, Muted, Row, Screen } from '../ui/kit';
import { SignInForm } from '../ui/SignInForm';
import { colors, space } from '../ui/theme';

const POINTS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'cloud-done', text: 'Your plan and every change are backed up' },
  { icon: 'phone-portrait', text: 'Get it back on a new phone in seconds' },
  { icon: 'lock-closed', text: 'Health data never leaves your phone' },
];

/** Strong (but skippable) sign-in prompt shown right after the plan is built. */
export default function SavePlan() {
  const { plan } = useStore();
  const weeks = plan?.weeks.length ?? 0;
  const goToday = () => router.replace('/today');

  return (
    <Screen>
      <View style={{ gap: space.sm }}>
        <Label style={{ color: colors.accent }}>VYTALI · PLAN READY</Label>
        <H1>Save your plan</H1>
        <Muted>{weeks ? `Your ${weeks}-week plan is built. ` : ''}Create a free account so you never lose it.</Muted>
      </View>

      <Card>
        {POINTS.map((p) => (
          <Row key={p.text}>
            <Ionicons name={p.icon} size={20} color={colors.accent} />
            <Body style={{ flex: 1 }}>{p.text}</Body>
          </Row>
        ))}
      </Card>

      <SignInForm onDone={goToday} />

      <Pressable onPress={goToday} accessibilityRole="button" style={{ alignItems: 'center', padding: space.md }}>
        <Muted>Not now</Muted>
      </Pressable>
    </Screen>
  );
}
