// “告诉爸妈”：在提示条上点一下，弹出盖好章的那张票，再决定发不发。面板由 components/Tell.tsx 打开。
let opener: ((station: number, key: string) => void) | null = null;
export function setTell(f: typeof opener): void { opener = f; }
export function openTell(station: number, key: string): void { opener?.(station, key); }
