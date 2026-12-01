import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, dayShort, diffDays, formatDate, parseISODate, today, toISODate } from '../engine/dates';
import { gearForRace } from '../engine/gear';
import { RACE_LIST, RACES } from '../engine/races';
import type { Level, Profile, RaceId, TimeOfDay, Weekday } from '../engine/types';
import { fitnessFromActivities } from '../engine/activities';
import { formatDuration } from '../engine/paces';
import { useAuth } from '../state/auth';
import { useStore } from '../state/store';
import { useHealthSync, type HealthSnapshot } from '../state/useHealthSync';
import { Body, Button, Card, Chip, Field, H1, H2, Label, Muted, Progress, Row, Screen, Wrap } from '../ui/kit';
import { colors, space } from '../ui/theme';

const STEPS = ['Race', 'Fitness', 'Schedule', 'Budget'] as const;

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Beginner', hint: 'New or returning to training' },
  { id: 'intermediate', label: 'Intermediate', hint: 'Training regularly, done a race or two' },
  { id: 'advanced', label: 'Advanced', hint: 'Structured training, chasing times' },
];

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'evening', label: 'Evening' },
];

const RESULT_DISTANCES = [
  { km: 5, label: '5K' },
  { km: 10, label: '10K' },
  { km: 21.0975, label: 'Half marathon' },
  { km: 42.195, label: 'Marathon' },
];

/** "25:30" → 25.5, "1:52:10" → 112.17 */
function parseTime(t: string): number | undefined {
  const parts = t.trim().split(':').map(Number);
  if (parts.length < 2 || parts.length > 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  const [h, m, sec] = parts.length === 3 ? parts : [0, parts[0], parts[1]];
  if (sec >= 60 || (parts.length === 3 && m >= 60)) return undefined;
  const minutes = h * 60 + m + sec / 60;
  return minutes > 5 ? minutes : undefined;
}

const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

function isValidDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISODate(parseISODate(s)) === s;
}

export default function Onboarding() {
  const { profile, setProfile, health } = useStore();
  const healthSync = useHealthSync();
  const auth = useAuth();
  const [healthMsg, setHealthMsg] = useState<string | null>(null);
  const editing = !!profile;
  const [step, setStep] = useState(0);

  const [name, setName] = useState(profile?.name ?? '');
  const [race, setRace] = useState<RaceId>(profile?.race ?? 'half');
  const [raceName, setRaceName] = useState(profile?.raceName ?? '');
  const [raceDate, setRaceDate] = useState(profile?.raceDate ?? addDays(today(), 7 * 14));
  const [level, setLevel] = useState<Level>(profile?.level ?? 'beginner');
  const [weeklyHours, setWeeklyHours] = useState(String(profile?.currentWeeklyHours ?? 2));
  const [longest, setLongest] = useState(String(profile?.longestRecentMinutes ?? 45));
  const [height, setHeight] = useState(profile?.heightCm ? String(profile.heightCm) : '');
  const [weight, setWeight] = useState(profile?.weightKg ? String(profile.weightKg) : '');
  const [bodyFat, setBodyFat] = useState(profile?.bodyFatPct ? String(profile.bodyFatPct) : '');
  const [raceKm, setRaceKm] = useState<number | null>(profile?.recentRace?.distanceKm ?? null);
  const [raceTime, setRaceTime] = useState(profile?.recentRace ? formatDuration(profile.recentRace.minutes) : '');
  const [days, setDays] = useState<Weekday[]>(profile?.availableDays ?? [1, 3, 5, 6]);
  const [time, setTime] = useState<TimeOfDay>(profile?.preferredTime ?? 'morning');
  const [weekdayMax, setWeekdayMax] = useState(String(profile?.weekdayMaxMinutes ?? 60));
  const [weekendMax, setWeekendMax] = useState(String(profile?.weekendMaxMinutes ?? 120));
  const [budget, setBudget] = useState(String(profile?.budget ?? 150));
  const [owned, setOwned] = useState<string[]>(profile?.ownedGear ?? []);

  const applyHealth = (snap: HealthSnapshot) => {
    const f = fitnessFromActivities(snap.activities, today());
    if (f) {
      setWeeklyHours(String(f.weeklyHours));
      setLongest(String(f.longestMinutes));
    }
    if (snap.metrics.weightKg) setWeight(String(snap.metrics.weightKg));
    return f;
  };

  const dateOk = isValidDate(raceDate) && diffDays(raceDate, today()) > 0;
  const weeksOut = dateOk ? Math.floor(diffDays(raceDate, today()) / 7) : 0;
  const gearOptions = useMemo(() => gearForRace(race).filter((g) => g.tiers.some((t) => t.price > 0)), [race]);

  const canNext = [
    dateOk,
    num(weeklyHours) !== undefined && num(longest) !== undefined,
    days.length >= 1 && (num(weekdayMax) ?? 0) >= 20 && (num(weekendMax) ?? 0) >= 20,
    num(budget) !== undefined,
  ][step];

  const toggleDay = (d: Weekday) =>
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort() as Weekday[]));

  const finish = () => {
    const raceChanged = !profile || profile.race !== race || profile.raceDate !== raceDate;
    const p: Profile = {
      name: name.trim(),
      race,
      raceName: raceName.trim() || undefined,
      raceDate,
      planStart: raceChanged ? today() : profile!.planStart,
      level,
      currentWeeklyHours: num(weeklyHours) ?? 0,
      longestRecentMinutes: num(longest) ?? 30,
      availableDays: days,
      preferredTime: time,
      weekdayMaxMinutes: num(weekdayMax) ?? 60,
      weekendMaxMinutes: num(weekendMax) ?? 120,
      budget: num(budget) ?? 0,
      ownedGear: owned.filter((id) => gearOptions.some((g) => g.id === id)),
      heightCm: num(height),
      weightKg: num(weight),
      bodyFatPct: num(bodyFat),
      recentRace: raceKm && parseTime(raceTime) ? { distanceKm: raceKm, minutes: parseTime(raceTime)! } : undefined,
    };
    setProfile(p);
    router.replace(!editing && auth.enabled && !auth.session ? '/save-plan' : '/today');
  };

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : finish());

  return (
    <Screen
      footer={
        <Row>
          {step > 0 ? <Button variant="secondary" title="Back" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
          {step === 0 && editing ? <Button variant="secondary" title="Cancel" onPress={() => router.back()} style={{ flex: 1 }} /> : null}
          <Button
            title={step === STEPS.length - 1 ? (editing ? 'Update my plan' : 'Build my plan') : 'Continue'}
            onPress={next}
            disabled={!canNext}
            style={{ flex: 2 }}
          />
        </Row>
      }
    >
      <View style={{ gap: space.sm }}>
        <Label style={{ color: colors.accent }}>VYTALI · {STEPS[step]}</Label>
        <Progress value={(step + 1) / STEPS.length} />
      </View>

      {step === 0 && (
        <>
          <H1>{editing ? 'Your race' : 'Your race,\nmanaged.'}</H1>
          <Muted>Pick your goal race. Everything — training, calendar, fuel and gear — works backwards from race day.</Muted>
          {!editing ? <Field label="Your first name" value={name} onChangeText={setName} placeholder="Alex" autoCapitalize="words" /> : null}
          <Label>Race</Label>
          <Wrap>
            {RACE_LIST.map((r) => (
              <Chip key={r.id} label={r.label} selected={race === r.id} onPress={() => setRace(r.id)} />
            ))}
          </Wrap>
          <Muted>{RACES[race].distance}</Muted>
          <Field label="Race name (optional)" value={raceName} onChangeText={setRaceName} placeholder="e.g. Richmond Half Marathon" />
          <Field
            label="Race date"
            value={raceDate}
            onChangeText={setRaceDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            hint={dateOk ? `${formatDate(raceDate)} — ${weeksOut} weeks from now` : 'Enter a future date as YYYY-MM-DD'}
          />
          <Wrap>
            {[8, 12, 16, 20].map((w) => (
              <Chip key={w} label={`In ${w} weeks`} onPress={() => setRaceDate(addDays(today(), w * 7))} selected={weeksOut === w} />
            ))}
          </Wrap>
        </>
      )}

      {step === 1 && (
        <>
          <H1>Where you are now</H1>
          <Muted>Be honest — the plan starts from here so you build up without getting hurt.</Muted>
          <Label>Experience</Label>
          <View style={{ gap: space.sm }}>
            {LEVELS.map((l) => (
              <Pressable key={l.id} onPress={() => setLevel(l.id)} accessibilityRole="button" accessibilityState={{ selected: level === l.id }}>
                <Card style={level === l.id ? { borderColor: colors.accent, backgroundColor: colors.accentSoft } : undefined}>
                  <Body style={{ fontWeight: '700', color: level === l.id ? colors.accent : colors.text }}>{l.label}</Body>
                  <Muted>{l.hint}</Muted>
                </Card>
              </Pressable>
            ))}
          </View>
          {healthSync.supported ? (
            <Card>
              <Body style={{ fontWeight: '700' }}>Fill this from your real training</Body>
              <Muted>Reads your last 4 weeks from Apple Health — including Garmin, Strava and Apple Watch workouts.</Muted>
              <Button
                small
                title={health.connected ? 'Refresh from Apple Health' : 'Connect Apple Health'}
                onPress={async () => {
                  try {
                    const snap = await (health.connected ? healthSync.sync() : healthSync.connect());
                    const f = applyHealth(snap);
                    setHealthMsg(
                      f
                        ? `Filled from ${f.sources.join(', ')} — check the values below.`
                        : 'Connected, but no workouts in the last 4 weeks. Enter your values below.',
                    );
                  } catch (e) {
                    setHealthMsg(e instanceof Error ? e.message : 'Could not read Apple Health.');
                  }
                }}
              />
              {healthMsg ? <Muted style={{ color: colors.green }}>{healthMsg}</Muted> : null}
            </Card>
          ) : null}
          <Field label="Training per week right now" value={weeklyHours} onChangeText={setWeeklyHours} keyboardType="decimal-pad" suffix="hours" />
          <Field label="Longest session in the last month" value={longest} onChangeText={setLongest} keyboardType="number-pad" suffix="min" />
          <H2>Recent race (optional)</H2>
          <Muted>The most accurate way to set your paces and predict your finish time.</Muted>
          <Wrap>
            {RESULT_DISTANCES.map((d) => (
              <Chip key={d.km} label={d.label} selected={raceKm === d.km} onPress={() => setRaceKm(raceKm === d.km ? null : d.km)} />
            ))}
          </Wrap>
          {raceKm ? (
            <Field
              label="Finish time"
              value={raceTime}
              onChangeText={setRaceTime}
              placeholder={raceKm >= 21 ? 'h:mm:ss' : 'mm:ss'}
              keyboardType="numbers-and-punctuation"
              hint={raceTime && !parseTime(raceTime) ? 'Use mm:ss or h:mm:ss' : undefined}
            />
          ) : null}
          <H2>Body (optional)</H2>
          <Muted>Used to size your fuel plan. Stored only on your phone.</Muted>
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Height" value={height} onChangeText={setHeight} keyboardType="number-pad" suffix="cm" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Weight" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" />
            </View>
          </Row>
          <Field label="Body fat" value={bodyFat} onChangeText={setBodyFat} keyboardType="decimal-pad" suffix="%" />
        </>
      )}

      {step === 2 && (
        <>
          <H1>When can you train?</H1>
          <Muted>We only schedule sessions on the days you pick and inside the time you have.</Muted>
          <Label>Training days</Label>
          <Wrap>
            {([0, 1, 2, 3, 4, 5, 6] as Weekday[]).map((d) => (
              <Chip key={d} label={dayShort(d)} selected={days.includes(d)} onPress={() => toggleDay(d)} style={{ minWidth: 58, alignItems: 'center' }} />
            ))}
          </Wrap>
          <Muted>{days.length} days a week</Muted>
          <Label>Preferred time</Label>
          <Wrap>
            {TIMES.map((t) => (
              <Chip key={t.id} label={t.label} selected={time === t.id} onPress={() => setTime(t.id)} />
            ))}
          </Wrap>
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Max on weekdays" value={weekdayMax} onChangeText={setWeekdayMax} keyboardType="number-pad" suffix="min" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Max on weekends" value={weekendMax} onChangeText={setWeekendMax} keyboardType="number-pad" suffix="min" />
            </View>
          </Row>
        </>
      )}

      {step === 3 && (
        <>
          <H1>Your budget</H1>
          <Muted>
            Total you want to spend on gear and fuel until race day. We recommend only what your goal needs — never the premium upsell.
          </Muted>
          <Field label="Budget" value={budget} onChangeText={setBudget} keyboardType="number-pad" suffix="USD" />
          <Wrap>
            {[50, 100, 200, 500].map((b) => (
              <Chip key={b} label={`$${b}`} selected={num(budget) === b} onPress={() => setBudget(String(b))} />
            ))}
          </Wrap>
          <Label>Already have</Label>
          <Wrap>
            {gearOptions.map((g) => (
              <Chip
                key={g.id}
                label={g.name}
                selected={owned.includes(g.id)}
                onPress={() => setOwned((o) => (o.includes(g.id) ? o.filter((x) => x !== g.id) : [...o, g.id]))}
              />
            ))}
          </Wrap>
        </>
      )}
    </Screen>
  );
}
