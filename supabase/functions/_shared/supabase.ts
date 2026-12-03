import { createClient } from 'npm:@supabase/supabase-js@2';

function getSecretKey(): string {
  // Supabase inyecta SUPABASE_SECRET_KEYS como diccionario JSON.
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const defaultKey = parsed.default;
      if (typeof defaultKey === 'string' && defaultKey.length > 0) return defaultKey;
      throw new Error('No se encontró la clave secret con nombre default en SUPABASE_SECRET_KEYS.');
    } catch {
      throw new Error('SUPABASE_SECRET_KEYS no contiene JSON válido.');
    }
  }

  // Compatibilidad con proyectos que aún exponen la variable heredada.
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  throw new Error('No se encontró una clave secreta de Supabase en el entorno.');
}

const url = Deno.env.get('SUPABASE_URL');
if (!url) throw new Error('Falta SUPABASE_URL.');

export const supabaseAdmin = createClient(url, getSecretKey(), {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
