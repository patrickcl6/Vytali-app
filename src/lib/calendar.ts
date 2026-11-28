import * as Calendar from 'expo-calendar';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { addDays } from '../engine/dates';
import type { Plan, Profile } from '../engine/types';
import type { CalendarState } from '../state/store';
import { planToICS } from './ics';
import { sessionStart } from './time';

export const SYNC_DAYS = 28;

export const calendarSupported = Platform.OS === 'ios' || Platform.OS === 'android';

async function pickCalendar(): Promise<Calendar.ExpoCalendar> {
  if (Platform.OS === 'ios') return Calendar.getDefaultCalendarSync();
  const cals = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  const writable = cals.filter((c) => c.allowsModifications);
  const pick = writable.find((c) => c.isPrimary) ?? writable[0];
  if (!pick) throw new Error('No writable calendar found on this device.');
  return pick;
}

/**
 * Pushes the next SYNC_DAYS of sessions into the phone's calendar.
 * Google Calendar works when the Google account is added to the phone.
 * Previously created Vytali events are removed first so recalibration stays in sync.
 */
export async function syncToDeviceCalendar(
  plan: Plan,
  profile: Profile,
  fromDate: string,
  prev: CalendarState,
): Promise<CalendarState> {
  const perm = await Calendar.requestCalendarPermissions();
  if (perm.status !== 'granted') throw new Error('Calendar access was not granted. You can enable it in Settings.');

  for (const id of Object.values(prev.eventIds)) {
    try {
      const ev = await Calendar.ExpoCalendarEvent.get(id);
      await ev.delete();
    } catch {
      // already deleted by the user — ignore
    }
  }

  const cal = await pickCalendar();
  const until = addDays(fromDate, SYNC_DAYS);
  const eventIds: Record<string, string> = {};
  for (const w of plan.weeks)
    for (const s of w.sessions) {
      if (s.date < fromDate || s.date > until) continue;
      const start = sessionStart(s, profile);
      const ev = await cal.createEvent({
        title: `Vytali · ${s.title}`,
        startDate: start,
        endDate: new Date(start.getTime() + s.minutes * 60000),
        notes: [s.description, s.fuel].filter(Boolean).join('\n\n'),
        alarms: [{ relativeOffset: -30 }],
      });
      eventIds[s.id] = ev.id;
    }

  return { enabled: true, calendarId: cal.id, eventIds, lastSync: new Date().toISOString() };
}

export async function removeFromDeviceCalendar(prev: CalendarState): Promise<CalendarState> {
  for (const id of Object.values(prev.eventIds)) {
    try {
      const ev = await Calendar.ExpoCalendarEvent.get(id);
      await ev.delete();
    } catch {}
  }
  return { enabled: false, eventIds: {} };
}

/** Exports the full plan as an .ics file (import into Google Calendar, Outlook, Apple Calendar). */
export async function exportICS(plan: Plan, profile: Profile, fromDate: string): Promise<void> {
  const ics = planToICS(plan, profile, fromDate);
  if (Platform.OS === 'web') {
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vytali-training.ics';
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, 'vytali-training.ics');
  if (file.exists) file.delete();
  file.create();
  file.write(ics);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'public.calendar-event', dialogTitle: 'Add Vytali plan to calendar' });
}
