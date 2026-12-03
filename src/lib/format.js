export function dayLabel(dayNumber) {
  return String(dayNumber).padStart(2, '0');
}

export function contentTypeLabel(type) {
  return ({
    text: 'Mensaje',
    image: 'Fotografía',
    video: 'Video',
    audio: 'Audio',
    link: 'Enlace',
    coupon: 'Cupón',
  })[type] || 'Contenido';
}

export function formatDate(dateString) {
  if (!dateString) return '';
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${dateString}T12:00:00Z`));
}
