// Supabase の接続設定（ビルドし直さずに、このファイルを編集するだけで反映されます）
// publishable key は公開前提のキーです（データはRLSで保護されます）。
// secret key / service_role キーは絶対に入れないでください。
window.SUPABASE_CONFIG = {
  url: "https://gdkjseraxxcpbduepysj.supabase.co",
  anonKey: "sb_publishable_9LtqXWAsL8fiLurJJ_S6eg_sKPcWzRk",

  // Cloudflare Turnstile の「サイトキー」（公開前提の値。Secret Key は Supabase 側にだけ設定）
  turnstileSiteKey: "0x4AAAAAAGNBqjvR8NPEGHsL"
};
