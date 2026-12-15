# 🍉 Juicy Drop — Fruit Merge Game

A 60fps HTML5 + Android (Capacitor) Fruit Merge game built with zero external dependencies, ready for **Web Game Portals (₹0 cost)** and **Google Play Store / APK Stores**.

## 1. Local Test (Browser)
```bash
cd /Users/lord/newapk.ink/fruit-merge
npx serve www -l 4173
```
Open `http://localhost:4173` in your browser.

---

## 2. Publish on Web Game Portals (₹0 Cost, Built-in Traffic)
Zip the `www/` folder and upload it to:
- **CrazyGames** (`developer.crazygames.com`) — set `PROVIDER: 'crazygames'` in `www/js/ads.js` and add the CrazyGames SDK `<script>` in `www/index.html`.
- **Poki** (`developers.poki.com`) — set `PROVIDER: 'poki'` in `www/js/ads.js` and add the Poki SDK `<script>`.
- **Yandex Games / GameDistribution** — same `www/` zip works directly!

---

## 3. Build Android APK / AAB with Google AdMob
1. Install dependencies & create the Android project:
   ```bash
   cd /Users/lord/newapk.ink/fruit-merge
   npm install
   npx cap add android
   ```
2. Open `www/js/ads.js`:
   - Change `PROVIDER: 'demo'` to `PROVIDER: 'admob'`
   - Replace `ADMOB_IDS` (currently Google's safe test IDs) with your real AdMob Banner, Interstitial, and Rewarded Unit IDs.
3. Add your AdMob App ID inside `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <meta-data
     android:name="com.google.android.gms.ads.APPLICATION_ID"
     android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"/>
   ```
4. Sync & build APK / AAB in Android Studio:
   ```bash
   npx cap sync android
   npx cap open android
   ```
   In Android Studio: **Build → Generate Signed Bundle / APK** → upload `.aab` to Google Play Console or `.apk` to APKPure / Uptodown / Samsung Galaxy Store / your own site.
