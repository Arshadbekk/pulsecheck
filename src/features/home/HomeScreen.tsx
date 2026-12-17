'use client';
import type { Translator } from '@/lib/i18n';
import { ArrowRight, ArrowUpRight, Smartphone, ShieldCheck, Zap } from 'lucide-react';
import type { Key } from '@/lib/i18n';
import { Optical } from '@/components/OpticalRing';
import { StepIcons } from '@/components/StepIcons';
export function HomeScreen({ t, qr, begin, explore }: {
    t: Translator;
    qr: string;
    begin: () => void;
    explore: () => void;
}) {
    return (<>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><span className="dot"/> OPTICAL TECHNOLOGY <span className="muted"> / 001</span></div>
        <h1>{t('headline')}</h1>
        <p className="tagline">{t('tag')}</p>
        <p className="lede">{t('intro')}</p>
        <div className="actions">
          <button className="primary" onClick={begin}>
            {t('measure')}
            <ArrowRight size={20}/>
          </button>
          <button className="secondary" onClick={explore}>
            {t('science')}
            <ArrowUpRight size={17}/>
          </button>
        </div>
      </div>
      <div className="hero-visual">
        <div className="instrument-label">
          <span>01 / OPTICAL SENSOR</span>
          <span>PPG</span>
        </div>
        <Optical hero/>
        <div className="instrument-label bottom">
          <span>ILLUSTRATIVE VISUAL</span>
          <span>● LOCAL</span>
        </div>
      </div>
    </section>
    <section className="benefits">
      {[[Smartphone, 'wearable'], [ShieldCheck, 'device'], [Zap, 'free']].map(([Icon, k]) => {
        const I = Icon as typeof Smartphone;
        return <div key={String(k)}>
        <I size={18}/>
        {t(k as Key)}
      </div>;
    })}
    </section>
    <section className="steps-section">
      <div className="section-heading">
        <span className="eyebrow">THE PROCESS / 01–03</span>
        <h2>{t('how')}</h2>
      </div>
      <div className="steps">
        {(['step1', 'step2', 'step3'] as Key[]).map((k, i) => {
        const Icon = StepIcons[i];
        return <div className="step" key={k}>
          <div className="step-top">
            <span>0{i + 1}</span>
            <Icon size={30} strokeWidth={1.3}/>
          </div>
          <h3>{t(k)}</h3>
        </div>;
    })}
      </div>
    </section>
    {qr && <aside className="qr-panel">
      <div>
        <h3>{t('qr')}</h3>
        <p>{t('qrText')}</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR code" width={104} height={104}/>
    </aside>}
  </>);
}
