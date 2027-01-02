import { useEffect, useRef, useState } from 'react';
import { copy } from '../lib/carry';
import { SFX } from '../lib/sound';

/** 爸妈那边：复制一句话，去微信发给孩子 */
export function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const go = async (): Promise<void> => {
    await copy(text);
    SFX.tick();
    setDone(true);
    clearTimeout(t.current);
    t.current = window.setTimeout(() => setDone(false), 2600);
  };
  return <button className="mini-btn pressable" onClick={() => void go()}>{done ? '已复制，去微信发给孩子' : '复制这句话'}</button>;
}
