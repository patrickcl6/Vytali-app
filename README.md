# Vytali — your race, managed

Expo (React Native + TypeScript) app for iOS, Android and web.

## What works now
- **Onboarding:** race (5K → 70.3, HYROX), date, fitness level, current volume, optional body metrics, training days and time, budget, gear you already own
- **Plan engine** (`src/engine/plan.ts`): periodized base → build → peak → taper → race week; 3:1 load/recovery; long sessions progress from the user's current longest; respects available days and per-day time caps
- **Recalibration:** missed key sessions move to the next easy day; 2 misses in a week ease the next week; fatigue, busy, sick and injury each rebuild the sessions ahead
- **Calendar:** writes the next 4 weeks to the phone calendar (shows in Google Calendar if the account is on the phone) and re-syncs automatically when the plan changes. A full-plan `.ics` export works everywhere.
- **Real gear deals** (`src/engine/deals.ts`): named products at real US retailers (REI, Running Warehouse, Decathlon, Best Buy, Walmart, Target…) with checked prices, list-price discounts and direct links. Offers are ranked by price only, matched to the race distance, and the budget runs on real prices. Each pick shows the premium upsell it skips and what that saves; items without a verified offer fall back to a labelled estimate
- **Fuel:** gel count is sized from the real plan and bought by the box; race-day carb load is sized by body weight
- **Apple Health hub:** reads workouts from Garmin, Strava, Apple Watch, Coros and Polar via Apple Health (on-device, no API approvals) and auto-completes matching sessions with distance, pace and heart rate
- **Optional accounts + cloud backup** (Supabase): Sign in with Apple or email code, row-level security, in-app account deletion. Health data never leaves the phone.
- Local-first persistence; 14 engine unit tests

**Live web demo:** plan engine, recalibration and gear in the browser (Apple Health and calendar sync need the iPhone app).

## Run
```bash
npm install
npm test            # engine tests
npm run typecheck
npx expo start      # press w for web; scan QR with a dev build on a phone
```
`expo-calendar` needs a development build on a phone (`npx eas-cli build --profile development`); Expo Go will not have it.

## To App Store
1. Apple Developer account (individual) → `npx eas-cli login` → `npx eas-cli build -p ios` → `npx eas-cli submit -p ios`
2. App Store Connect: privacy policy URL, screenshots, health/fitness disclaimer, subscription products

## Next
- Accounts + cloud sync (Supabase), Sign in with Apple
- Subscription paywall (RevenueCat, 1-month free trial → $15/mo)
- Apple Health: auto-mark sessions done (`@kingstinct/react-native-healthkit`)
- Push reminders, app icon and splash
- Deal feed refresh: move `PRODUCTS` to a server-side feed (retailer/affiliate APIs) so prices update without an app release
- v1.1: Strava, Garmin
