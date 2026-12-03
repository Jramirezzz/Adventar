const STORAGE_KEY = 'advent_favorite_days';

export function readFavoriteDays() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((day) => Number.isInteger(day) && day >= 1 && day <= 25))]
      : [];
  } catch {
    return [];
  }
}

export function writeFavoriteDays(days) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(days));
  } catch {
    // Favorites still work for the current page session if storage is unavailable.
  }
}
