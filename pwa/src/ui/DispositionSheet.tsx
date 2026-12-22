import { useState } from 'react';
import { useStore } from '@/core/data';
import { statusOf, type Disposition, type Horse } from '@/core/domain';
import { useI18n, type Key } from '@/core/i18n';
import { useToast } from '@/core/toast';
import { Btn } from './bits';
import { ArrowCounterClockwise, DotsThreeCircle, Handshake, HeartBreak, Ic, Knife } from './icons';
import { Sheet } from './Sheet';

type Gone = Exclude<Disposition, 'alive'>;
const OPTIONS: { id: Gone; icon: typeof HeartBreak; label: Key }[] = [
  { id: 'dead', icon: HeartBreak, label: 'st_dead' },
  { id: 'sold', icon: Handshake, label: 'st_sold' },
  { id: 'slaughtered', icon: Knife, label: 'st_slaughtered' },
  { id: 'other', icon: DotsThreeCircle, label: 'st_other' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toInputDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Marks a horse as gone from the herd (died, sold, slaughtered, other) or brings it back. */
export function DispositionSheet({ horse, onClose }: { horse: Horse; onClose: () => void }) {
  const { t } = useI18n();
  const store = useStore();
  const toast = useToast();
  const current = statusOf(horse);
  const gone = current !== 'alive';
  const today = toInputDate(new Date());
  const [status, setStatus] = useState<Gone>(gone ? (current as Gone) : 'dead');
  const [notes, setNotes] = useState(horse.disposition_notes ?? '');
  const [day, setDay] = useState(() => {
    const at = horse.disposed_at ?? horse.died_at;
    return at ? toInputDate(new Date(at)) : today;
  });

  const save = async () => {
    // Noon keeps the calendar day the same in every time zone.
    const iso = new Date(`${day || today}T12:00:00`).toISOString();
    await store.setDisposition(horse.id, status, notes.trim() || null, iso);
    toast.show(t('disp_changed'), { pos: 'bottom' });
    onClose();
  };
  const restore = async () => {
    await store.restoreHorse(horse.id);
    toast.show(t('disp_changed'), { pos: 'bottom' });
    onClose();
  };

  return (
    <Sheet title={t('disp_t')} onClose={onClose} tall>
      <div className="body">
        <div className="opts" role="radiogroup" aria-label={t('disp_t')}>
          {OPTIONS.map(o => (
            <button key={o.id} type="button" className="opt" role="radio" aria-checked={status === o.id} onClick={() => setStatus(o.id)}>
              <Ic i={o.icon} w={status === o.id ? 'fill' : 'regular'} size={24} />{t(o.label)}
            </button>
          ))}
        </div>
        <div style={{ display: 'grid', gap: 16, marginTop: 20 }}>
          <div className="field">
            <label htmlFor="dp-date">{t('disp_date')}</label>
            <input id="dp-date" className="input" type="date" value={day} max={today} onChange={e => setDay(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="dp-notes">{t('disp_notes')} <small>{t('opt')}</small></label>
            <textarea id="dp-notes" className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder={t('disp_notes_h')} maxLength={400} />
          </div>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <Btn block onClick={() => void save()}>{t('disp_save')}</Btn>
        {gone && <Btn block kind="alt" onClick={() => void restore()} icon={<Ic i={ArrowCounterClockwise} w="bold" size={20} />}>{t('disp_restore')}</Btn>}
      </div>
    </Sheet>
  );
}
