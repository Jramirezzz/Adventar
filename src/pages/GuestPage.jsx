import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, LockKeyhole, Sparkles, Heart, Gift, RefreshCw, X } from 'lucide-react';
import { guestRequest } from '../lib/api.js';
import { APP_CONFIG, isSupabaseConfigured } from '../lib/config.js';
import { dayLabel, formatDate } from '../lib/format.js';
import { readFavoriteDays, writeFavoriteDays } from '../lib/favorites.js';
import Snowfall from '../components/Snowfall.jsx';
import FestiveFlyby from '../components/FestiveFlyby.jsx';


function CalendarLights() {
  const bulbs = Array.from({ length: 15 }, (_, index) => {
    const x = 24 + index * 68;
    const t = x / 1000;
    const y = (1 - t) ** 2 * 5 + 2 * (1 - t) * t * 42 + t ** 2 * 5;
    return { x, y, color: ['red', 'green', 'gold'][index % 3] };
  });
  return (
    <div className="calendar-lights" aria-hidden="true">
      <svg viewBox="0 0 1000 48" preserveAspectRatio="none">
        <path className="light-wire" d="M0 5 Q500 42 1000 5" />
      </svg>
      {bulbs.map(({ x, y, color }, index) => <span key={index} className={`light-bulb light-${color}`} style={{ left: `${x / 10}%`, top: `${y + 8}px`, animationDelay: `${index * 110}ms` }} />)}
    </div>
  );
}

function LockedCalendar({ currentDay, days, selectedDayNumber, favorites, onSelectDay }) {
  const availableDays = new Map(days.map((day) => [day.day_number, day]));
  return (
    <section className="calendar-section" aria-label="Calendario de Adviento">
      <div className="section-heading">
        <div>
          <p className="eyebrow">DICIEMBRE · 2026</p>
          <h2>Un día a la vez</h2>
        </div>
        <p className="muted small">25 pequeños momentos</p>
      </div>
      <div className="calendar-grid-stage">
      <CalendarLights />
      <div className="calendar-grid">
        {Array.from({ length: 25 }, (_, index) => index + 1).map((day) => {
          const isToday = day === currentDay;
          const isAvailable = availableDays.has(day);
          const isSelected = selectedDayNumber === day;
          const dayData = availableDays.get(day);
          const hasThumbnail = dayData?.content_type === 'image' && dayData.content_url;
          const className = `day-tile ${isToday ? 'day-tile-today' : ''} ${isAvailable ? 'day-tile-open' : ''} ${isSelected ? 'day-tile-selected' : ''} ${hasThumbnail ? 'day-tile-has-image' : ''}`;
          return isAvailable ? (
            <button type="button" className={className} key={day} onClick={() => onSelectDay(availableDays.get(day))} aria-label={`Volver a ver la sorpresa del día ${day}`} aria-pressed={isSelected}>
              {hasThumbnail && <img className="day-tile-thumbnail" src={dayData.content_url} alt="" aria-hidden="true" />}
              {hasThumbnail && <span className="day-tile-shade" aria-hidden="true" />}
              <span className="day-tile-content"><span className="day-number">{dayLabel(day)}</span><Sparkles size={16} aria-hidden="true" /><span className="day-caption">{isToday ? 'Hoy' : 'Volver a ver'}</span></span>
              {favorites.includes(day) && <Heart className="day-tile-favorite" size={13} fill="currentColor" aria-hidden="true" />}
            </button>
          ) : (
            <div className={className} key={day} aria-label={`Día ${day} cerrado`}>
              <span className="day-number">{dayLabel(day)}</span>
              {isToday ? <Sparkles size={16} aria-label="Se prepara hoy" /> : <LockKeyhole size={14} aria-hidden="true" />}
              <span className="day-caption">{isToday ? 'Hoy' : 'Cerrado'}</span>
            </div>
          );
        })}
      </div>
      </div>
      <p className="calendar-note">Las sorpresas de los días publicados quedan abiertas para volver a disfrutarlas.</p>
    </section>
  );
}

function CouponDetails({ day }) {
  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(day.coupon_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="coupon-ticket" aria-label="Detalles del cupón">
      <p className="coupon-eyebrow">UN CUPÓN PARA TI</p>
      {day.coupon_code && (
        <div className="coupon-code-wrap">
          <span className="coupon-label">TU CÓDIGO</span>
          <strong className="coupon-code">{day.coupon_code}</strong>
          <button type="button" className="coupon-copy" onClick={copyCode}>{copied ? 'Copiado' : 'Copiar código'}</button>
        </div>
      )}
      {day.coupon_valid_until && <p className="coupon-validity">Válido hasta el {formatDate(day.coupon_valid_until)}</p>}
      {day.coupon_conditions && <div className="coupon-conditions"><strong>Condiciones</strong><p>{day.coupon_conditions}</p></div>}
    </section>
  );
}

function FavoriteButton({ isFavorite, onToggle }) {
  return (
    <button type="button" className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`} onClick={onToggle} aria-pressed={isFavorite}>
      <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
      <span>{isFavorite ? 'En favoritas' : 'Guardar favorita'}</span>
    </button>
  );
}

function Surprise({ day, isFavorite, onToggleFavorite }) {
  if (!day) return null;
  if (day.content_type === 'coupon') {
    return (
      <section className="surprise-card reveal card-opening" aria-live="polite">
        <div className="opening-sparkles" aria-hidden="true"><Sparkles /><Heart /><Sparkles /></div>
        <div className="surprise-topline"><span className="surprise-day">TU SORPRESA · DÍA {dayLabel(day.day_number)}</span><FavoriteButton isFavorite={isFavorite} onToggle={onToggleFavorite} /></div>
        <div className="surprise-copy"><p className="eyebrow">HECHO CON CARIÑO</p><h2>{day.title || 'Un detalle para ti'}</h2>{day.message && <p className="surprise-message">{day.message}</p>}</div>
        <CouponDetails day={day} />
        <p className="surprise-signoff">Ojalá esto te saque una sonrisa. <span>♥</span></p>
      </section>
    );
  }

  return (
    <section className="surprise-card reveal card-opening" aria-live="polite">
      <div className="opening-sparkles" aria-hidden="true"><Sparkles /><Heart /><Sparkles /></div>
      <div className="surprise-topline">
        <span className="surprise-day">TU SORPRESA · DÍA {dayLabel(day.day_number)}</span>
        <FavoriteButton isFavorite={isFavorite} onToggle={onToggleFavorite} />
      </div>
      <div className="surprise-copy">
        <p className="eyebrow">HECHO CON CARIÑO</p>
        <h2>{day.title || 'Un detalle para ti'}</h2>
        {day.message && <p className="surprise-message">{day.message}</p>}
      </div>

      {day.content_type === 'image' && day.content_url && (
        <img className="surprise-image" src={day.content_url} alt={day.title || 'Tu sorpresa del día'} />
      )}
      {day.content_type === 'video' && day.content_url && (
        <video className="surprise-video" src={day.content_url} controls playsInline preload="metadata">
          Tu navegador no puede reproducir este video.
        </video>
      )}
      {day.content_type === 'audio' && day.content_url && (
        <div className="audio-player">
          <div className="audio-icon"><Heart size={20} /></div>
          <div className="audio-copy"><strong>Un mensaje para escuchar</strong><span>Regálate un momento tranquilo.</span></div>
          <audio src={day.content_url} controls preload="metadata">Tu navegador no puede reproducir este audio.</audio>
        </div>
      )}
      {day.content_type === 'link' && day.content_url && (
        <a className="button button-primary link-surprise" href={day.content_url} target="_blank" rel="noopener noreferrer">
          Abrir mi sorpresa <ArrowUpRight size={17} />
        </a>
      )}
      <p className="surprise-signoff">Ojalá esto te saque una sonrisa. <span>♥</span></p>
    </section>
  );
}

function SurpriseModal({ day, isFavorite, onToggleFavorite, onClose }) {
  const dialogRef = useRef(null);
  const fitRef = useRef(null);
  const closeButtonRef = useRef(null);
  const [fitHeight, setFitHeight] = useState(null);
  const [fitScale, setFitScale] = useState(1);

  useLayoutEffect(() => {
    const content = fitRef.current;
    if (!content) return undefined;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const naturalHeight = content.scrollHeight;
        const naturalWidth = content.scrollWidth;
        const availableHeight = Math.max(180, window.innerHeight - 48);
        const availableWidth = Math.max(240, window.innerWidth - 32);
        const scale = Math.min(1, availableHeight / naturalHeight, availableWidth / naturalWidth);
        setFitScale(scale);
        setFitHeight(naturalHeight * scale);
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    window.addEventListener('resize', measure);
    measure();
    document.fonts?.ready?.then(measure);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [day.day_number]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...(dialogRef.current?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), audio[controls], video[controls]') ?? [])]
        .filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="surprise-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="surprise-modal" role="dialog" aria-modal="true" aria-label={`Sorpresa del día ${day.day_number}`} style={fitHeight ? { height: `${fitHeight}px` } : undefined}>
        <button ref={closeButtonRef} type="button" className="surprise-modal-close" onClick={onClose} aria-label="Cerrar sorpresa"><X size={19} /></button>
        <div ref={fitRef} className="surprise-modal-fit" style={{ transform: `scale(${fitScale})` }}>
          <Surprise day={day} isFavorite={isFavorite} onToggleFavorite={onToggleFavorite} />
        </div>
      </div>
    </div>
  );
}

export default function GuestPage() {
  const [result, setResult] = useState(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState(null);
  const [openAnimationKey, setOpenAnimationKey] = useState(0);
  const [favorites, setFavorites] = useState(readFavoriteDays);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    guestRequest()
      .then((data) => { if (active) { setResult(data); setSelectedDayNumber(data.available ? data.day.day_number : null); } })
      .catch((err) => { if (active) { setResult(null); setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const retry = () => {
    setError('');
    setResult(null);
    setLoading(true);
    guestRequest()
      .then((data) => { setResult(data); setSelectedDayNumber(data.available ? data.day.day_number : null); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const currentDay = result?.current_day ?? 0;
  const selectedDay = result?.days?.find((day) => day.day_number === selectedDayNumber) ?? null;
  const toggleFavorite = (dayNumber) => {
    const nextFavorites = favorites.includes(dayNumber)
      ? favorites.filter((day) => day !== dayNumber)
      : [...favorites, dayNumber];
    setFavorites(nextFavorites);
    writeFavoriteDays(nextFavorites);
  };
  const openDay = (day) => {
    setSelectedDayNumber(day.day_number);
    setOpenAnimationKey((key) => key + 1);
  };
  const closeDay = useCallback(() => setSelectedDayNumber(null), []);

  return (
    <main className="guest-shell">
      {!selectedDay && <><Snowfall /><FestiveFlyby /></>}
      <header className="guest-header">
        <span className="brand-mark"><Gift size={19} strokeWidth={1.7} /></span>
        <span className="brand-name">un detalle para ti</span>
        <span className="header-date">DICIEMBRE 2026</span>
      </header>

      <section className="guest-hero">
        <p className="eyebrow">UNA CUENTA REGRESIVA LLENA DE CARIÑO</p>
        <h1>25 días para<br /><em>sorprenderte.</em></h1>
        <p className="hero-description">Preparé algo para ti, día a día. No hay prisa: cada sorpresa llega cuando tiene que llegar.</p>
        <div className="hero-ornament"><span /><Heart size={15} /><span /></div>
      </section>

      {!isSupabaseConfigured() && (
        <div className="notice notice-warning">Configura las variables de Supabase para activar el calendario.</div>
      )}
      {loading && (
        <div className="loading-panel"><span className="spinner" /><p>Estoy preparando tu sorpresa…</p></div>
      )}
      {!loading && error && (
        <div className="notice notice-error"><div><strong>No pudimos abrir el calendario.</strong><span>{error}</span></div><button className="text-button" onClick={retry}><RefreshCw size={15} /> Reintentar</button></div>
      )}
      {!loading && !error && result && (
        <>
          {result.state === 'before_start' && <div className="notice notice-neutral">Todavía falta un poquito. La primera sorpresa llegará el 1 de diciembre.</div>}
          {result.state === 'finished' && <div className="notice notice-neutral">Las 25 sorpresas ya llegaron a su destino. Gracias por vivir este calendario.</div>}
          {result.state === 'active' && !result.available && !selectedDay && (
            <div className="notice notice-neutral"><Sparkles size={19} /><div><strong>La sorpresa de hoy se está preparando.</strong><span>Vuelve un poquito más tarde.</span></div></div>
          )}
          <LockedCalendar currentDay={currentDay} days={result.days ?? []} selectedDayNumber={selectedDayNumber} favorites={favorites} onSelectDay={openDay} />
          {selectedDay && <SurpriseModal key={`${selectedDay.day_number}-${openAnimationKey}`} day={selectedDay} isFavorite={favorites.includes(selectedDay.day_number)} onToggleFavorite={() => toggleFavorite(selectedDay.day_number)} onClose={closeDay} />}
        </>
      )}

      <footer className="guest-footer">
        <div className="guest-footer-note">Hecho con cariño, para guardar este recuerdo.</div>
        <div className="guest-footer-signature"><span>Jay</span><Heart size={13} fill="currentColor" /><span>Isa</span></div>
        <time className="guest-footer-date" dateTime="2026-12-02">2 de diciembre de 2026</time>
        <span>Hecho pensando en ti</span><Heart size={13} fill="currentColor" /><span>con cariño</span>
      </footer>
      <span className="sr-only">{APP_CONFIG.title}</span>
    </main>
  );
}
