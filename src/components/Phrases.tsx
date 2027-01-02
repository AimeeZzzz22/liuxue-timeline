// 中文没有空格，浏览器会在任何两个字中间换行，常常把“接下来”“10 个工作日”拆开。
// 这里按标点分成一小段一小段，放不下时在标点后面换行；I-20、UI-Pay、电话号码这些也不从中间断开。只用在一两行的短句子上。
/** 长句子用这个：只管带横线的词不断开 */
export const words = (text: string) => text.split(/([0-9A-Za-z]+(?:-[0-9A-Za-z]+)+)/).map((x, i) => (i % 2 ? <span key={i} className="nb">{x}</span> : x));

export function Phrases({ text }: { text: string }) {
  const parts = text.match(/[^，。；：！？、]+[，。；：！？、”）]*/g) ?? [text];
  return parts.length > 1 ? <>{parts.map((x, i) => <span key={i} className="ph">{words(x)}</span>)}</> : <>{words(text)}</>;
}
