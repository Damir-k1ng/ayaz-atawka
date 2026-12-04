import { i18n } from './I18n';

/** Очки с разделителем разрядов по правилам языка игрока: «12 500», «12,500». */
export function formatPoints(points: number): string {
  const safe = Number.isFinite(points) ? Math.round(points) : 0;
  return safe.toLocaleString(i18n.getLanguage());
}
