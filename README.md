# StudyFlow

StudyFlow is a study/productivity web app shipped as a static PWA (in `public/`) and packaged as an Android app (APK) via [Capacitor](https://capacitorjs.com/).

- **Web app:** `public/` (HTML, CSS, JS, service worker, PWA manifest)
- **Android build:** Capacitor wrapper, signed with a dedicated release keystore
- **Backend:** optional [Freebuff Sites](https://freebuff.com) deployment (`worker.js`, `deploy.json`)

## Run the web app locally

The app is fully static. Serve the `public/` folder with any static server, e.g.:

```bash
cd public
python -m http.server 8080
# then open http://localhost:8080
```

Or install it as a PWA from Chrome (offline-capable, Start-menu icon).

## Project structure

```
public/            # The web app (index.html, install.js, sw.js, icons/, vendor/, studio/, landing/)
worker.js          # Sites Worker entrypoint
deploy.json        # Sites deployment config
.gitignore         # Excludes signing keys, APKs, Freebuff internals
android-release/   # (local only, NOT in repo) signing keystore + debug build
```

## Android (APK)

The release APK (`StudyFlow-1.0-release.apk`) is distributed via [GitHub Releases](https://github.com/durgaprasadanantha2026/STUDYFLOW/releases), not committed to the repo.

To rebuild:

1. Set up the Android SDK + JDK (see `android-release/README.txt` for the exact toolchain used).
2. Copy `public/` into the Capacitor project's `www/` folder.
3. `./gradlew assembleRelease`
4. `zipalign` + `apksigner sign` with `android-release/studyflow-release.jks` (alias `studyflow`).

The signing keystore and its password live in `android-release/` and are **intentionally gitignored** — keep them backed up (Google Drive / USB). Losing them means you can never publish an update to installed copies.

## Notes

- Minimum Android version: 5.1 (API 22). Target SDK 34.
- The service worker (`public/sw.js`) auto-versions its cache from a hash of its precache list — no manual version bumping needed.
- The "Download app" button is hidden automatically when running inside the native shell.

## License

No license specified yet.
EOF