/* Chromium ships without Kazakh month names and prints "22 M12", so Kazakh dates are put together here. */
const LONG = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const SHORT = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.'];
const two = (n: number) => String(n).padStart(2, '0');

export function kazakhDate(d: Date, o: Intl.DateTimeFormatOptions): string {
  const day = o.month
    ? [o.year ? `${d.getFullYear()} ж.` : '', o.day ? d.getDate() : '', (o.month === 'short' ? SHORT : LONG)[d.getMonth()]].filter(Boolean).join(' ')
    : '';
  const time = o.hour ? `${two(d.getHours())}:${two(d.getMinutes())}` : '';
  return [day, time].filter(Boolean).join(', ');
}
