'use client';
import type { Translator } from '@/lib/i18n';
import { motion } from 'motion/react';
import { ArrowRight, ChevronLeft, Info } from 'lucide-react';
import type { Key } from '@/lib/i18n';
import { PlacementGuide } from '../PlacementGuide';
import type { MotionState } from '@/lib/ppg/deviceMotion';
export function InstructionsScreen({ t, onBack, onStart, motionState, onMotion }: {
    t: Translator;
    onBack: () => void;
    onStart: () => void;
    motionState: MotionState;
    onMotion: () => void;
}) {
    return (<section className="focus">
    <button className="back" onClick={onBack}>
      <ChevronLeft size={17}/>
      {t('back')}
    </button>
    <div className="eyebrow">SETUP / 01</div>
    <h2>{t('instructions')}</h2>
    <p className="muted">{t('instructionIntro')}</p>
    <PlacementGuide t={t} setup />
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
    <div className="motion-optin">
      <strong>{t('motionAssist')}</strong>
      <p className="fine">{t('motionExplain')}</p>
      <button className="secondary full" onClick={onMotion} disabled={motionState === 'waiting' || motionState === 'active' || motionState === 'unavailable'}>
        {t(motionState === 'waiting' || motionState === 'active' ? 'motionReady' : motionState === 'unavailable' ? 'motionUnavailable' : 'motionEnable')}
      </button>
      {motionState === 'denied' && <p className="fine">{t('motionDenied')}</p>}
    </div>
    <button className="primary full" onClick={onStart}>
      {t('ready')}
      <ArrowRight size={20}/>
    </button>
  </section>);
}
