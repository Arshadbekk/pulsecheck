<p align="center">
  <img src="docs/assets/pulsecheck.svg" alt="PulseCheck — See your heartbeat. A contact PPG web experiment." width="100%" />
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs" alt="Next.js 16" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-111111?style=flat-square&logo=react" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-111111?style=flat-square&logo=typescript" alt="TypeScript 5.9" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-111111?style=flat-square&logo=tailwindcss" alt="Tailwind CSS 4" /></a>
  <a href="#validation"><img src="https://img.shields.io/badge/status-experimental-ff5263?style=flat-square" alt="Experimental status" /></a>
</p>

# PulseCheck

Can a phone estimate your pulse without a wearable? PulseCheck explores that question using the rear camera, flashlight and contact photoplethysmography (PPG). The browser samples tiny changes in reflected light at the fingertip, then estimates the frequency of a repeating optical signal.

Everything runs locally in the browser. There is no account, database or measurement API. The project is an experiment by **@arshadbekk**, not a medical device. Real-device accuracy has not been established.

## What it does

- Selects a rear camera and requests torch activation where the browser supports it.
- Uses a live optical preview and illustrated, adaptive placement guidance to help the user acquire a usable signal.
- Optionally uses accelerometer and gyroscope readings to veto recent movement; camera-only measurement remains available.
- Rejects contradictory estimates from independently valid RGB channels and checks successive acquisition windows for agreement.
- Starts collection after stable periodicity is detected, pauses on brief interruptions and reacquires on sustained signal loss.
- Estimates BPM using spectral analysis, autocorrelation and adaptive peak detection; rejects unreliable windows instead of generating fallback numbers.
- Shows a processed optical waveform and creates a local 1080 × 1920 share card. Optional local history, English/Malayalam UI and PWA shell caching are included.

## How the signal travels

```mermaid
flowchart LR
    A[Rear camera + torch] --> B[32 × 32 center ROI]
    B --> C[RGB, clipping, motion]
    C --> D{Contact gate}
    M[Optional inertial motion] --> D
    D -- adjust / retry --> C
    D -- accepted samples --> E[Timestamp resampling]
    E --> F[Baseline removal + filtering]
    F --> G[FFT / autocorrelation / peaks]
    G --> H{Quality and agreement}
    H -- inadequate --> D
    H -- valid 30 s --> I[Estimated BPM + waveform]
```

The frame sampler and acquisition gate run in the browser. Analysis is normally dispatched to a Web Worker, with a synchronous fallback. The measurement controller owns the state machine, camera cleanup and accepted-data clock. No image or result is sent to a backend.

### A reproducible example

<p align="center"><img src="docs/assets/synthetic-signal.svg" alt="Synthetic 72 BPM fixture and the actual filtered output of the signal engine" width="100%" /></p>

The graph uses the synthetic test fixture in [`tests/fixtures.ts`](tests/fixtures.ts) and the actual `analyze()` output. It is **not a recording from a phone or a clinical accuracy result**. The example intentionally includes noise, drift, a harmonic and irregular frame timestamps. Regenerate it with `npm run docs:signal`.

### Measurement lifecycle

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> instructions
    instructions --> initializing
    initializing --> positioning
    positioning --> stabilizing
    stabilizing --> positioning: quality loss
    stabilizing --> measuring: two passing windows
    measuring --> interrupted: sustained loss
    interrupted --> positioning: reacquire
    measuring --> completed: final validation
    measuring --> failed: timeout / stream failure
    measuring --> cancelled: stop / background
    completed --> instructions: measure again
    failed --> instructions: retry
    cancelled --> instructions: retry
```

The diagram shows the main path, not every permitted transition. Camera errors, cancellation and backgrounding can also end acquisition before measurement starts. The exact transition table lives in [`state.ts`](src/features/measurement/state.ts).

## Built with

| Technology | Role in PulseCheck |
| --- | --- |
| Next.js App Router, React, TypeScript | Application shell, interactive screens and typed measurement model |
| Tailwind CSS, CSS custom properties | Responsive layout, design tokens and styling |
| Motion for React, Lucide | Transitions, progress reveal and iconography |
| Fontsource (Space Grotesk, Inter, Noto Sans Malayalam) | Locally bundled typography |
| MediaDevices, MediaStreamTrack | Rear-camera acquisition and torch constraints |
| Canvas API | Frame sampling, local preview, optical trace and share-card rendering |
| Web Workers, custom DSP | Off-main-thread FFT, autocorrelation, peak detection and quality checks |
| QRCode, Web Share API | Mobile entry and optional result sharing |
| Service Worker, Web App Manifest | Installable shell and public asset caching |
| Node test runner, Vitest, Playwright | Core signal tests, component checks and browser scenarios |

## Repository structure

```text
pulsecheck/
├── src/
│   ├── app/                   # Next.js route, layout and global styles
│   ├── components/            # Shared optical ring, waveform and illustrations
│   ├── features/
│   │   ├── pulsecheck/        # Application shell and screen routing
│   │   ├── home/              # Landing screen
│   │   ├── measurement/       # Session controller, state, guidance and screens
│   │   ├── results/           # Result UI, sharing and opt-in local history
│   │   ├── science/           # Interactive explainer and references
│   │   └── about/             # Privacy and project information
│   ├── lib/
│   │   ├── ppg/               # Sampler, acquisition gate and pure signal engine
│   │   ├── i18n/              # English and Malayalam dictionaries
│   │   └── camera.ts          # Device selection, constraints and cleanup
│   └── workers/               # PPG analysis worker
├── public/                    # PWA manifest, service worker and icons
├── tests/                     # Synthetic fixtures, core, component and E2E tests
├── scripts/                   # Reproducible documentation figure
└── docs/                      # Engineering notes, validation and visual assets
```

The PPG engine does not depend on React or browser APIs. Camera access stays at the browser boundary, and screen components consume measurement state rather than implementing signal processing.

## Getting started

Use Node.js 22 LTS (or a compatible newer LTS) and npm.

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. For phone camera testing, use a trusted HTTPS origin. A plain HTTP LAN IP can show the interface but cannot grant browser camera access. No environment variables are needed.

### Checks

```sh
npm run test:core
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

### Deploy

Push the repository to GitHub, then import it into Vercel or connect it to an existing PulseCheck project. Use the Next.js preset and leave the default build settings. Alternatively, use `npx vercel link` followed by `npx vercel` for a preview and `npx vercel --prod` for production after validation. See [deployment and troubleshooting](docs/DEPLOYMENT.md).

## Validation

| Check | Current status |
| --- | --- |
| Dependency-free core tests | 32/32 passed |
| Strict TypeScript check of PPG, camera and session controller | Core modules checked; full application typecheck pending |
| TS/TSX syntax and relative/alias import resolution | Syntax checked |
| Full Next.js build, ESLint, Vitest, Playwright | Not run in the refactor environment; dependency registry unavailable |
| Physical iPhone and Android validation | Pending |

Tests cover synthetic pulse rates from 45–150 BPM, noise, drift, clipping, sampling irregularity, motion, camera selection and recovery. They do not establish physiological accuracy. See [test output](docs/core-test-results.txt) and [physical-device validation checklist](docs/VALIDATION.md).

## Privacy and limitations

Camera frames stay on-device in memory. Saving history and exporting numeric diagnostics are opt-in. The diagnostic export may contain physiological signal data; do not commit it to a public repository. The application has no tracking SDK or automatic uploads. The torch is stopped with the camera at session end; stop immediately if the device feels hot or uncomfortable.

Camera color, auto-exposure, skin, lighting, pressure and browser hardware support affect acquisition. The quality gates are heuristics, not a clinical confidence score. Periodic optical artifacts can fool the engine. PulseCheck cannot diagnose, treat or guide medical decisions. Seek professional medical assistance for concerning symptoms.

## Further reading

- [Signal-processing implementation and thresholds](docs/ENGINE.md)
- [Camera acquisition and signal recovery](docs/ACQUISITION.md)
- [Device validation checklist](docs/VALIDATION.md)
- [Contact PPG validation study](https://pmc.ncbi.nlm.nih.gov/articles/PMC5368348/)
- [Smartphone-based measurement research](https://doi.org/10.1038/s43856-022-00102-x)
- [MediaDevices.getUserMedia — MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

---

An experiment by [@arshadbekk](https://www.instagram.com/arshadbekk/). Built for curiosity, not medical use.

### iPhone camera troubleshooting (v1.4.2)

On iOS, PulseCheck opens a rear camera with minimal constraints and waits for advancing preview frames. Tap **Enable flashlight and measure** only after the preview is moving. The app does not start PPG analysis during this preview stage. A permission sheet alone no longer cancels an unacquired stream; acquired streams are still stopped on backgrounding. If the preview freezes, open `/camera-test.html` on the same deployed domain to isolate camera and torch behaviour, and export the event log. Use `/?diagnostics=1` to export a session event timeline, including cancelled sessions. These changes are not verified on a physical iPhone.

### Optical acquisition (v1.4.3)

Large multichannel brightness transitions now invalidate the current optical epoch. The engine waits for exposure to settle, then evaluates a recent eight-second acquisition window. The final 30-second validation and estimator thresholds are unchanged.

To replay a private diagnostic export locally, run `npm run diagnostics:replay -- path/to/export.json`. This checks acquisition only, not clinical accuracy or full browser behaviour. Do not commit personal diagnostic exports.

### Guided placement and motion assistance (v1.4.4)

- The rear camera and flashlight remain the only optical pulse measurement system. There is no face scan or alternative simulated BPM.
- The onboarding illustration is schematic; use the live preview to identify the active physical lens. An explicitly labelled main wide-angle camera can be selected with a separate action, rather than automatically restarting a working iOS capture.
- The assistant distinguishes stable-looking contact from independently confirmed periodicity. Camera intensity cannot directly determine finger pressure or exact coverage.
- Optional motion permission is requested by a user action before the camera starts. Only recent linear acceleration or rotation data can veto frames. Missing, denied, or stale data leaves the optical pipeline working. Only the boolean movement flag is included in opt-in diagnostic exports. No raw motion vectors are retained.
- The engineering defaults for movement are 1.8 m/s² excluding gravity and 35°/s, with a 250 ms veto hold and 500 ms freshness limit. These are uncalibrated prototype thresholds.
- Independently valid RGB estimates must agree within max(6 BPM, 10% of the lower rate). Two consecutive acquisition windows must also agree. This can reject more readings; it does not establish improved clinical accuracy. Final collection remains 30 seconds.

References: [Prospective smartphone PPG validation](https://doi.org/10.1038/s43856-022-00102-x), [DeviceMotionEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent), [Device motion permission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static).

For real-device evaluation, compare simultaneous readings with a suitable reference monitor across repeated sessions, record unsuccessful attempts and time to lock, and report error and coverage separately. Do not commit personal exports.

### Countdown focus (v1.4.5)

When a valid optical signal locks, the measurement view scrolls to the countdown once per acquisition run. The actual camera preview stays mounted and immediately above the timer. The countdown is still driven by accepted optical samples, not wall-clock time; brief signal loss can pause progress and a reset requires reacquisition. Reduced-motion preferences are respected.

### Compact live assistant (v1.4.6)

The measurement view combines the live camera thumbnail, a circular positioning target, and three separate statuses: finger contact, light calibration and pulse signal. The full schematic remains on the setup screen and is available under **How to place your finger** before the timer starts. The live video stays mounted through lock and reacquisition. The thumbnail is real camera data; the overlay is only a visual guide, not a detector of physical lens location or finger pressure.

Stable-looking contact is not a confirmed pulse. The light status reflects accepted optical frames and their recent stability, not an independent light sensor or a guarantee that the torch is on. A signal is shown as locked only when the existing measuring phase, validation result and current contact agree. The timer appears when measurement begins, scrolls into view with the compact assistant, and retains its accepted-sample timing. During a reset, the user returns to acquisition guidance; no time is credited for invalid frames. No signal-engine, camera-selection, motion-threshold or measurement-duration changes were made.

The status mapping and translations are type-checked independently. Six core regression tests cover startup, contact versus lock, calibration, optical warnings, weak signals and motion/recovery. The browser countdown test also checks the compact assistant. Physical-device layout and browser tests still need to be run.

### Progress-aware session timeout (v1.4.7)

The old 100-second fixed deadline is replaced by a two-minute validated-progress inactivity limit and a four-minute absolute safety cap. A valid pulse lock and passing rolling analyses with new accepted credit renew the inactivity deadline; contact or illumination alone do not. Automatic camera recovery shares the original budget. The 30-second accepted-sample requirement, quality gates, camera teardown and cancellation behavior are unchanged. Stop immediately if the phone or flash feels hot or uncomfortable.
