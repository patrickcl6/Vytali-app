import { addDays, diffDays, formatDate, mondayOf, weekdayOf } from './dates';
import { sessionFuel } from './fuel';
import { MAX_SESSIONS, RACES, type RaceSpec, type Sport } from './races';
import type {
  Adjustment,
  Discipline,
  Intensity,
  Phase,
  Plan,
  Profile,
  Session,
  SessionKind,
  Week,
} from './types';

interface Slot {
  kind: SessionKind;
  weight: number;
}

const SLOTS: Record<Sport, Slot[]> = {
  run: [
    { kind: 'long', weight: 0.3 },
    { kind: 'quality', weight: 0.18 },
    { kind: 'easy', weight: 0.17 },
    { kind: 'easy', weight: 0.15 },
    { kind: 'strength', weight: 0.1 },
    { kind: 'easy', weight: 0.12 },
  ],
  tri: [
    { kind: 'bike_long', weight: 0.26 },
    { kind: 'long', weight: 0.18 },
    { kind: 'swim', weight: 0.13 },
    { kind: 'bike_quality', weight: 0.14 },
    { kind: 'quality', weight: 0.11 },
    { kind: 'swim', weight: 0.1 },
  ],
  hyrox: [
    { kind: 'long', weight: 0.22 },
    { kind: 'hyrox_sim', weight: 0.22 },
    { kind: 'quality', weight: 0.16 },
    { kind: 'strength', weight: 0.16 },
    { kind: 'easy', weight: 0.12 },
    { kind: 'cross', weight: 0.12 },
  ],
};

const HARD_KINDS: SessionKind[] = ['long', 'quality', 'bike_long', 'bike_quality', 'hyrox_sim', 'brick'];

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

function dayCap(p: Profile, weekday: number): number {
  return weekday >= 5 ? p.weekendMaxMinutes : p.weekdayMaxMinutes;
}

function circDist(a: number, b: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, 7 - d);
}

/** Assigns each slot to a weekday. Returns weekday per slot index. */
function assignDays(slots: Slot[], days: number[], sport: Sport): number[] {
  const free = [...days].sort((a, b) => a - b);
  const result: number[] = new Array(slots.length).fill(-1);
  const hardDays: number[] = [];

  const take = (d: number) => free.splice(free.indexOf(d), 1);

  // Long session(s) go on the weekend when possible.
  const longIdx = slots.findIndex((s) => s.kind === (sport === 'tri' ? 'bike_long' : 'long'));
  const longDay = free.includes(5) ? 5 : free.includes(6) ? 6 : free[free.length - 1];
  result[longIdx] = longDay;
  hardDays.push(longDay);
  take(longDay);

  if (sport === 'tri') {
    const runIdx = slots.findIndex((s) => s.kind === 'long');
    if (runIdx >= 0 && free.length) {
      const d = free.includes(6) ? 6 : free.includes(5) ? 5 : free[free.length - 1];
      result[runIdx] = d;
      hardDays.push(d);
      take(d);
    }
  }

  slots.forEach((slot, i) => {
    if (result[i] !== -1 || !free.length) return;
    let pick = free[0];
    if (HARD_KINDS.includes(slot.kind)) {
      let best = -1;
      for (const d of free) {
        const score = Math.min(...hardDays.map((h) => circDist(d, h)));
        if (score > best) {
          best = score;
          pick = d;
        }
      }
      hardDays.push(pick);
    }
    result[i] = pick;
    take(pick);
  });
  return result;
}

function phaseFor(i: number, buildWeeks: number): Phase {
  const r = buildWeeks <= 1 ? 1 : i / (buildWeeks - 1);
  if (r < 0.4) return 'base';
  if (r < 0.8) return 'build';
  return 'peak';
}

interface Describe {
  title: string;
  description: string;
  discipline: Discipline;
  intensity: Intensity;
}

function describe(kind: SessionKind, phase: Phase, spec: RaceSpec, weekIndex: number): Describe {
  const shortRace = spec.id === '5k' || spec.id === '10k';
  switch (kind) {
    case 'long':
      return {
        title: 'Long run',
        discipline: 'run',
        intensity: 'easy',
        description:
          phase === 'peak' && !shortRace && spec.sport === 'run'
            ? 'Conversational pace, then finish the last 20 min at goal race pace.'
            : 'Steady, conversational pace (Zone 2). You should be able to talk in full sentences.',
      };
    case 'quality':
      if (phase === 'base' || phase === 'taper' || phase === 'race')
        return {
          title: phase === 'base' ? 'Easy run + strides' : 'Sharpener',
          discipline: 'run',
          intensity: 'moderate',
          description:
            'Easy running with 6 × 20 s strides (fast but relaxed) and full recovery between them.',
        };
      if (phase === 'build')
        return {
          title: 'Tempo run',
          discipline: 'run',
          intensity: 'hard',
          description:
            'Warm up 15 min. 3 × 8 min at comfortably-hard effort with 2 min easy jog between. Cool down.',
        };
      return {
        title: shortRace ? 'Intervals' : 'Race-pace run',
        discipline: 'run',
        intensity: 'hard',
        description: shortRace
          ? 'Warm up 15 min. 6 × 800 m at goal race pace, 90 s jog between. Cool down.'
          : 'Warm up 15 min. 3 × 12 min at goal race pace, 3 min easy between. Cool down.',
      };
    case 'easy':
      return {
        title: 'Easy run',
        discipline: 'run',
        intensity: 'easy',
        description: 'Relaxed Zone 2 running. Slower than you think — this builds your aerobic base.',
      };
    case 'strength':
      return {
        title: spec.sport === 'hyrox' ? 'Strength' : 'Runner strength',
        discipline: 'strength',
        intensity: 'moderate',
        description:
          spec.sport === 'hyrox'
            ? 'Lower-body and pulling strength: squats, lunges, deadlifts, rows, farmer carries. 3–4 rounds.'
            : 'Squats, lunges, single-leg deadlifts, calf raises and core. 3 rounds, controlled.',
      };
    case 'swim':
      return {
        title: 'Swim',
        discipline: 'swim',
        intensity: phase === 'build' || phase === 'peak' ? 'moderate' : 'easy',
        description:
          phase === 'base'
            ? 'Technique focus: drills (catch-up, side kick) + 8 × 50 m easy.'
            : phase === 'peak'
              ? 'Race simulation: long continuous swim at race effort, practise sighting every 6–8 strokes.'
              : 'Main set 10 × 100 m steady with 15 s rest.',
      };
    case 'bike_long': {
      const brick = (phase === 'build' || phase === 'peak') && weekIndex % 2 === 1;
      return brick
        ? {
            title: 'Brick: bike + run',
            discipline: 'mixed',
            intensity: 'moderate',
            description: 'Steady Zone 2 ride, then go straight into a 15–20 min run at race effort.',
          }
        : {
            title: 'Long ride',
            discipline: 'bike',
            intensity: 'easy',
            description: 'Steady Zone 2 ride. Practise eating and drinking on the bike.',
          };
    }
    case 'bike_quality':
      return {
        title: phase === 'base' ? 'Bike cadence' : 'Bike intervals',
        discipline: 'bike',
        intensity: phase === 'base' ? 'moderate' : 'hard',
        description:
          phase === 'base'
            ? 'Easy ride with 6 × 1 min high cadence (100+ rpm).'
            : '3 × 10 min at tempo / sweet-spot effort, 5 min easy between.',
      };
    case 'hyrox_sim':
      return {
        title: phase === 'base' ? 'Station technique' : 'HYROX simulation',
        discipline: 'mixed',
        intensity: phase === 'base' ? 'moderate' : 'hard',
        description:
          phase === 'base'
            ? 'Light technique work: sled push/pull, burpee broad jumps, wall balls, lunges.'
            : phase === 'peak'
              ? 'Half simulation: 4 × (1 km run + 1 station) at race effort.'
              : '4 × (1 km run + 1 station) at controlled effort. Focus on smooth transitions.',
      };
    case 'cross':
      return {
        title: 'Erg conditioning',
        discipline: 'mixed',
        intensity: 'moderate',
        description: 'Rower / SkiErg: 8 × 250 m at strong effort, 1 min rest.',
      };
    case 'mobility':
      return {
        title: 'Mobility',
        discipline: 'mobility',
        intensity: 'easy',
        description: 'Gentle mobility and stretching. Pain-free range only.',
      };
    case 'brick':
    case 'race':
      return {
        title: kind === 'race' ? 'Race day' : 'Brick',
        discipline: 'mixed',
        intensity: 'hard',
        description: '',
      };
  }
}

export function generateBasePlan(p: Profile): Plan {
  const spec = RACES[p.race];
  const notes: string[] = [];
  const firstMonday = mondayOf(p.planStart);
  const raceMonday = mondayOf(p.raceDate);
  const totalWeeks = Math.max(1, Math.floor(diffDays(raceMonday, firstMonday) / 7) + 1);

  if (diffDays(p.raceDate, p.planStart) < 0) {
    return { weeks: [], notes: ['Your race date is in the past. Update it in your profile.'] };
  }
  if (totalWeeks < spec.idealWeeks) {
    notes.push(
      `You have ${totalWeeks} weeks — ${spec.idealWeeks}+ is ideal for a ${spec.label}. The plan focuses on getting you to the start line healthy.`,
    );
  }

  const days = [...p.availableDays].sort((a, b) => a - b);
  if (days.length < 3) notes.push('With fewer than 3 training days, progress will be slower. Add a day if you can.');
  const n = Math.min(days.length, MAX_SESSIONS[p.level], SLOTS[spec.sport].length);
  const slots = SLOTS[spec.sport].slice(0, n);
  const slotDays = assignDays(slots, days.slice(), spec.sport);
  const weekCapacity = slotDays.reduce((sum, d) => sum + dayCap(p, d), 0);

  const peak = spec.peakHours[p.level] * 60;
  if (peak > weekCapacity) {
    notes.push(
      `Your available time (${Math.round(weekCapacity / 60)} h/week) is below the ideal peak of ${Math.round(peak / 60)} h. We fit the best plan into the time you have.`,
    );
  }
  const current = p.currentWeeklyHours * 60;
  const start = current >= peak ? peak * 0.85 : Math.max(Math.min(current, peak), Math.min(90, peak));

  const taperWeeks = Math.min(spec.taperWeeks, Math.max(0, totalWeeks - 2));
  const buildWeeks = Math.max(0, totalWeeks - taperWeeks - 1);
  const taperFactors: Record<number, number[]> = { 0: [], 1: [0.65], 2: [0.75, 0.55], 3: [0.8, 0.65, 0.5] };

  const weeks: Week[] = [];
  let progressive = start;
  let peakReached = start;
  for (let w = 0; w < totalWeeks; w++) {
    const weekStart = addDays(firstMonday, w * 7);
    let phase: Phase;
    let deload = false;
    let target: number;
    if (w < buildWeeks) {
      phase = phaseFor(w, buildWeeks);
      if (w > 0) progressive = Math.min(peak, progressive * 1.08);
      deload = w % 4 === 3 && w !== buildWeeks - 1;
      target = deload ? progressive * 0.75 : progressive;
      peakReached = Math.max(peakReached, progressive);
    } else if (w < totalWeeks - 1) {
      phase = 'taper';
      target = peakReached * taperFactors[taperWeeks][w - buildWeeks];
    } else {
      phase = 'race';
      target = peakReached * 0.35;
    }
    target = Math.min(target, weekCapacity);

    const longProgress = buildWeeks <= 1 ? 1 : Math.min(1, w / Math.max(1, buildWeeks - 1));
    const sessions: Session[] = [];
    const weightSum = slots.reduce((s, x) => s + x.weight, 0);

    slots.forEach((slot, i) => {
      const wd = slotDays[i];
      const date = addDays(weekStart, wd);
      if (diffDays(date, p.planStart) < 0) return;
      if (diffDays(date, p.raceDate) >= 0) return; // nothing on/after race day except the race

      let kind = slot.kind;
      // Race week: keep it light, no long sessions.
      if (phase === 'race' && HARD_KINDS.includes(kind) && kind !== 'quality') {
        kind = spec.sport === 'tri' && kind === 'bike_long' ? 'bike_quality' : 'easy';
      }
      const d = describe(kind, phase, spec, w);
      let minutes = (target * slot.weight) / weightSum;
      const cap = dayCap(p, wd);

      if (kind === 'long' || kind === 'bike_long') {
        const capLen = kind === 'long' ? spec.longRunCap : (spec.longBikeCap ?? spec.longRunCap);
        const startLen = Math.min(capLen, Math.max(30, p.longestRecentMinutes));
        let ceil = startLen + (capLen - startLen) * longProgress;
        if (deload) ceil *= 0.75;
        if (phase === 'taper') ceil *= 0.65;
        minutes = Math.max(minutes, Math.min(ceil, target * 0.4));
        minutes = Math.min(minutes, ceil);
      }
      minutes = Math.min(Math.max(minutes, 20), cap);
      if (phase === 'race') minutes = Math.min(minutes, 40);
      const dayBefore = diffDays(p.raceDate, date) === 1;
      if (dayBefore) {
        minutes = 20;
        d.title = 'Shakeout';
        d.intensity = 'easy';
        d.description = 'Very easy 15–20 min with 3 short strides. Lay out your race kit tonight.';
      }

      sessions.push({
        id: `${date}-${i}-${kind}`,
        date,
        kind,
        key: dayBefore
          ? false
          : HARD_KINDS.includes(kind) && d.intensity !== 'easy'
            ? true
            : kind === 'long' || kind === 'bike_long',
        minutes: round5(minutes),
        ...d,
      });
    });

    if (phase === 'race') {
      const levelFactor = p.level === 'beginner' ? 1.2 : p.level === 'advanced' ? 0.85 : 1;
      sessions.push({
        id: `${p.raceDate}-race`,
        date: p.raceDate,
        kind: 'race',
        discipline: spec.sport === 'run' ? 'run' : 'mixed',
        intensity: 'hard',
        key: true,
        title: p.raceName ? p.raceName : `${spec.label} — race day`,
        minutes: round5(spec.raceMinutes * levelFactor),
        description: `${spec.distance}. Start controlled, settle into goal pace, and finish strong. Nothing new on race day.`,
      });
    }

    sessions.sort((a, b) => a.date.localeCompare(b.date));
    weeks.push({
      index: w,
      start: weekStart,
      phase,
      deload,
      targetMinutes: Math.round(target),
      sessions,
    });
  }

  return { weeks, notes };
}

const DEFAULT_DAYS: Record<Exclude<Adjustment['type'], 'missed'>, number> = {
  fatigue: 3,
  sick: 3,
  injury: 7,
  busy: 3,
};

function inRange(date: string, from: string, days: number): boolean {
  const d = diffDays(date, from);
  return d >= 0 && d < days;
}

/** Applies recalibration events to a base plan. Pure: returns a new plan. */
export function applyAdjustments(plan: Plan, adjustments: Adjustment[]): Plan {
  const weeks: Week[] = plan.weeks.map((w) => ({ ...w, sessions: w.sessions.map((s) => ({ ...s })) }));
  const sorted = [...adjustments].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  const allSessions = () => weeks.flatMap((w) => w.sessions);
  const mark = (s: Session, reason: string) => {
    s.adjusted = s.adjusted ? `${s.adjusted} · ${reason}` : reason;
  };

  sorted.forEach((adj, idx) => {
    if (adj.type === 'missed') {
      const week = weeks.find((w) => w.sessions.some((s) => s.id === adj.sessionId));
      if (!week) return;
      const missed = week.sessions.find((s) => s.id === adj.sessionId)!;
      if (missed.key && missed.kind !== 'race') {
        const target = week.sessions.find(
          (s) => s.date > missed.date && !s.key && s.kind !== 'race' && diffDays(s.date, missed.date) <= 3,
        );
        if (target) {
          const keepDate = target.date;
          const keepId = target.id;
          Object.assign(target, {
            ...missed,
            id: keepId,
            date: keepDate,
            minutes: round5(missed.minutes * 0.9),
            adjusted: undefined,
          });
          mark(target, `Moved from ${formatDate(missed.date)} (missed)`);
        }
      }
      const missedThisWeek = sorted.slice(0, idx + 1).filter(
        (a) => a.type === 'missed' && week.sessions.some((s) => s.id === a.sessionId),
      ).length;
      const next = weeks[week.index + 1];
      if (missedThisWeek === 2 && next && next.phase !== 'race') {
        next.sessions.forEach((s) => {
          if (s.kind === 'race') return;
          s.minutes = round5(s.minutes * 0.9);
          mark(s, 'Eased after missed sessions');
        });
      }
      return;
    }

    const days = adj.days ?? DEFAULT_DAYS[adj.type];
    for (const s of allSessions()) {
      if (s.kind === 'race') continue;
      if (adj.type === 'fatigue' && inRange(s.date, adj.date, days)) {
        s.intensity = 'easy';
        s.key = false;
        s.minutes = round5(s.minutes * 0.6);
        s.title = s.discipline === 'run' ? 'Recovery run' : `Easy ${s.title.toLowerCase()}`;
        s.description = 'Recovery focus: very easy effort (Zone 1–2). Stop early if you still feel flat.';
        mark(s, 'Fatigue reported');
      }
      if (adj.type === 'busy' && inRange(s.date, adj.date, days)) {
        if (s.minutes > 30) {
          s.minutes = 30;
          s.description = `Short version: ${s.description}`;
          mark(s, 'Busy period — shortened');
        }
      }
      if (adj.type === 'sick') {
        if (inRange(s.date, adj.date, days)) {
          s.minutes = 0;
          mark(s, 'Rest — feeling sick');
        } else if (inRange(s.date, addDays(adj.date, days), 3)) {
          s.intensity = 'easy';
          s.key = false;
          s.minutes = round5(s.minutes * 0.5);
          s.description = 'Return gently: easy effort only. Skip if symptoms come back.';
          mark(s, 'Easing back after illness');
        }
      }
      if (adj.type === 'injury') {
        if (inRange(s.date, adj.date, days)) {
          if (s.discipline === 'run' || s.discipline === 'mixed') {
            s.discipline = 'bike';
            s.kind = 'cross';
            s.title = 'Low-impact cross-training';
            s.description =
              'Bike, swim or elliptical — only if completely pain-free. If pain persists, see a physio or doctor.';
          } else if (s.discipline === 'strength') {
            s.discipline = 'mobility';
            s.kind = 'mobility';
            s.title = 'Mobility';
            s.description = 'Gentle mobility, pain-free range only.';
          }
          s.intensity = 'easy';
          s.key = false;
          s.minutes = round5(s.minutes * 0.7);
          mark(s, 'Injury — protecting it');
        } else if (inRange(s.date, addDays(adj.date, days), 7) && s.discipline === 'run') {
          s.intensity = 'easy';
          s.key = false;
          s.minutes = round5(s.minutes * 0.7);
          s.description = 'Return-to-run: easy and short. Stop if pain returns.';
          mark(s, 'Return from injury');
        }
      }
    }
  });

  for (const w of weeks) {
    w.sessions = w.sessions.filter((s) => s.minutes > 0);
  }
  return { ...plan, weeks };
}

export function buildPlan(p: Profile, adjustments: Adjustment[]): Plan {
  const plan = applyAdjustments(generateBasePlan(p), adjustments);
  for (const w of plan.weeks) {
    for (const s of w.sessions) s.fuel = sessionFuel(s, p);
  }
  return plan;
}

export function sessionsOn(plan: Plan, date: string): Session[] {
  return plan.weeks.flatMap((w) => w.sessions).filter((s) => s.date === date);
}

export function weekOf(plan: Plan, date: string): Week | undefined {
  const m = mondayOf(date);
  return plan.weeks.find((w) => w.start === m);
}

export { weekdayOf };
