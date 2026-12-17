'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Globe } from 'lucide-react';
import QRCode from 'qrcode';
import { useMeasurement } from '@/features/measurement/useMeasurement';
import { active } from '@/features/measurement/state';
import { translator, type Lang } from '@/lib/i18n';
import { Mark } from '@/components/BrandMark';
import { HomeScreen } from '@/features/home/HomeScreen';
import { InstructionsScreen } from '@/features/measurement/screens/InstructionsScreen';
import { MeasurementScreen } from '@/features/measurement/screens/MeasurementScreen';
import { FailureScreen } from '@/features/measurement/screens/FailureScreen';
import { Diagnostics } from '@/features/measurement/Diagnostics';
import { ResultScreen } from '@/features/results/ResultScreen';
import { useLocalHistory } from '@/features/results/useLocalHistory';
import { ScienceScreen } from '@/features/science/ScienceScreen';
import { AboutScreen } from '@/features/about/AboutScreen';
type View = 'home' | 'science' | 'about';
export default function PulseCheck() {
    const m = useMeasurement();
    const history = useLocalHistory();
    const [lang, setLang] = useState<Lang>('en');
    const [view, setView] = useState<View>('home');
    const [qr, setQr] = useState('');
    const [diag, setDiag] = useState(false);
    const t = translator(lang);
    useEffect(() => {
        try {
            if (localStorage.getItem('pc-language') === 'ml')
                setLang('ml');
        }
        catch {
        }
        setDiag(new URLSearchParams(location.search).get('diagnostics') === '1');
        QRCode.toDataURL(location.origin + location.pathname, { width: 148, margin: 2, color: { dark: '#0a090b', light: '#f5f5f5' } }).then(setQr).catch(() => {
        });
        if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
            navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(reg => reg.active?.postMessage({ type: 'CACHE_ASSETS', urls: performance.getEntriesByType('resource').map(x => x.name) })).catch(() => {
            });
    }, []);
    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);
    function language() {
        const l = lang === 'en' ? 'ml' : 'en';
        setLang(l);
        document.documentElement.lang = l;
        try {
            localStorage.setItem('pc-language', l);
        }
        catch {
        }
    }
    function navigate(v: View) {
        m.home();
        setView(v);
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
    function begin() {
        setView('home');
        history.reset();
        m.instructions();
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
    const isActive = active.includes(m.phase);
    useEffect(() => {
        if (isActive) window.scrollTo({ top: 0, behavior: 'instant' });
    }, [isActive]);
    // The user may be scrolled to the countdown when the result replaces it.
    useEffect(() => {
        if (m.phase === 'completed' || m.phase === 'failed' || m.phase === 'cancelled')
            window.scrollTo({ top: 0, behavior: 'instant' });
    }, [m.phase]);
    const onBack = () => navigate('home');
    // Keep the actual video mounted in the visible measurement panel.
    return <MotionConfig reducedMotion="user">
    <div className="shell">
      <header className="header">
        <button className="wordmark" onClick={onBack} aria-label="PulseCheck home">
          <Mark />
          <span>Pulse<span className="brand-accent">Check</span><small> / 01</small></span>
        </button>
        <nav aria-label="Main">
          <button onClick={() => navigate('science')} className="nav-science">{t('science')}</button>
          <button onClick={() => navigate('about')}>{t('about')}</button>
          <button className="language" onClick={language} aria-label="Switch language">
            <Globe size={15}/>
            {lang === 'en' ? 'ML' : 'EN'}
          </button>
        </nav>
      </header>

      <main>
        <div hidden={!isActive}><MeasurementScreen t={t} m={m}/></div>
        {!isActive && <AnimatePresence mode="wait">
          <motion.div key={m.phase === 'idle' ? view : isActive ? 'active' : m.phase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .24 }}>

            {m.phase === 'idle' && view === 'home' && <HomeScreen t={t} qr={qr} begin={begin} explore={() => navigate('science')}/>}

            {m.phase === 'instructions' && <InstructionsScreen t={t} onBack={onBack} onStart={() => void m.start()} motionState={m.motionState} onMotion={() => void m.enableMotion()}/>}


            {m.phase === 'completed' && m.result && <ResultScreen t={t} lang={lang} result={m.result} begin={begin} save={() => history.save(m.result)} saved={history.saved} error={history.error} setError={history.setError}/>}

            {(m.phase === 'failed' || m.phase === 'cancelled') && <FailureScreen t={t} m={m} begin={begin} onBack={onBack}/>}

            {m.phase === 'idle' && view === 'science' && <ScienceScreen t={t} begin={begin} onBack={onBack}/>}

            {m.phase === 'idle' && view === 'about' && <AboutScreen t={t} history={history.history} clear={history.clear} onBack={onBack}/>}

          </motion.div>
        </AnimatePresence>}
        {diag && (isActive || m.result || m.phase === 'failed' || m.phase === 'cancelled') && <Diagnostics m={m} t={t}/>}
      </main>
      <footer>
        <span>{t('credit')}</span>
        <div>
          <button onClick={() => navigate('about')}>{t('privacy')}</button>
          <button onClick={() => navigate('science')}>{t('references')}</button>
        </div>
        <small>{t('experimental')}</small>
      </footer>
    </div>
  </MotionConfig>;
}
