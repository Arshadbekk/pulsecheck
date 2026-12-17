# Device validation — outstanding

Automated synthetic tests do not establish real accuracy. Do not advertise ±5 BPM or clinical accuracy. Use a reference pulse oximeter or suitable smartwatch, preferably simultaneous and stable. This is an engineering acceptance target only.

1. Deploy to dedicated HTTPS origin. Use Safari on iPhone 15 Pro, another iPhone, Chrome on Android, and if possible Chrome on iPhone. Confirm camera permissions and actual torch availability. Do not use Instagram's in-app browser for initial validation.
2. Sit at rest. Gently cover active camera/flash. Stop if heat or discomfort occurs. Start reference measurement on another finger/wrist. Record a simultaneous resting comparison. Repeat 5–10 times per device and lighting condition; include different skin tones and phone models if feasible and consensual. Do not collect identifiers.
3. Confirm no result on uncovered lens, flat signal, insufficient light or movement. Confirm explicit cancellation, navigation, camera switch, backgrounding, permission denial, unsupported torch and timeout release camera/torch. Confirm no outbound frames or measurement data in browser network inspector.
4. Verify visual layout at 320, 390, 430, 768, 1440 px; Malayalam, QR, reduced motion, result download 1080×1920, offline reload after successful online load and worker caching, install support, real camera in offline mode where browser permits.
5. Record all attempts, including rejects. Evaluate absolute error for completed estimates, rejection rate, mean/median absolute error and fraction within 5 BPM. If inadequate, adjust thresholds on a development set then evaluate separately on held-out real sessions. Do not tune to one device only.

| Device | Browser/version | Actual fps | Torch | Reference BPM | Estimate BPM | Absolute error | Quality/status | Reject reason |
|---|---|---|---|---|---|---|---|---|
| iPhone 15 Pro | Safari | | | | | | | |
| Second iPhone | Safari | | | | | | | |
| Android | Chrome | | | | | | | |

No physical-device runs were possible in the current execution environment. No device results have been fabricated.
