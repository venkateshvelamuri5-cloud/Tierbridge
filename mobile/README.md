# Tierbridge phone app

The Android and iPhone app for Tierbridge, built with Expo (SDK 58) and Expo Router.
It uses the same Supabase database, logins and rules as the website at tierbridge.in,
so anything done in the app shows up on the website straight away, and the reverse.

## What's in it

- Splash screen and app icon in the Tierbridge teal (see `app.json` and `assets/`).
- Sign-in: find your society, sign in with your login ID, choose a password the first time.
- Tabs: Home, Pay, Payments, Expenses, More.
- Also: Notice board, Complaints, Residents, Pending dues, Monthly statement, My account.
- Admins can verify payments, approve expenses, post notices and send WhatsApp reminders.
  Society settings (amount, UPI ID, logins) open the website.

## Run it on your phone while developing

```sh
cd mobile
npm install
npx expo start
```

Some native modules (date picker, image picker) need a development build rather than Expo Go:
`npx eas-cli@latest build --profile development --platform android`.

## Build for Android

1. Create a free account at expo.dev, then run `npx eas-cli@latest login`.
2. Test build (an `.apk` you can install directly on a phone):
   `npx eas-cli@latest build --profile preview --platform android`
3. Play Store build (an `.aab` to upload in Google Play Console):
   `npx eas-cli@latest build --profile production --platform android`

Bump `version` and `android.versionCode` in `app.json` for every Play Store release.

## Regenerate the icons

`node scripts/make-icons.js` (needs Playwright) redraws `assets/` from the Tierbridge mark.

## Checks

`npx tsc --noEmit` type-checks the app. The website ignores this folder (`tsconfig.json`
excludes it and `.vercelignore` keeps it out of Vercel uploads).
