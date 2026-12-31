// 日历中转的出口：把刚存进去的日历文件，用真的网址和正确的类型还给手机。iPhone 看到 text/calendar 就会弹出“全部添加”。
// 地址是 /functions/v1/calendar/<32 位随机字符>.ics。那串字符就是凭证，所以这个函数不要求登录（部署时 verify_jwt 关掉）。
// 同一个地址几分钟内能取好几次：iPhone 会先看一眼，再由日历自己取一次。存和删的规则在 migrations/0006_calendar.sql。
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const BASE = Deno.env.get('SUPABASE_URL')!;
// 用的是公开的那把钥匙，权限和 app 里的一样：只能调用开放的几个函数，碰不到表
const KEY: string = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')['default'] ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const say = (status: number, text: string) =>
  new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(405, '只能打开。');
  const token = new URL(req.url).pathname.match(/\/([0-9a-f]{32})\.ics$/)?.[1];
  if (!token) return say(404, '没有这个日历文件。');
  let res: Response;
  try {
    res = await fetch(`${BASE}/rest/v1/rpc/calendar_get`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token })
    });
  } catch {
    return say(502, '暂时取不到。回到 app 里，再点一次。');
  }
  if (!res.ok) return say(502, '暂时取不到。回到 app 里，再点一次。');
  const body: unknown = await res.json();
  if (typeof body !== 'string') return say(410, '这个日历文件只留几分钟，已经删掉了。回到 app 里，再点一次就好。');
  return new Response(req.method === 'HEAD' ? null : body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="seasync.ics"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
});
