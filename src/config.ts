// 服务器（Supabase）的地址和公开密钥。
// 这里填的是"可公开"的那把钥匙（sb_publishable_ 开头），本来就是放在前端里的，可以提交；
// 数据靠数据库里的规则保护：表不对外开放，只能通过三个函数读写（见 supabase/migrations/0001_shares.sql）。
// 千万不要把 sb_secret_ / service_role 密钥或数据库密码放到这里或任何会提交的文件里。
// 两项都是空字符串时，app 不连服务器，用"离线链接"的方式分享。
// 本地开发想连假服务器，在 .env.local 里写 VITE_SUPABASE_URL 和 VITE_SUPABASE_KEY 覆盖这里的值。
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://binaxoyqubhzhomzidzd.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_HyWFa6-pFihYm2uZBS7lbQ_HWA67ZZf';
