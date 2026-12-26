import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * تقبل مفتاح النشر الحديث من Supabase (sb_publishable_...) والمفاتيح القديمة من نوع JWT
 * (ثلاثة مقاطع مشفرة مفصولة بالنقط)، لمنع رفض أي من الصيغتين عند الربط بالمشروع.
 */
function isSupabaseAnonKey(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('sb_publishable_')) return true;
  const parts = value.split('.');
  return parts.length === 3 && parts.every((part) => part.length > 0);
}

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  isValidHttpUrl(supabaseUrl) &&
  isSupabaseAnonKey(supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
