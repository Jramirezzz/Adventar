import { handleOptions, isOriginAllowed, jsonResponse, readJson, tokenMatches } from '../_shared/http.ts';
import { supabaseAdmin } from '../_shared/supabase.ts';

const ALLOWED_TYPES = ['text', 'image', 'video', 'audio', 'link'];
const FILE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'video/mp4': ['mp4'],
  'video/webm': ['webm'],
  'audio/mpeg': ['mp3'],
  'audio/mp4': ['m4a', 'mp4'],
  'audio/ogg': ['ogg'],
  'audio/wav': ['wav'],
  'audio/x-wav': ['wav'],
};
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function isValidStoragePath(value: string, dayNumber: number): boolean {
  return new RegExp(`^day-${dayNumber}/[a-zA-Z0-9-]+\\.(jpg|jpeg|png|webp|mp4|webm|mp3|m4a|ogg|wav)$`, 'i').test(value);
}

async function removeStoredFile(path: string | null, dayNumber: number) {
  if (!path || path.startsWith('https://')) return;
  if (!isValidStoragePath(path, dayNumber)) {
    console.error('Refusing to remove an out-of-day storage path.');
    return;
  }
  const { error } = await supabaseAdmin.storage.from('advent-media').remove([path]);
  if (error) console.error('Could not remove replaced file:', error.message);
}

Deno.serve(async (request: Request) => {
  const options = handleOptions(request);
  if (options) return options;
  if (!isOriginAllowed(request)) return jsonResponse(request, { error: 'Origin not allowed.' }, 403);
  if (request.method !== 'POST') return jsonResponse(request, { error: 'Method not allowed.' }, 405);

  try {
    const validToken = await tokenMatches(request.headers.get('x-admin-token'), 'ADMIN_TOKEN');
    if (!validToken) return jsonResponse(request, { error: 'Acceso administrativo no autorizado.' }, 401);

    const body = await readJson(request);
    if (!body || typeof body.action !== 'string') {
      return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
    }

    if (body.action === 'list') {
      const [{ data: days, error: daysError }, { data: calendar, error: configError }] = await Promise.all([
        supabaseAdmin.from('calendar_days').select('*').eq('calendar_id', 1).order('day_number'),
        supabaseAdmin.from('calendar_config').select('title, intro, start_date, total_days, timezone').eq('id', 1).single(),
      ]);
      if (daysError) throw daysError;
      if (configError) throw configError;
      return jsonResponse(request, { days: days ?? [], calendar });
    }

    if (body.action === 'upload-url') {
      const dayNumber = Number(body.day_number);
      const fileName = typeof body.file_name === 'string' ? body.file_name : '';
      const mimeType = typeof body.mime_type === 'string' ? body.mime_type.toLowerCase() : '';
      const requestedContentType = typeof body.content_type === 'string' ? body.content_type : '';
      const sizeBytes = Number(body.size_bytes);
      const extension = fileName.split('.').pop()?.toLowerCase() ?? '';

      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 25) {
        return jsonResponse(request, { error: 'Número de día inválido.' }, 400);
      }
      if (!FILE_TYPES[mimeType] || !FILE_TYPES[mimeType].includes(extension) || mimeType.split('/')[0] !== requestedContentType) {
        return jsonResponse(request, { error: 'El formato del archivo no coincide con el tipo de sorpresa seleccionado.' }, 400);
      }
      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_SIZE) {
        return jsonResponse(request, { error: 'El archivo debe pesar entre 1 byte y 50 MB.' }, 400);
      }

      const path = `day-${dayNumber}/${crypto.randomUUID()}.${extension}`;
      const { data, error } = await supabaseAdmin.storage
        .from('advent-media')
        .createSignedUploadUrl(path, { upsert: false });
      if (error) throw error;

      return jsonResponse(request, { path, token: data.token });
    }

    if (body.action === 'preview-url') {
      const dayNumber = Number(body.day_number);
      const path = typeof body.content_url === 'string' ? body.content_url : '';
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 25 || !isValidStoragePath(path, dayNumber)) {
        return jsonResponse(request, { error: 'La ruta del archivo no es válida para este día.' }, 400);
      }
      const extension = path.split('.').pop()?.toLowerCase() ?? '';
      const typeByExtension: Record<string, string[]> = {
        image: ['jpg', 'jpeg', 'png', 'webp'],
        video: ['mp4', 'webm'],
        audio: ['mp3', 'm4a', 'ogg', 'wav'],
      };
      if (!Object.values(typeByExtension).some((extensions) => extensions.includes(extension))) {
        return jsonResponse(request, { error: 'El archivo no tiene un formato multimedia admitido.' }, 400);
      }
      const { data, error } = await supabaseAdmin.storage.from('advent-media').createSignedUrl(path, 600);
      if (error) throw error;
      return jsonResponse(request, { url: data.signedUrl });
    }

    if (body.action === 'save') {
      const dayNumber = Number(body.day_number);
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      const contentType = typeof body.content_type === 'string' ? body.content_type : '';
      const contentUrl = typeof body.content_url === 'string' ? body.content_url.trim() : null;
      const published = body.published === true;

      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 25) {
        return jsonResponse(request, { error: 'Número de día inválido.' }, 400);
      }
      if (title.length > 120 || message.length > 10000 || !ALLOWED_TYPES.includes(contentType)) {
        return jsonResponse(request, { error: 'Los datos de la sorpresa no son válidos.' }, 400);
      }
      if (contentType === 'link' && contentUrl && (contentUrl.length > 2000 || !isValidHttpsUrl(contentUrl))) {
        return jsonResponse(request, { error: 'El enlace debe ser una URL HTTPS válida.' }, 400);
      }
      if (['image', 'video', 'audio'].includes(contentType) && contentUrl && !isValidStoragePath(contentUrl, dayNumber)) {
        return jsonResponse(request, { error: 'La ruta del archivo no es válida para este día.' }, 400);
      }
      if (['image', 'video', 'audio'].includes(contentType) && contentUrl) {
        const extension = contentUrl.split('.').pop()?.toLowerCase() ?? '';
        const extensionsByType: Record<string, string[]> = {
          image: ['jpg', 'jpeg', 'png', 'webp'],
          video: ['mp4', 'webm'],
          audio: ['mp3', 'm4a', 'ogg', 'wav'],
        };
        if (!extensionsByType[contentType]?.includes(extension)) {
          return jsonResponse(request, { error: 'El archivo no coincide con el tipo de contenido seleccionado.' }, 400);
        }
      }
      if (contentType === 'link' && !contentUrl) {
        return jsonResponse(request, { error: 'El enlace es obligatorio.' }, 400);
      }
      if (['image', 'video', 'audio'].includes(contentType) && !contentUrl) {
        return jsonResponse(request, { error: 'Debes cargar un archivo multimedia.' }, 400);
      }

      const { data: previous } = await supabaseAdmin
        .from('calendar_days').select('content_url, content_type')
        .eq('calendar_id', 1).eq('day_number', dayNumber).maybeSingle();

      const { data: saved, error } = await supabaseAdmin
        .from('calendar_days')
        .upsert({
          calendar_id: 1,
          day_number: dayNumber,
          title,
          message,
          content_type: contentType,
          content_url: contentType === 'text' ? null : contentUrl,
          published,
        }, { onConflict: 'calendar_id,day_number' })
        .select('*')
        .single();
      if (error) throw error;

      if (previous?.content_url && previous.content_url !== saved.content_url && previous.content_type !== 'link') {
        await removeStoredFile(previous.content_url, dayNumber);
      }

      return jsonResponse(request, { success: true, day: saved });
    }

    if (body.action === 'delete') {
      const dayNumber = Number(body.day_number);
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 25) {
        return jsonResponse(request, { error: 'Número de día inválido.' }, 400);
      }
      const { data: previous } = await supabaseAdmin
        .from('calendar_days').select('content_url, content_type')
        .eq('calendar_id', 1).eq('day_number', dayNumber).maybeSingle();
      const { error } = await supabaseAdmin
        .from('calendar_days').delete().eq('calendar_id', 1).eq('day_number', dayNumber);
      if (error) throw error;
      if (previous?.content_url && previous.content_type !== 'link') {
        await removeStoredFile(previous.content_url, dayNumber);
      }
      return jsonResponse(request, { success: true });
    }

    return jsonResponse(request, { error: 'Acción desconocida.' }, 400);
  } catch (error) {
    console.error('admin-calendar error:', error instanceof Error ? error.message : 'Unknown error');
    return jsonResponse(request, { error: 'No fue posible completar la operación administrativa.' }, 500);
  }
});
