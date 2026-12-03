export const APP_CONFIG = {
  title: '25 días para sorprenderte',
  subtitle: 'Un detalle pequeño, pensado especialmente para ti.',
  startDate: '2026-12-01',
  totalDays: 25,
  timezone: 'America/Bogota',
};

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const STORAGE_BUCKET = 'advent-media';

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}
