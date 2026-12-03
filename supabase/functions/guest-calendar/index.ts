import { handleOptions, isOriginAllowed, jsonResponse, tokenMatches } from '../_shared/http.ts';
import { getCalendarDate, getDayNumber } from '../_shared/date.ts';
import { supabaseAdmin } from '../_shared/supabase.ts';

Deno.serve(async (request: Request) => {
  const options = handleOptions(request);
  if (options) return options;
  if (!isOriginAllowed(request)) return jsonResponse(request, { error: 'Origin not allowed.' }, 403);
  if (request.method !== 'POST') return jsonResponse(request, { error: 'Method not allowed.' }, 405);

  try {
    const validToken = await tokenMatches(request.headers.get('x-guest-token'), 'GUEST_TOKEN');
    if (!validToken) return jsonResponse(request, { error: 'Enlace de invitación no válido.' }, 401);

    const { data: config, error: configError } = await supabaseAdmin
      .from('calendar_config')
      .select('id, title, intro, start_date, total_days, timezone')
      .eq('id', 1)
      .single();

    if (configError || !config) {
      console.error('Calendar configuration unavailable:', configError?.message);
      return jsonResponse(request, { error: 'El calendario todavía no está configurado.' }, 503);
    }

    const today = getCalendarDate(config.timezone);
    const currentDay = getDayNumber(today, config.start_date);

    if (currentDay < 1) {
      return jsonResponse(request, {
        state: 'before_start', available: false, current_day: 0,
        total_days: config.total_days, title: config.title,
      });
    }

    if (currentDay > config.total_days) {
      return jsonResponse(request, {
        state: 'finished', available: false, current_day: config.total_days + 1,
        total_days: config.total_days, title: config.title,
      });
    }

    // Regla daily: la API nunca recibe day_number del cliente y solo consulta
    // el día vigente. No se entregan sorpresas pasadas ni futuras.
    const { data: surprise, error: surpriseError } = await supabaseAdmin
      .from('calendar_days')
      .select('day_number, title, message, content_type, content_url, published')
      .eq('calendar_id', config.id)
      .eq('day_number', currentDay)
      .eq('published', true)
      .maybeSingle();

    if (surpriseError) throw surpriseError;

    if (!surprise) {
      return jsonResponse(request, {
        state: 'active', available: false, current_day: currentDay,
        total_days: config.total_days, title: config.title,
      });
    }

    let deliveredUrl: string | null = null;
    if (surprise.content_type === 'link') {
      try {
        const parsed = new URL(surprise.content_url ?? '');
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
          throw new Error('Invalid external link');
        }
      } catch {
        console.error('Current surprise contains an invalid external link.');
        return jsonResponse(request, { error: 'El contenido de hoy no está disponible.' }, 500);
      }
      deliveredUrl = surprise.content_url;
    } else if (['image', 'video', 'audio'].includes(surprise.content_type) && surprise.content_url) {
      const { data: signed, error: signedError } = await supabaseAdmin.storage
        .from('advent-media')
        .createSignedUrl(surprise.content_url, 600);
      if (signedError) throw signedError;
      deliveredUrl = signed.signedUrl;
    }

    const { error: viewError } = await supabaseAdmin
      .from('day_views')
      .upsert({ calendar_id: config.id, day_number: currentDay }, {
        onConflict: 'calendar_id,day_number',
        ignoreDuplicates: true,
      });
    if (viewError) console.error('Could not register day view:', viewError.message);

    return jsonResponse(request, {
      state: 'active',
      available: true,
      current_day: currentDay,
      total_days: config.total_days,
      title: config.title,
      day: {
        day_number: surprise.day_number,
        title: surprise.title,
        message: surprise.message,
        content_type: surprise.content_type,
        content_url: deliveredUrl,
      },
    });
  } catch (error) {
    console.error('guest-calendar error:', error instanceof Error ? error.message : 'Unknown error');
    return jsonResponse(request, { error: 'No fue posible consultar la sorpresa.' }, 500);
  }
});
