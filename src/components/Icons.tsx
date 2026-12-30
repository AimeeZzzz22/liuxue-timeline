const base = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const Back = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2.2" {...base}><path d="M15 5l-7 7 7 7" /></svg>
);
export const Chevron = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="2.5" {...base}><path d="M9 5l7 7-7 7" /></svg>
);
export const Check = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="3" {...base}><path d="M5 12l5 5 9-10" /></svg>
);
export const Flag = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" {...base}><path d="M6 21V4M6 5h11l-2 3.5 2 3.500H6" /></svg>
);
export const People = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" {...base}><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.500" /><path d="M3 19c.500-3.500 3-5 6-5s5.500 1.500 6 5M15.500 14c2.500 0 4.500 1.500 5 4" /></svg>
);
export const Person = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" {...base}><circle cx="12" cy="8" r="3.500" /><path d="M5 20c.500-4 3.500-6 7-6s6.500 2 7 6" /></svg>
);
export const Arrow = () => (
  <svg width="96" height="14" viewBox="0 0 96 14" strokeWidth="2" {...base}><path d="M2 7h84" strokeDasharray="5 5" /><path d="M84 2l8 5-8 5" /></svg>
);
export const Grid = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" {...base}><rect x="4" y="4" width="6.500" height="6.500" rx="1.800" /><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800" /><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800" /><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800" /></svg>
);
export const Search = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="2.2" {...base}><circle cx="11" cy="11" r="7" /><path d="M16.500 16.500L21 21" /></svg>
);
