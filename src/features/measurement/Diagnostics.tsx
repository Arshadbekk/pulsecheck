'use client';
import type { Measurement } from './useMeasurement';
import type { Translator } from '@/lib/i18n';
import { download } from '@/lib/download';
import { active } from './state';
import { APP_VERSION } from '@/lib/version';
export function Diagnostics({ m, t }: {
    m: Measurement;
    t: Translator;
}) {
    const result = m.result;
    const a = m.analysis;
    const isActive = active.includes(m.phase);
    return (<details className="diagnostics">
    <summary>{t('diagnostics')}</summary>
    <pre>
      {JSON.stringify({ motionSensor: m.motionState, camera: m.cameraLabel, cameraEvent: m.cameraEvent, cameraTimeline: m.cameraTimeline.current, previewReady: m.previewReady, lightStage: m.lightStage, cameraReopens: m.cameraReopens, torch: m.torchStatus, reason: m.reason, feedback: m.feedback, ...(result?.analysis || a), waveform: undefined, peaks: (result?.analysis || a)?.peaks }, null, 2)}
    </pre>
    {(isActive || result || m.phase === 'failed' || m.phase === 'cancelled') && <button className="secondary" onClick={() => download(new Blob([JSON.stringify({ version: APP_VERSION, motionSensor: m.motionState, camera: m.cameraLabel, cameraEvent: m.cameraEvent, cameraTimeline: m.cameraTimeline.current, previewReady: m.previewReady, lightStage: m.lightStage, cameraReopens: m.cameraReopens, torch: m.torchStatus, reason: m.reason, feedback: m.feedback, samples: m.diagnostics.current }, null, 2)], { type: 'application/json' }), 'pulsecheck-samples.json')}>{t('export')}</button>}
  </details>);
}
