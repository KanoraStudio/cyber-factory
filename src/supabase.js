import { createClient } from '@supabase/supabase-js';

// 設定の優先順位: public/config.js（実行時） → .env の VITE_* → 未設定
const runtime = (typeof window !== 'undefined' && window.SUPABASE_CONFIG) || {};
const SUPABASE_URL = runtime.url || import.meta.env.VITE_SUPABASE_URL || 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON_KEY = runtime.anonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_ANON_KEY';

// Cloudflare Turnstile のサイトキー（空ならCAPTCHAを使わない）
export const turnstileSiteKey = runtime.turnstileSiteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

export const isConfigured =
  !SUPABASE_URL.includes('YOUR_PROJECT_ID') && !SUPABASE_ANON_KEY.includes('YOUR_ANON_KEY');

export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isConfigured ? SUPABASE_ANON_KEY : 'placeholder'
);

// Supabaseのuserを、これまでのFirebase風オブジェクトに変換
export const toUser = (su) =>
  su
    ? {
        uid: su.id,
        email: su.email || '',
        isAnonymous: !!su.is_anonymous,
        displayName: su.user_metadata?.full_name || su.user_metadata?.name || null,
      }
    : null;
