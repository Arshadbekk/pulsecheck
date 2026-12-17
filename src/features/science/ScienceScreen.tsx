'use client';
import type { Translator } from '@/lib/i18n';
import { useState } from 'react';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import type { Key } from '@/lib/i18n';
import { Wave } from '@/components/Waveform';
import { References } from './References';
export function ScienceScreen({ t, begin, onBack }: {
    t: Translator;
    begin: () => void;
    onBack: () => void;
}) {
    const [showFiltered, setFiltered] = useState(false);
    return (<section className="article">
    <button className="back" onClick={onBack}>
      <ChevronLeft size={17}/>
      {t('back')}
    </button>
    <div className="eyebrow">THE SCIENCE / PPG</div>
    <h1>{t('scienceTitle')}</h1>
    <p className="lede">{t('scienceIntro')}</p>
    <div className="science-flow">
      {(['s1', 's2', 's3', 's4', 's5'] as Key[]).map((k, i) => <div key={k}>
        <span>0{i + 1}</span>
        {t(k)}
      </div>)}
    </div>
    <div className="switcher">
      <button aria-pressed={!showFiltered} onClick={() => setFiltered(false)}>{t('raw')}</button>
      <button aria-pressed={showFiltered} onClick={() => setFiltered(true)}>{t('filtered')}</button>
    </div>
    <Wave illustration label={t('illustrative')} data={Array.from({ length: 240 }, (_, i) => Math.sin(i * .18) + (showFiltered ? 0 : 1.1 * Math.sin(i * .024) + .3 * Math.sin(i * 2.4)))}/>
    <p className="fine">{t('illustrative')}</p>
    <References title={t('references')}/>
    <button className="primary" onClick={begin}>
      {t('measure')}
      <ArrowRight size={18}/>
    </button>
  </section>);
}
