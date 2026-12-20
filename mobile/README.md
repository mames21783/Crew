# Cuadrix store app (App Store + Google Play)

A native shell ([Capacitor](https://capacitorjs.com)) around the live web app at **https://cuadrix.app**.
The app opens `cuadrix.app/home`, so every web change reaches phones right away. A new store build is
only needed for native changes: icons, permissions, plugins, this folder.

- App name: **Cuadrix**. App id / bundle id: `app.cuadrix` (permanent once published).
- iPhone only (no iPad), portrait. Android 8+.
- The web app knows it's inside the store app because the user agent ends in `CuadrixApp`
  (`web/src/lib/store-app.ts`). It then:
  - asks once on Home to turn on notifications, and saves the phone's token (`/api/push`, table `push_devices`),
  - shares files (CSV, PDF) through the phone's own share sheet,
  - hides plan prices and buy/manage buttons (so Apple and Google take no cut; owners manage the plan at cuadrix.app).
- No internet: `www/offline.html`.

## Push notifications

Sent by `web/src/lib/push.ts` when a customer signs or declines an estimate, pays (card or bank), or writes on WhatsApp.
Nothing is sent until these are in **Vercel → crew → Settings → Environment Variables** (then redeploy):

| Variable | Where it comes from |
| --- | --- |
| `APNS_KEY_ID` | Apple Developer → Keys → the push key's Key ID |
| `APNS_TEAM_ID` | Apple Developer → Membership → Team ID |
| `APNS_PRIVATE_KEY` | the `.p8` file's whole text |
| `FCM_SERVICE_ACCOUNT` | Firebase → Project settings → Service accounts → Generate new private key (whole JSON) |

## Builds (GitHub Actions → "Store app")

Every pull request that touches `mobile/` builds an Android test APK (download it from the run's Artifacts and
install it on any Android phone) and checks the iPhone app compiles.
**Run workflow** sends a build to TestFlight and Google Play internal testing once these GitHub secrets exist
(repo → Settings → Secrets and variables → Actions):

| Secret | What it is |
| --- | --- |
| `APPLE_TEAM_ID` | Apple Team ID |
| `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY` | App Store Connect → Users and Access → Integrations → App Store Connect API → a key with **Admin** role (the `.p8` text) |
| `GOOGLE_SERVICES_JSON` | Firebase → Android app `app.cuadrix` → `google-services.json` (whole file) |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | the Google Play upload key |
| `PLAY_SERVICE_ACCOUNT_JSON` | Google Cloud service account invited in Play Console → Users and permissions (release rights) |

Google Play needs the very first AAB uploaded by hand in Play Console (Internal testing → Create release);
after that the workflow uploads by itself.

## Working on it

```bash
cd mobile
npm ci            # Capacitor CLI needs Node 24+
npx cap sync      # after changing capacitor.config.ts or plugins
npm run icons     # after changing assets/*.png
npx cap open ios  # on a Mac with Xcode, to run on a phone
```
