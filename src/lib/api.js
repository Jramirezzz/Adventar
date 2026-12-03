import { supabaseClient } from './supabase.js';
import { APP_CONFIG } from './config.js';

function requireClient() {
  if (!supabaseClient) throw new Error('Falta configurar Supabase en .env.local.');
  return supabaseClient;
}

function currentDay() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_CONFIG.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const today = Date.UTC(Number(date.year), Number(date.month) - 1, Number(date.day));
  const [year, month, day] = APP_CONFIG.startDate.split('-').map(Number);
  return Math.floor((today - Date.UTC(year, month - 1, day)) / 86_400_000) + 1;
}

export async function guestRequest() {
  const supabase = requireClient();
  const dayNumber = currentDay();
  if (dayNumber < 1) return { state: 'before_start', available: false, current_day: 0, total_days: 25, title: APP_CONFIG.title, days: [] };

  const { data, error } = await supabase.from('calendar_days')
    .select('day_number, title, message, content_type, content_url, coupon_code, coupon_valid_until, coupon_conditions, published')
    .eq('calendar_id', 1).lte('day_number', Math.min(dayNumber, 25)).eq('published', true).order('day_number');
  if (error) throw error;

  const days = (data ?? []).map((day) => ({
    ...day,
    content_url: ['image', 'video', 'audio'].includes(day.content_type) && day.content_url
      ? supabase.storage.from('advent-media').getPublicUrl(day.content_url).data.publicUrl
      : day.content_url,
  }));
  const current = days.find((day) => day.day_number === dayNumber) ?? null;
  return {
    state: dayNumber > 25 ? 'finished' : 'active',
    available: Boolean(current), current_day: Math.min(dayNumber, 26), total_days: 25,
    title: APP_CONFIG.title, days, day: current,
  };
}

export async function adminRequest(_token, payload) {
  const supabase = requireClient();
  if (payload.action === 'list') {
    const [{ data: days, error }, { data: calendar, error: configError }] = await Promise.all([
      supabase.from('calendar_days').select('*').eq('calendar_id', 1).order('day_number'),
      supabase.from('calendar_config').select('title, intro, start_date, total_days, timezone').eq('id', 1).single(),
    ]);
    if (error) throw error;
    if (configError) throw configError;
    return { days: days ?? [], calendar };
  }
  if (payload.action === 'save') {
    const { data: previous } = await supabase.from('calendar_days').select('content_url, content_type')
      .eq('calendar_id', 1).eq('day_number', payload.day_number).maybeSingle();
    const { data, error } = await supabase.from('calendar_days').upsert({
      calendar_id: 1, day_number: payload.day_number, title: payload.title, message: payload.message,
      content_type: payload.content_type, content_url: payload.content_type === 'text' ? null : payload.content_url,
      coupon_code: payload.content_type === 'coupon' ? payload.coupon_code || null : null,
      coupon_valid_until: payload.content_type === 'coupon' ? payload.coupon_valid_until || null : null,
      coupon_conditions: payload.content_type === 'coupon' ? payload.coupon_conditions || null : null,
      published: Boolean(payload.published),
    }, { onConflict: 'calendar_id,day_number' }).select('*').single();
    if (error) throw error;
    if (previous?.content_url && previous.content_url !== data.content_url
        && ['image', 'video', 'audio'].includes(previous.content_type)) {
      const { error: storageError } = await supabase.storage.from('advent-media').remove([previous.content_url]);
      if (storageError) console.error('No se pudo retirar el archivo anterior.', storageError.message);
    }
    return { success: true, day: data };
  }
  if (payload.action === 'delete') {
    const { data: previous } = await supabase.from('calendar_days').select('content_url, content_type')
      .eq('calendar_id', 1).eq('day_number', payload.day_number).maybeSingle();
    const { error } = await supabase.from('calendar_days').delete()
      .eq('calendar_id', 1).eq('day_number', payload.day_number);
    if (error) throw error;
    if (previous?.content_url && ['image', 'video', 'audio'].includes(previous.content_type)) {
      const { error: storageError } = await supabase.storage.from('advent-media').remove([previous.content_url]);
      if (storageError) console.error('No se pudo retirar el archivo anterior.', storageError.message);
    }
    return { success: true };
  }
  throw new Error('Acción no reconocida.');
}
