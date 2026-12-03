import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

export const supabaseClient = SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

export async function uploadMedia(dayNumber, file) {
  if (!supabaseClient) throw new Error('Supabase no está configurado.');

  const extensions = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
    'video/mp4': 'mp4', 'video/webm': 'webm',
    'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg',
    'audio/wav': 'wav', 'audio/x-wav': 'wav',
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error('Formato de archivo no permitido.');
  const path = `day-${dayNumber}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseClient.storage
    .from('advent-media')
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;
  return path;
}

export function publicMediaUrl(path) {
  if (!supabaseClient) return '';
  return supabaseClient.storage.from('advent-media').getPublicUrl(path).data.publicUrl;
}
