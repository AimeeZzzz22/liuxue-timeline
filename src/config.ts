// 服务器（Supabase）的地址和公开密钥。
// 这里填的是"可公开"的那把钥匙（publishable / anon key），本来就是放在前端里的；
// 数据靠数据库里的规则保护：表不对外开放，只能通过三个函数读写（见 supabase/migrations/0001_shares.sql）。
// 千万不要把 service_role 密钥或数据库密码放到这里或任何会提交的文件里。
// 两项都留空时，app 不连服务器，用"离线链接"的方式分享。
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';
