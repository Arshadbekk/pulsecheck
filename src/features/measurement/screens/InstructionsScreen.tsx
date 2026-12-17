'use client';
import type { Translator } from '@/lib/i18n';
import { motion } from 'motion/react';
import { ArrowRight, ChevronLeft, Info } from 'lucide-react';
import type { Key } from '@/lib/i18n';
import { PhoneArt } from '@/components/PhoneArt';
export function InstructionsScreen({ t, onBack, onStart }: {
    t: Translator;
    onBack: () => void;
    onStart: () => void;
}) {
    return (<section className="focus">
    <button className="back" onClick={onBack}>
      <ChevronLeft size={17}/>
      {t('back')}
    </button>
    <div className="eyebrow">SETUP / 01</div>
    <h2>{t('instructions')}</h2>
    <p className="muted">{t('instructionIntro')}</p>
    <PhoneArt />
    <ol className="instructions">
      {(['i1', 'i2', 'i3', 'i4', 'i5'] as Key[]).map((k, i) => <motion.li key={k} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .045 }}>
        <span>0{i + 1}</span>
        {t(k)}
      </motion.li>)}
    </ol>
    <div className="notice">
      <Info size={18}/>
      <span>{t('hot')}</span>
    </div>
    <button className="primary full" onClick={onStart}>
      {t('ready')}
      <ArrowRight size={20}/>
    </button>
  </section>);
}
