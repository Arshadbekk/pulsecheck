'use client';
import type { Translator } from '@/lib/i18n';
import { useState } from 'react';
import { Camera, Heart, Info, RefreshCw } from 'lucide-react';
import type { Key } from '@/lib/i18n';
import type { Measurement } from '../useMeasurement';
import { Optical } from '@/components/OpticalRing';
import { Wave } from '@/components/Waveform';
import { PhoneArt } from '@/components/PhoneArt';
import { getGuidance } from '../guidance';
export function MeasurementScreen({ t, m }: {
    t: Translator;
    m: Measurement;
}) {
    const [manualCamera, setManualCamera] = useState(false);
    const a = m.analysis;
    const { status, hint } = getGuidance(m, t);
    const locked = m.phase === 'measuring' && a?.ok === true && m.reason === 'good' && m.feedback?.contact === true;
    const isSearching = m.phase !== 'measuring' || !locked;
    return (<section className="focus measuring">

    <div className="measurement-top">
      <span className="eyebrow"><span className="dot"/> LIVE / PPG · 1.4.1</span>
      <button className="back" onClick={m.cancel}>{t('cancel')}</button>
    </div>

    <h2>{t(m.phase as Key)}</h2>

    <div className="live-coach" role="status" aria-live="polite">
      <div className="coach-status">
        <span className={locked ? 'coach-indicator ready' : 'coach-indicator'}/>
        <strong>{m.phase === 'initializing' && m.reason !== 'recovering' ? t('initializing') : status}</strong>
      </div>
      <p>{m.phase === 'initializing' && m.reason !== 'recovering' ? t('cameraHelp') : hint}</p>
    </div>

    <div className="acquisition-panel">

      <div className="preview-frame">
        <video ref={m.video} muted playsInline autoPlay aria-label={t('previewLabel')}/>
        <div className="preview-target" aria-hidden="true"/>
        {!m.feedback && <span className="preview-empty">{t('previewEmpty')}</span>}
      </div>

      <div className="acquisition-copy">
        <span className="micro">{t('previewLabel')}</span>
        <strong>
          {m.feedback?.contact ? (m.feedback.stableSeconds >= 2 ? t('contactReady') : t('contactCandidate')) : t('contactSearch')}
        </strong>
        <div className="contact-track" aria-hidden="true">
          <span style={{ width: `${m.feedback?.contact ? Math.min(100, m.feedback.stableSeconds / 2 * 100) : 0}%` }}/>
        </div>
        <span className="fine">{t('opticalStrength')}</span>
        <span className="fine">{t('previewPrivate')}</span>
      </div>

    </div>

    {isSearching && m.phase !== 'initializing' && <details className="placement-help">
      <summary>{t('guideTitle')}</summary>
      <PhoneArt />
      <p>{t('positioningHelp')}</p>
      <ul className="guide-list">
        <li>{t('guideFinger')}</li>
        <li>{t('guideAdjust')}</li>
        <li>{t('guideMotion')}</li>
        <li>{t('guidePressure')}</li>
      </ul>
    </details>}

    <Optical progress={m.elapsed / 30} active={locked}>
      <div className="ring-content">
        <Heart size={26} strokeWidth={1.4} className="ring-heart"/>
        <strong>{m.phase === 'measuring' ? String(30 - m.elapsed).padStart(2, '0') : '—'}</strong>
        <span>{m.phase === 'measuring' ? 'SEC' : 'OPTICAL'}</span>
      </div>
    </Optical>

    <div className="live-estimate">
      {locked && a?.bpm !== null && a?.bpm !== undefined ? <>
        <strong>{a.bpm}</strong>
        <span>BPM · {t('live')}</span>
      </> : <span>{m.phase === 'interrupted' ? t('reacquiring') : t('analyzing')}</span>}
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
