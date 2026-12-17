'use client';
import type { Translator } from '@/lib/i18n';
import { ChevronLeft, LockKeyhole, Info, Trash2 } from 'lucide-react';
import { References } from '@/features/science/References';
import type { SavedMeasurement } from '@/features/results/useLocalHistory';
export function AboutScreen({ t, history, clear, onBack }: {
    t: Translator;
    history: SavedMeasurement[];
    clear: () => void;
    onBack: () => void;
}) {
    return (<section className="article">
    <button className="back" onClick={onBack}>
      <ChevronLeft size={17}/>
      {t('back')}
    </button>
    <div className="eyebrow">EXPERIMENT / 001</div>
    <h1>{t('aboutTitle')}</h1>
    <p className="lede">{t('credit')}</p>
    <h2>
      <LockKeyhole size={21}/>
      {t('privacy')}
    </h2>
    <p>{t('privacyText')}</p>
    <div className="notice">
      <Info size={21}/>
      <div>
        {t('disclaimer')}
        <p>{t('symptoms')}</p>
      </div>
    </div>
    <h2>{t('history')}</h2>
    {history.length ? history.map((r, i) => <div key={i} className="history-row">
      <strong>{r.bpm} BPM</strong>
      <span>{new Date(r.date).toLocaleString()}</span>
    </div>) : <p className="muted">{t('none')}</p>}
    <button className="secondary" onClick={clear}>
      <Trash2 size={16}/>
      {t('delete')}
    </button>
    <References title={t('references')}/>
  </section>);
}
