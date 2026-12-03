import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronDown, CloudUpload, ExternalLink, FileAudio, FileImage, FileVideo, Heart, Save, ShieldCheck, Ticket, Trash2 } from 'lucide-react';
import { adminRequest } from '../lib/api.js';
import { uploadMedia, publicMediaUrl } from '../lib/supabase.js';
import { contentTypeLabel, dayLabel, formatDate } from '../lib/format.js';
import { APP_CONFIG, isSupabaseConfigured } from '../lib/config.js';

const EMPTY_FORM = { day_number: 1, title: '', message: '', content_type: 'text', content_url: '', coupon_code: '', coupon_valid_until: '', coupon_conditions: '', published: false };
const TYPES = [
  { value: 'text', label: 'Mensaje', icon: Heart },
  { value: 'image', label: 'Fotografía', icon: FileImage },
  { value: 'video', label: 'Video', icon: FileVideo },
  { value: 'audio', label: 'Audio', icon: FileAudio },
  { value: 'link', label: 'Enlace', icon: ExternalLink },
  { value: 'coupon', label: 'Cupón', icon: Ticket },
];
const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav'];
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function AdminPage() {
  const [days, setDays] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const formSnapshot = JSON.stringify({ ...form, published: Boolean(form.published) });
  const isDirty = Boolean(savedSnapshot) && formSnapshot !== savedSnapshot;

  useEffect(() => {
    let objectUrl = '';
    setPreviewUrl('');
    if (file) {
      objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
    } else if (['image', 'video', 'audio'].includes(form.content_type) && form.content_url) {
      setPreviewUrl(publicMediaUrl(form.content_url));
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, form.content_type, form.content_url, form.day_number]);

  useEffect(() => {
    let active = true;
      adminRequest(null, { action: 'list' })
      .then(({ days: savedDays }) => {
        if (!active) return;
        const normalized = Array.from({ length: 25 }, (_, index) => {
          const number = index + 1;
          return savedDays.find((item) => item.day_number === number) || { ...EMPTY_FORM, day_number: number, id: null };
        });
        setDays(normalized);
        setForm({ ...normalized[0] });
        setSavedSnapshot(JSON.stringify({ ...normalized[0], published: Boolean(normalized[0].published) }));
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const publishedCount = useMemo(() => days.filter((day) => day.published).length, [days]);

  const selectDay = (day) => {
    setForm({ ...day });
    setSavedSnapshot(JSON.stringify({ ...day, published: Boolean(day.published) }));
    setFile(null);
    setError('');
    setNotice('');
  };

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const handleFile = (selected) => {
    setError('');
    setFile(null);
    if (!selected) return;
    if (!ACCEPTED_MIME.includes(selected.type)) {
      setError('Formato no permitido. Usa JPG, PNG, WebP, MP4, WebM, MP3, M4A u OGG.');
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setError('El archivo supera el máximo de 50 MB.');
      return;
    }
    setFile(selected);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      let contentUrl = form.content_url || null;

      if (form.content_type === 'text') contentUrl = null;
      if (form.content_type === 'link') {
        const parsed = new URL(form.content_url);
        if (parsed.protocol !== 'https:') throw new Error('El enlace debe comenzar por https://.');
        contentUrl = parsed.toString();
      }

      if (['image', 'video', 'audio'].includes(form.content_type) && file) {
        contentUrl = await uploadMedia(form.day_number, file);
      }

      if (['image', 'video', 'audio'].includes(form.content_type) && !contentUrl) {
        throw new Error('Selecciona un archivo multimedia antes de guardar.');
      }
      if (form.content_type === 'link' && !contentUrl) {
        throw new Error('Agrega el enlace de la sorpresa.');
      }

      const saved = await adminRequest(null, {
        action: 'save',
        day_number: form.day_number,
        title: form.title.trim(),
        message: form.message.trim(),
        content_type: form.content_type,
        content_url: contentUrl,
        coupon_code: form.coupon_code?.trim() || null,
        coupon_valid_until: form.coupon_valid_until || null,
        coupon_conditions: form.coupon_conditions?.trim() || null,
        published: Boolean(form.published),
      });

      const normalizedDay = { ...saved.day, published: Boolean(saved.day.published) };
      setDays((current) => current.map((day) => day.day_number === form.day_number ? normalizedDay : day));
      setForm(normalizedDay);
      setSavedSnapshot(JSON.stringify(normalizedDay));
      setFile(null);
      setNotice(`Día ${dayLabel(form.day_number)} guardado correctamente.`);
    } catch (err) {
      setError(err.message || 'No fue posible guardar la sorpresa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`¿Eliminar el contenido del día ${form.day_number}?`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(null, { action: 'delete', day_number: form.day_number });
      const reset = { ...EMPTY_FORM, day_number: form.day_number, id: null };
      setDays((current) => current.map((day) => day.day_number === form.day_number ? reset : day));
      setForm(reset);
      setSavedSnapshot(JSON.stringify(reset));
      setFile(null);
      setNotice(`Día ${dayLabel(form.day_number)} eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!isSupabaseConfigured()) {
    return <main className="admin-shell"><div className="admin-message"><ShieldCheck size={28} /><h1>Configura Supabase</h1><p>Completa las variables de entorno para activar el administrador.</p></div></main>;
  }

  if (loading) return <main className="admin-shell"><div className="loading-panel"><span className="spinner" /><p>Conectando con tu calendario…</p></div></main>;

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <a className="admin-brand" href="/"><span className="brand-mark"><CalendarDays size={18} /></span><span>Adviento <small>ADMIN</small></span></a>
        <a className="button button-quiet button-small" href="/invite">Vista invitada</a>
      </header>

      <section className="admin-intro">
        <p className="eyebrow">TU ESPACIO DE PREPARACIÓN</p>
        <h1>Prepara cada <em>sorpresa.</em></h1>
        <p>Un día, un detalle. Puedes dejar el contenido guardado y publicarlo cuando esté listo.</p>
        <div className="admin-stats">
          <div><strong>25</strong><span>días disponibles</span></div>
          <div><strong>{publishedCount}</strong><span>publicados</span></div>
          <div><strong>{25 - publishedCount}</strong><span>por preparar</span></div>
        </div>
      </section>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success"><Check size={16} />{notice}</div>}

      <div className="admin-workspace">
        <section className="admin-day-panel">
          <div className="panel-heading"><div><p className="eyebrow">CALENDARIO</p><h2>Selecciona un día</h2></div><span className="small muted">01 — 25</span></div>
          <div className="admin-day-grid">
            {days.map((day) => (
              <button key={day.day_number} type="button" className={`admin-day ${form.day_number === day.day_number ? 'selected' : ''} ${day.published ? 'is-published' : ''}`} onClick={() => selectDay(day)} aria-label={`Editar día ${day.day_number}`}>
                <span>{dayLabel(day.day_number)}</span>
                <i />
              </button>
            ))}
          </div>
          <p className="calendar-note">Los días se abren automáticamente según la fecha de Colombia. Solo se entrega el contenido del día actual.</p>
        </section>

        <form className="editor-panel" onSubmit={handleSave}>
          <div className="panel-heading editor-heading"><div><p className="eyebrow">EDITOR DE CONTENIDO</p><h2>Día {dayLabel(form.day_number)}</h2></div><span className={`status-pill ${form.published ? 'status-live' : ''}`}>{saving ? 'Guardando…' : notice ? 'Guardado' : error ? 'Error' : isDirty ? 'Sin guardar' : form.published ? 'Publicado' : form.id ? 'Borrador' : 'Vacío'}</span></div>

          <label className="field-label">Título de la sorpresa<input value={form.title || ''} maxLength={120} onChange={(event) => updateForm('title', event.target.value)} placeholder="Ej. Una razón para sonreír" /></label>
          <label className="field-label">Mensaje<textarea value={form.message || ''} rows={5} maxLength={10000} onChange={(event) => updateForm('message', event.target.value)} placeholder="Escribe algo que quieras decirle…" /></label>

          <label className="field-label">Tipo de sorpresa
            <span className="select-wrap"><select value={form.content_type || 'text'} onChange={(event) => { updateForm('content_type', event.target.value); updateForm('content_url', ''); updateForm('coupon_code', ''); updateForm('coupon_valid_until', ''); updateForm('coupon_conditions', ''); setFile(null); }}>
              {TYPES.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
            </select><ChevronDown size={16} /></span>
          </label>

          {form.content_type === 'link' && (
            <label className="field-label">Enlace de la sorpresa<input type="url" value={form.content_url || ''} onChange={(event) => updateForm('content_url', event.target.value)} placeholder="https://…" /></label>
          )}

          {form.content_type === 'coupon' && (
            <div className="coupon-fields">
              <label className="field-label">Código del cupón (opcional)<input value={form.coupon_code || ''} maxLength={80} onChange={(event) => updateForm('coupon_code', event.target.value)} placeholder="Ej. UNABRAZOGRANDE" /></label>
              <label className="field-label">Válido hasta (opcional)<input type="date" value={form.coupon_valid_until || ''} onChange={(event) => updateForm('coupon_valid_until', event.target.value)} /></label>
              <label className="field-label">Condiciones<textarea value={form.coupon_conditions || ''} rows={3} maxLength={2000} onChange={(event) => updateForm('coupon_conditions', event.target.value)} placeholder="Ej. Canjeable una vez, con una película a elección…" /></label>
            </div>
          )}

          {['image', 'video', 'audio'].includes(form.content_type) && (
            <div className="field-label">Archivo multimedia
              <label className="upload-zone">
                <CloudUpload size={23} />
                <strong>{file ? file.name : 'Seleccionar archivo'}</strong>
                <span>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : form.content_url ? 'Hay un archivo guardado. Selecciona otro para reemplazarlo.' : 'Máximo 50 MB · El archivo se guardará en Storage privado'}</span>
                <input type="file" accept={form.content_type === 'image' ? 'image/jpeg,image/png,image/webp' : form.content_type === 'video' ? 'video/mp4,video/webm' : 'audio/mpeg,audio/mp4,audio/ogg,audio/wav'} onChange={(event) => handleFile(event.target.files?.[0])} />
              </label>
            </div>
          )}

          {(previewUrl || (form.content_type === 'link' && form.content_url)) && (
            <div className="admin-preview" aria-label="Vista previa del contenido">
              <strong>Vista previa</strong>
              {previewUrl && form.content_type === 'image' && <img src={previewUrl} alt="Vista previa de la imagen" />}
              {previewUrl && form.content_type === 'video' && <video src={previewUrl} controls playsInline />}
              {previewUrl && form.content_type === 'audio' && <audio src={previewUrl} controls />}
              {form.content_type === 'link' && form.content_url && <a href={form.content_url} target="_blank" rel="noopener noreferrer">Abrir enlace de vista previa <ExternalLink size={14} /></a>}
            </div>
          )}

          <label className="publish-toggle"><input type="checkbox" checked={Boolean(form.published)} onChange={(event) => updateForm('published', event.target.checked)} /><span><strong>Publicar esta sorpresa</strong><small>Si está desactivado, el invitado verá que la sorpresa aún se está preparando.</small></span></label>

          <div className="editor-actions">
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : <><Save size={16} /> Guardar día</>}</button>
            <button className="button button-danger" type="button" disabled={saving || !form.id} onClick={handleDelete}><Trash2 size={15} /> Eliminar</button>
          </div>
          <p className="editor-footnote"><ShieldCheck size={14} /> Los archivos se almacenan en un bucket privado.</p>
        </form>
      </div>

      <footer className="admin-footer">Calendario privado · {formatDate(APP_CONFIG.startDate)} · <Heart size={12} /> </footer>
    </main>
  );
}
