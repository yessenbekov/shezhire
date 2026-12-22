import { useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { ageName, ageText, brandSize, isGone, statusOf, type Horse } from '@/core/domain';
import { useIndex } from '@/core/data';
import { useI18n } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { CaretRight, CrownSimple, GenderFemale, GenderMale, Horse as HorseIcon, Ic } from './icons';

export const sexClass = (h: Pick<Horse, 'sex'>) => (h.sex === 'ж' ? 'f' : 'm');

/** Photo with a graceful fallback: offline and not cached, or a broken link, shows the placeholder instead. */
export function Photo({ src, fallback, className }: { src: string | null | undefined; fallback: ReactNode; className?: string }) {
  const [bad, setBad] = useState<string | null>(null);
  if (!src || bad === src) return <>{fallback}</>;
  return <img className={className} src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(src)} />;
}

export function Avatar({ horse, small }: { horse: Pick<Horse, 'sex' | 'photo_url'>; small?: boolean }) {
  return (
    <span className={`av ${sexClass(horse)} ${small ? 'sm' : ''}`.replace(/\s+/g, ' ').trim()}>
      <Photo src={horse.photo_url} fallback={<Ic i={HorseIcon} w="fill" size={small ? 22 : 26} />} />
    </span>
  );
}

export function Plate({ horse, xs, text }: { horse?: Pick<Horse, 'brand' | 'sex'>; xs?: boolean; text?: ReactNode }) {
  return <span className={`plate ${horse ? sexClass(horse) : ''} ${xs ? 'xs' : ''}`.trim()}>{text ?? horse?.brand}</span>;
}

/**
 * The large brand mark. A free-form brand can be long, so the type is scaled down
 * until the whole mark fits on one line inside its parent.
 */
export function BigPlate({ mark, className = '', children, ...rest }: HTMLAttributes<HTMLDivElement> & { mark: string }) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current, inner = text.current, parent = el?.parentElement;
    if (!el || !inner || !parent) return;
    const px = (v: string) => parseFloat(v) || 0;
    const fit = () => {
      el.style.fontSize = '';
      const own = getComputedStyle(el), around = getComputedStyle(parent);
      let beside = px(own.columnGap) * (el.children.length - 1);
      for (const c of el.children) if (c !== inner) beside += (c as HTMLElement).offsetWidth;
      const room = parent.clientWidth - px(around.paddingLeft) - px(around.paddingRight)
        - px(own.paddingLeft) - px(own.paddingRight) - px(own.borderLeftWidth) - px(own.borderRightWidth) - beside;
      if (room > 0 && inner.offsetWidth > room) el.style.fontSize = `${Math.floor(px(own.fontSize) * room / inner.offsetWidth)}px`;
    };
    fit();
    // Refit when the screen turns, and when a font that was still loading arrives.
    const ro = new ResizeObserver(fit);
    ro.observe(parent);
    document.fonts.addEventListener('loadingdone', fit);
    return () => { ro.disconnect(); document.fonts.removeEventListener('loadingdone', fit); };
  }, [mark]);
  return <div {...rest} ref={box} className={`bigplate ${className}`.trim()}><span ref={text}>{mark}</span>{children}</div>;
}

export function SexTag({ sex }: { sex: Horse['sex'] }) {
  const { t } = useI18n();
  const f = sex === 'ж';
  return (
    <span className="tag" style={{ background: `color-mix(in srgb,var(--${f ? 'female' : 'male'}) 18%,var(--s3))` }}>
      <Ic i={f ? GenderFemale : GenderMale} w="bold" size={14} />{t(f ? 'sex_f' : 'sex_m')}
    </span>
  );
}

export function Highlight({ text, q }: { text: string; q?: string }) {
  const s = q?.trim();
  const i = s ? text.toLowerCase().indexOf(s.toLowerCase()) : -1;
  if (!s || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + s.length)}</mark>{text.slice(i + s.length)}</>;
}

export function HorseRow({ horse, q, onOpen, sireDam }: { horse: Horse; q?: string; onOpen: () => void; sireDam?: [Horse | undefined, Horse | undefined] }) {
  const { t, lang } = useI18n();
  const { ageNames } = useSettings();
  const foaled = useIndex().children.has(horse.id);
  const gone = isGone(horse);
  const st = statusOf(horse);
  const cross = sireDam?.[0] && sireDam[1] ? `${sireDam[0].brand} × ${sireDam[1].brand}` : null;
  return (
    <button className={`row ${gone ? 'dim' : ''}`.trim()} onClick={onOpen}>
      <span className={`plate ${sexClass(horse)} ${brandSize(horse.brand)}`.trim()}><span><Highlight text={horse.brand} q={q} /></span></span>
      <span style={{ minWidth: 0 }}>
        <span className="nm">
          <span>{horse.name?.trim() ? <Highlight text={horse.name} q={q} /> : <span className="mut">{t('unnamed')}</span>}</span>
          {horse.is_lead && <Ic i={CrownSimple} w="fill" size={17} className="lead" />}
        </span>
        <span className="meta">
          <span className="tag">{ageName(horse, ageNames, foaled)}</span>
          <span>{ageText(horse.birth_year, lang)}</span>
          {cross && <span className="cross">{cross}</span>}
        </span>
      </span>
      {gone ? <span className="st">{t(`st_${st}` as 'st_dead')}</span>
        : horse.photo_url ? <span className="av sm"><Photo src={horse.photo_url} fallback={<Ic i={CaretRight} size={20} className="mut" />} /></span>
        : <Ic i={CaretRight} size={20} className="mut" />}
    </button>
  );
}

export function Btn({ kind = 'primary', size, block, icon, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'alt' | 'ghost' | 'danger'; size?: 'sm' | 'xs'; block?: boolean; icon?: ReactNode }) {
  return <button {...rest} className={`btn ${kind} ${size ?? ''} ${block ? 'block' : ''} ${className}`.replace(/\s+/g, ' ').trim()}>{icon}{children}</button>;
}


/** Big photo at the top of a screen; without a photo it shows a tinted placeholder in the horse's colour. */
/** Without a photo the header is shorter, so the facts are not pushed below the fold by an empty block. */
export function Hero({ photo, sex, height = 380, pos = '50% 30%' }: { photo?: string | null; sex: 'м' | 'ж'; height?: number; pos?: string }) {
  return (
    <div className="hero" style={{ ['--h' as string]: `${photo ? height : Math.round(height * 0.62)}px`, ['--pos' as string]: pos }}>
      <Photo src={photo} fallback={<div className="fb" style={{ ['--c' as string]: `var(--${sex === 'ж' ? 'female' : 'male'})` }}><Ic i={HorseIcon} w="fill" size={photo ? 132 : 100} /></div>} />
    </div>
  );
}
