import type { Key, Translator } from '@/lib/i18n';
import { useId } from 'react';
import type { PlacementState } from './placement';

const messages: Record<PlacementState, [Key, Key]> = {
    cover: ['placeCover', 'placeCoverHint'], adjust: ['placeAdjust', 'placeAdjustHint'],
    gentle: ['placeGentle', 'placeGentleHint'], still: ['placeStill', 'placeStillHint'],
    settling: ['placeSettling', 'placeSettlingHint'], contact: ['placeContact', 'placeContactHint'],
    locked: ['placeLocked', 'placeLockedHint'],
};

/** Original vector illustration. Camera positions are schematic, not device identification. */
export function PlacementGuide({ t, state = 'cover', setup = false }: {
    t: Translator; state?: PlacementState; setup?: boolean;
}) {
    const id = useId();
    const good = state === 'contact' || state === 'locked';
    const color = state === 'locked' ? '#58D5A4' : '#FF5263';
    const [title, hint] = messages[state];
    return <div className={`placement-card ${good ? 'placement-stable' : ''}`}>
        <svg viewBox="0 0 320 180" className="placement-illustration" role="img" aria-label={t('placeDiagram')}>
            <defs>
                <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#47444B"/><stop offset="1" stopColor="#1C1A20"/></linearGradient>
                <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#E1B39C"/><stop offset="1" stopColor="#926452"/></linearGradient>
                <radialGradient id={`${id}-lens`}><stop stopColor="#455C71"/><stop offset=".65" stopColor="#17202D"/><stop offset="1" stopColor="#07090D"/></radialGradient>
            </defs>
            <rect x="43" y="9" width="113" height="162" rx="19" fill={`url(#${id}-metal)`} stroke="#74717A"/>
            <rect x="50" y="16" width="99" height="148" rx="15" fill="#242129" stroke="#48454C"/>
            <rect x="55" y="22" width="83" height="72" rx="16" fill="#141217" stroke="#615D67"/>
            {[[73,43],[107,75],[73,75]].map(([x,y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="13" fill={`url(#${id}-lens)`} stroke="#777B87"/><circle cx={x} cy={y} r="5" fill="#10141D"/><circle cx={x-3} cy={y-3} r="2.4" fill="#7188A1" opacity=".65"/></g>)}
            <circle cx="111" cy="42" r="7" fill="#FFE2A0" stroke="#FFF4CE"/>
            <rect x="58" y="28" width="66" height="30" rx="15" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3"/>
            <path d={state === 'adjust' ? 'M307 105L162 58Q145 52 137 64Q128 78 148 87L270 145L315 145Z' : 'M307 100L143 34Q113 19 88 27Q71 31 71 45Q71 57 93 64L268 137L315 143Z'} fill={`url(#${id}-skin)`} stroke="#EAC0AF" strokeWidth="1.5" opacity={state === 'cover' && !setup ? .65 : .97}/>
            {state !== 'adjust' && <path d="M78 38Q87 31 99 35L108 40Q112 45 106 50L91 49Q80 46 78 38Z" fill="#F3C4B5" opacity=".8"/>}
            <rect x="58" y="28" width="66" height="30" rx="15" fill="none" stroke={color} strokeWidth="2" strokeDasharray={state==='locked'?'0':'4 3'}/>
            {state === 'still' ? <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"><path d="M29 57l-6 7 6 7M18 64h11M162 147l6 7-6 7M162 154h11"/></g> : state === 'locked' ? <g><circle cx="257" cy="35" r="18" fill="#16372D" stroke={color}/><path d="M248 35l6 6 12-13" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></g> : <g stroke={color} strokeWidth="2" fill="none" strokeLinecap="round"><path d="M190 13l-50 12m8-8-8 8 11 3"/></g>}
            <path d="M57 151h84" stroke="#77727B" opacity=".5"/>
        </svg>
        <div className="placement-body">
            <span className="micro">{t(setup ? 'placeSetup' : 'placeAssistant')}</span>
            <strong>{t(title)}</strong>
            <p>{t(hint)}</p>
            {setup && <p className="fine">{t('placeSchematic')}</p>}
            {!setup && good && state !== 'locked' && <span className="fine">{t('placeNotPulse')}</span>}
        </div>
    </div>;
}
