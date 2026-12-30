// "报告内容过时"：把用户写的一段话存到服务器，团队核对后更新知识库。
// 不带任何个人信息：只有"哪一页"、用户写的内容和可选的链接。
import { rpc, syncEnabled } from './sync';

export type ReportResult = 'ok' | 'busy' | 'bad_request' | 'offline';

export async function sendReport(place: string, body: string, link: string): Promise<ReportResult> {
  if (!syncEnabled) return 'offline';
  try {
    const r = await rpc('report_put', { p_place: place.slice(0, 80), p_body: body.trim().slice(0, 600), p_link: link.trim().slice(0, 300) });
    return r === 'ok' || r === 'busy' || r === 'bad_request' ? r : 'offline';
  } catch {
    return 'offline';
  }
}
