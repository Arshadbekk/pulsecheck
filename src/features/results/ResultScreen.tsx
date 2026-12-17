'use client';
import type { Translator } from '@/lib/i18n';
import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Share2, RefreshCw } from 'lucide-react';
import { Optical } from '@/components/OpticalRing';
import { Wave } from '@/components/Waveform';
import { shareCard } from './shareCard';
import type { Result } from '@/features/measurement/types';
import type { Lang } from '@/lib/i18n';
export function ResultScreen({ t, lang, result, begin, save, saved, error, setError }: {
    t: Translator;
    lang: Lang;
    result: Result;
    begin: () => void;
    save: () => void;
    saved: boolean;
    error: boolean;
    setError: (value: boolean) => void;
}) {
    const [includeDate, setIncludeDate] = useState(false);
    return (<section className="focus result">
    <span className="eyebrow">
      <Check size={16}/>
      {t('complete')}
    </span>
    <Optical progress={1} active>
      <motion.div className="ring-content" initial={{ scale: .84, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 18 }}>
        <strong>{result.analysis.bpm}</strong>
        <span>BPM</span>
      </motion.div>
    </Optical>
    <h2>{t('estimate')}</h2>
    <div className="stats">
      <div>
        <small>{t('quality')}</small>
        <strong className="brand-accent">{t('good')}</strong>
      </div>
      <div>
        <small>{t('duration')}</small>
        <strong>{result.analysis.seconds.toFixed(1)} s</strong>
      </div>
    </div>
    <Wave data={result.analysis.waveform} peaks={result.analysis.peaks} label={t('wave')}/>
    <p className="fine">{t('timestamp')}: {new Date(result.date).toLocaleString(lang === 'ml' ? 'ml-IN' : 'en')}</p>
    <label className="check">
      <input type="checkbox" checked={includeDate} onChange={e => setIncludeDate(e.target.checked)}/>
      {t('date')}
    </label>
    <button className="primary full" onClick={() => void shareCard(result, includeDate, lang).catch(() => setError(true))}>
      {t('share')}
      <Share2 size={19}/>
    </button>
    <button className="secondary full" onClick={begin}>
      {t('again')}
      <RefreshCw size={17}/>
    </button>
    <button className="back save" disabled={saved} onClick={save}>{saved ? t('saved') : t('save')}</button>
    {error && <p role="alert" className="notice">{t('shareError')}</p>}
    <p className="fine">{t('disclaimer')}</p>
  </section>);
}
