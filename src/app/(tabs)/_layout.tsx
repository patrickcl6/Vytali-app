import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useRef } from 'react';

import { today } from '../../engine/dates';
import { calendarSupported, syncToDeviceCalendar } from '../../lib/calendar';
import { useStore } from '../../state/store';
import { useHealthAutoSync } from '../../state/useHealthSync';
import { colors } from '../../ui/theme';

/** Keeps the phone calendar in sync whenever the plan is recalibrated. */
function useCalendarAutoSync() {
  const { plan, profile, calendar, setCalendar } = useStore();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!calendarSupported || !calendar.enabled || !plan || !profile) return;
    const t = setTimeout(() => {
      syncToDeviceCalendar(plan, profile, today(), calendar).then(setCalendar).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);
}

export default function TabsLayout() {
  const { hydrated, profile } = useStore();
  useCalendarAutoSync();
  useHealthAutoSync();
  if (hydrated && !profile) return <Redirect href="/onboarding" />;

  const icon = (name: keyof typeof Ionicons.glyphMap) =>
    function TabIcon({ color, size }: { color: unknown; size: number }) {
      return <Ionicons name={name} color={color as string} size={size} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: icon('flash') }} />
      <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="gear" options={{ title: 'Fuel & Gear', tabBarIcon: icon('bag-handle') }} />
      <Tabs.Screen name="profile" options={{ title: 'You', tabBarIcon: icon('person-circle') }} />
    </Tabs>
  );
}
