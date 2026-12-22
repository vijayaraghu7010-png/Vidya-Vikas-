# Vidyaa Vikas Android app

A Trusted Web Activity: the ERP site full screen (no browser bar), the school logo as icon and splash,
and the site's notifications shown as this app's notifications. One app for every login.

- Opens: https://vidyaa-vikas-vercel-demo.vercel.app/?apk=<version> (change `site` in app/build.gradle for the school's own address,
  and put `public/.well-known/assetlinks.json` on that address)
- Version: `public/app/version.json`. Raise it for a new app file; the ERP then shows "Update available" in older apps
  and sends a notification to everyone.
- Download for phones: `public/app/vidyaa-vikas.apk` (linked from /get-app.html)

## Build

Needs Java 21, the Android SDK (platform 35, build-tools 35.0.0) and Gradle 8.11.

The signing key is NOT in this repository. It is kept at `C:\Users\Raghu\tools\vidyaa-vikas-app-key\` (school-app.jks and
KEY-PASSWORD.txt). Back it up: without it, a new version cannot be installed over the old app.

```
set VV_KEYSTORE=C:\Users\Raghu\tools\vidyaa-vikas-app-key\school-app.jks
set VV_KEY_PASSWORD=<password from KEY-PASSWORD.txt>
gradle assembleRelease
copy app\build\outputs\apk\release\app-release.apk ..\public\app\vidyaa-vikas.apk
```

The key's SHA-256 fingerprint must match `public/.well-known/assetlinks.json`.
