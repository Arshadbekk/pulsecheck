'use client';
export function PhoneArt() {
    return <svg className="phone-art" viewBox="0 0 350 230" role="img" aria-label="Fingertip covering rear camera and adjacent flash">
    <defs>
      <linearGradient id="phone" x2="1" y2="1">
        <stop stopColor="#343a42"/>
        <stop offset="1" stopColor="#11151a"/>
      </linearGradient>
    </defs>
    <rect x="79" y="14" width="132" height="204" rx="24" fill="url(#phone)" stroke="#69717d"/>
    <rect x="90" y="26" width="76" height="75" rx="19" fill="#181c22" stroke="#424a54"/>
    {[[111, 47], [145, 79], [111, 79]].map(([x, y]) => <g key={x + ',' + y}>
      <circle cx={x} cy={y} r="13" fill="#06090d" stroke="#697580"/>
      <circle cx={x} cy={y} r="6" fill="#223642"/>
    </g>)}
    <circle cx="146" cy="46" r="6" fill="#fff2e2"/>
    <circle cx="129" cy="64" r="47" fill="none" stroke="var(--accent)" strokeDasharray="4 5"/>
    <path d="M302 167c-29-7-51-15-72-34L151 78c-25-17-8-46 15-36l95 46c25 11 51 32 62 50" fill="#9e7767" stroke="#d3a997" strokeWidth="2"/>
    <path d="M158 51q-12 6-8 17" stroke="#edc7b4" fill="none" strokeWidth="3"/>
    <path d="M46 67h28m-14-14v28" stroke="var(--accent)"/>
  </svg>;
}
