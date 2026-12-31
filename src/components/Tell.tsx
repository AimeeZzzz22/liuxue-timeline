// 提示条上点了“告诉爸妈”：弹出盖好章的那张票。
import { useEffect } from 'react';
import { setTell } from '../lib/tell';
import { StampSheet } from '../screens/StampSheet';
import { useSheet } from './Sheet';

export function TellHost() {
  const sheet = useSheet();
  useEffect(() => { setTell((station, key) => sheet.open(<StampSheet id={station} k={key} />)); return () => setTell(null); }, [sheet]);
  return null;
}
