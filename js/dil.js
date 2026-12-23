/* Raporların dili. Ekran Türkçedir; hesap uyarıları ve PDF üç dilde yazılır */
export const DILLER = { tr: ['Türkçe', 'tr-TR'], en: ['English', 'en-GB'], de: ['Deutsch', 'de-DE'] };
/** dil → (tr, en, de) → o dildeki yazı */
export const secici = (dil) => (tr, en, de) => ({ tr, en, de }[dil]);
/** dil → (sayı, basamak) → yazı; kirp: sondaki sıfırlar yazılmaz */
export const sayici = (dil) => (v, b = 1, kirp = false) => (Number.isFinite(v) ? v.toLocaleString(DILLER[dil][1], { minimumFractionDigits: kirp ? 0 : b, maximumFractionDigits: b }) : '–');
