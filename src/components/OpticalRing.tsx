'use client';
import { Heart } from 'lucide-react';
export function Optical({ progress = 0, active = false, hero = false, children }: {
    progress?: number;
    active?: boolean;
    hero?: boolean;
    children?: React.ReactNode;
}) {
    return <div className={'optical ' + (active ? 'is-active ' : '') + (hero ? 'hero-optical' : '')}>
    <svg className="rings" viewBox="0 0 320 320" fill="none" aria-hidden="true">
      <circle cx="160" cy="160" r="151" stroke="var(--border)" strokeDasharray="1 7" strokeWidth="2"/>
      <circle cx="160" cy="160" r="137" stroke="var(--border)"/>
      <circle cx="160" cy="160" r="125" stroke="#39262e" strokeWidth="2"/>
      <circle cx="160" cy="160" r="125" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${hero ? 235 : Math.max(0, progress) * 785} 785`} transform="rotate(-90 160 160)" className="progress-arc"/>
      <circle cx="160" cy="160" r="105" stroke="#2a2025" strokeDasharray="3 10"/>
      <path d="M160 3v13m0 288v13M3 160h13m288 0h13" stroke="var(--muted)"/>
    </svg>
    {hero ? <>
      <div className="hero-heart">
        <Heart strokeWidth={1.25}/>
        <svg viewBox="0 0 180 48" className="hero-wave" fill="none">
          <path d="M0 25h42l9-8 12 17 14-26 12 39 13-22h78" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round"/>
        </svg>
      </div>
      <span className="scan-dot"/>
    </> : children}
  </div>;
}
