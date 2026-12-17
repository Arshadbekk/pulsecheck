'use client';
import type { Key, Translator } from '@/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Camera, Heart, Info, RefreshCw } from 'lucide-react';
import type { Measurement } from '../useMeasurement';
import { Optical } from '@/components/OpticalRing';
import { Wave } from '@/components/Waveform';
import { PlacementGuide } from '../PlacementGuide';
import { CompactAssistant } from '../CompactAssistant';
import { compactStatus } from '../compactStatus';
import { cameraRank } from '@/lib/camera';
import { APP_VERSION } from '@/lib/version';
export function MeasurementScreen({ t, m }: {
    t: Translator;
    m: Measurement;
}) {
    const [manualCamera, setManualCamera] = useState(false);
    const a = m.analysis;
    const locked = m.phase === 'measuring' && a?.ok === true && m.reason === 'good' && m.feedback?.contact === true && !m.feedback.issue && m.previewReady && m.lightStage === 'ready';
    const measuring = m.phase === 'measuring';
    const countdownArea = useRef<HTMLDivElement>(null);
    const focusedThisMeasurement = useRef(false);
    // Focus only once per measurement run, not on each frame or countdown tick.
    useEffect(() => {
        if (!measuring) {
            focusedThisMeasurement.current = false;
            return;
        }
        if (!locked || focusedThisMeasurement.current) return;
        const frame = requestAnimationFrame(() => {
            if (!countdownArea.current) return;
            focusedThisMeasurement.current = true;
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            countdownArea.current.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
        });
        return () => cancelAnimationFrame(frame);
    }, [measuring, locked]);
    const checkingPreview = m.lightStage !== 'ready';
    const status = compactStatus({ ...m, locked });
    const preferred = m.devices.find(d => cameraRank(d.label) === 100 && d.deviceId !== m.selected);
    return (<section className="focus measuring">

    <div className="measurement-top">
      <span className="eyebrow"><span className="dot"/> LIVE / PPG · {APP_VERSION}</span>
      <button className="back" onClick={m.cancel}>{t('cancel')}</button>
    </div>

    <h2>{t(m.phase as Key)}</h2>

    <div ref={countdownArea} className={`measurement-stack${measuring ? ' countdown-active' : ''}`} data-testid="measurement-stack">
    <CompactAssistant t={t} status={status} video={m.video} previewReady={m.previewReady}/>

    <div className="measurement-setup">
    {checkingPreview && <div className="preview-controls">
      <button className="primary full" disabled={!m.previewReady || m.lightStage === 'starting'} onClick={() => m.enableLight(true)}>{t(m.lightStage === 'starting' ? 'flashStarting' : 'enableFlash')}</button>
      <button className="back" disabled={!m.previewReady || m.lightStage === 'starting'} onClick={() => m.enableLight(false)}>{t('skipFlash')}</button>
    </div>}
    {!measuring && !checkingPreview && m.phase !== 'initializing' && <details className="compact-help"><summary>{t('compactHow')}</summary><PlacementGuide t={t} setup /></details>}
    {!checkingPreview && <div className="motion-status fine">{t(m.motionState === 'active' ? 'motionActive' : m.motionState === 'waiting' ? 'motionWaiting' : 'motionOpticalOnly')}</div>}
    {!checkingPreview && preferred && m.phase !== 'measuring' && <button className="secondary full preferred-camera" onClick={() => void m.start(preferred.deviceId)}>{t('placeMainCamera')}</button>}

    </div>
    <div className="countdown-panel" data-testid="countdown-panel" hidden={!measuring}>
      {measuring && <div className="countdown-message" role="status">
        <span className={`countdown-label${locked ? ' confirmed' : ''}`}><i className={locked ? 'dot' : 'dot weak'}/>{t(locked ? 'placeLocked' : 'countdownPaused')}</span>
        <h3>{t(locked ? 'countdownHold' : 'countdownWait')}</h3>
        <p>{t(locked ? 'countdownHint' : 'countdownPauseHint')}</p>
      </div>}
    <Optical progress={m.elapsed / 30} active={locked}>
      <div className="ring-content">
        <Heart size={26} strokeWidth={1.4} className="ring-heart"/>
        <strong>{measuring ? String(Math.max(0, 30 - m.elapsed)).padStart(2, '0') : '—'}</strong>
        <span>{measuring ? t('countdownSeconds') : 'OPTICAL'}</span>
      </div>
    </Optical>

    <div className="live-estimate">
      {locked && a?.bpm !== null && a?.bpm !== undefined ? <>
        <strong>{a.bpm}</strong>
        <span>BPM · {t('live')}</span>
      </> : <span>{checkingPreview ? t('previewAwait') : m.phase === 'interrupted' ? t('reacquiring') : t('analyzing')}</span>}
    </div>

    {measuring && <>
      <p className="fine countdown-credit">{t('countdownCredit')}</p>
      <button className="back countdown-stop" onClick={m.cancel}>{t('countdownStop')}</button>
    </>}
    </div>
    </div>

    <Wave data={locked ? a?.waveform : m.feedback?.trace} peaks={locked ? a?.peaks : []} label={locked ? t('wave') : t('rawOptical')}/>

    <div className="signal-row">
      <span>
        <i className={locked ? 'dot' : 'dot weak'}/>
        {locked ? t('good') : t('qualityWait')}
      </span>
      <span>
        <Camera size={15}/>
        {m.torchStatus === 'on' ? t('torch') : m.torchStatus === 'requested' ? t('torchRequested') : t('camera')}
      </span>
    </div>

    {m.torchStatus === 'unavailable' && <div className="notice">
      <Info size={16}/>
      {t('notorch')}
    </div>}
    {m.torchStatus === 'requested' && <p className="fine torch-note">{t('notConfirmed')}</p>}

    {m.cameraLabel && <div className="selected-camera">
      <span>{t('cameraChosen')}</span>
      <strong>{m.cameraLabel}</strong>
    </div>}

    {m.phase !== 'initializing' && <div className="camera-actions">
      <button className="secondary full" onClick={() => {
        setManualCamera(false);
        void m.start();
    }}>
        {t('cameraAuto')}
        <RefreshCw size={17}/>
      </button>
      {m.devices.length > 1 && <>
        <button className="back" onClick={() => setManualCamera(x => !x)} aria-expanded={manualCamera}>{t('cameraManual')}</button>
        {manualCamera && <label className="camera-select">
          {t('camera')}
          <select value={m.selected} onChange={e => void m.start(e.target.value)}>
            {!m.devices.some(d => d.deviceId === m.selected) && <option value="">{t('cameraAuto')}</option>}
            {m.devices.map((d, i) => <option value={d.deviceId} key={d.deviceId}>{d.label || `${t('camera')} ${i + 1}`}</option>)}
          </select>
        </label>}
      </>}
    </div>}

    <p className="fine">{t('hot')}</p>
  </section>);
}
