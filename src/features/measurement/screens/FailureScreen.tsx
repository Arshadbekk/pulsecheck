'use client';
import type { Translator } from '@/lib/i18n';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { Measurement } from '../useMeasurement';
import { getGuidance } from '../guidance';
import type { Key } from '@/lib/i18n';
export function FailureScreen({ t, m, begin, onBack }: {
    t: Translator;
    m: Measurement;
    begin: () => void;
    onBack: () => void;
}) {
    const { status, hint } = getGuidance(m, t);
    return (<section className="focus error-state">
    <div className="error-symbol">
      <AlertCircle size={44} strokeWidth={1.25}/>
    </div>
    <div className="eyebrow">SESSION ENDED</div>
    <h2>{t(m.phase as Key)}</h2>
    <p role="alert" className="lede">{status}</p>
    <div className="guide-card error-guide">
      <h3>{t('hintTitle')}</h3>
      <p>{hint}</p>
      <ul className="guide-list">
        <li>{t('guideFinger')}</li>
        <li>{t('guideAdjust')}</li>
        <li>{t('guidePressure')}</li>
      </ul>
    </div>
    <p className="fine">{t('browser')}</p>
    <button className="primary full" onClick={begin}>
      {t('retry')}
      <RefreshCw size={18}/>
    </button>
    <button className="secondary full" onClick={onBack}>{t('back')}</button>
  </section>);
}
