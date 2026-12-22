import { useState, type FormEvent } from 'react';
import { useStore } from '@/core/data';
import type { Herd } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { Btn } from './bits';
import { Ic, WarningCircle } from './icons';
import { Sheet } from './Sheet';

/** Create or rename a herd. The change is saved on the device first, so it works without a connection. */
export function HerdFormSheet({ herd, onClose, onSaved }: { herd?: Herd; onClose: () => void; onSaved?: (id: string) => void }) {
  const { t } = useI18n();
  const store = useStore();
  const [name, setName] = useState(herd?.name ?? '');
  const [loc, setLoc] = useState(herd?.location ?? '');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) { setErr(true); document.getElementById('hf-name')?.focus(); return; }
    setBusy(true);
    const l = loc.trim() || null;
    const id = herd ? (await store.updateHerd(herd.id, { name: n, location: l }), herd.id) : await store.createHerd({ name: n, location: l });
    onSaved?.(id);
    onClose();
  };

  return (
    <Sheet title={herd ? t('herd_form_edit') : t('herd_form_new')} onClose={onClose}>
      <form onSubmit={e => void submit(e)} noValidate style={{ display: 'grid', gap: 16 }}>
        <div className="field">
          <label htmlFor="hf-name">{t('herd_name')}</label>
          <input id="hf-name" className="input" value={name} placeholder={t('herd_name_ph')} maxLength={80} autoComplete="off"
            onChange={e => { setName(e.target.value); setErr(false); }} aria-invalid={err} aria-describedby={err ? 'hf-err' : undefined} />
          {err && <span id="hf-err" className="help err" role="alert"><Ic i={WarningCircle} w="fill" size={16} />{t('e_herd_name')}</span>}
        </div>
        <div className="field">
          <label htmlFor="hf-loc">{t('herd_loc')} <small>{t('opt')}</small></label>
          <input id="hf-loc" className="input" value={loc} placeholder={t('herd_loc_ph')} maxLength={120} autoComplete="off" onChange={e => setLoc(e.target.value)} />
        </div>
        <Btn block type="submit" disabled={busy} style={{ marginTop: 4 }}>{t('save')}</Btn>
      </form>
    </Sheet>
  );
}
