import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useEnsureHorses, useIndex, useLoad, useLookup, useStore, useStoreState } from '@/core/data';
import {
  buildBrand, horseTitle, MIN_PARENT_AGE, nextSeq, sexFromSeq, validateBrand,
  type BrandError, type Horse, type HorseInput, type Sex,
} from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { resizePhoto } from '@/core/photo';
import { prefs } from '@/core/prefs';
import { useServices } from '@/core/services';
import { useToast } from '@/core/toast';
import { Avatar, BigPlate, Btn, Photo } from '@/ui/bits';
import { HerdFormSheet } from '@/ui/HerdForm';
import { Camera, CaretDown, CaretLeft, GenderFemale, GenderMale, Horse as HorseIcon, Ic, MapPin, Minus, Plus, Stamp, Trash, WarningCircle, X } from '@/ui/icons';
import { ParentPicker } from '@/ui/ParentPicker';
import { Screen, useBack } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { ConfirmSheet, Empty, Skeleton } from '@/ui/shared';

type Mode = 'std' | 'custom';
type Pop = null | 'sire' | 'dam' | 'herd' | 'newherd' | 'delete';
type Field = 'year' | 'seq' | 'text' | 'fullYear' | 'future' | 'older' | 'herd';

const pad2 = (n: number) => String(n).padStart(2, '0');
const digits = (s: string, max: number) => s.replace(/\D/g, '').slice(0, max);
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function HorseForm() {
  const { id } = useParams();
  const { t } = useI18n();
  const nav = useNavigate();
  const close = useBack();
  const idx = useIndex();
  const load = useLoad();
  const [newHerd, setNewHerd] = useState(false);

  if (id) {
    const original = idx.horsesById.get(id);
    if (original) return <Form key={original.id} original={original} />;
    return (
      <Screen>
        <div className="scroll">
          {load === 'loading'
            ? <div><Skeleton w="50%" h={36} /><Skeleton h={170} r={28} mt={22} /><Skeleton h={56} mt={18} /><Skeleton h={56} mt={14} /></div>
            : (
              <Empty bad icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('horse_gone')} text={t('horse_gone_s')}>
                <Btn style={{ marginTop: 14 }} onClick={() => nav('/', { replace: true })}>{t('tab_herds')}</Btn>
              </Empty>
            )}
        </div>
      </Screen>
    );
  }

  // A horse lives in a herd, so with no herd yet the first step is to create one.
  if (idx.herds.length) return <Form key="new" />;
  return (
    <Screen>
      <div className="scroll">
        <div className="navbar">
          <button className="gbtn" onClick={close} aria-label={t('a_close')}><Ic i={X} w="bold" size={22} /></button>
          <div className="ttl">{t('add_t')}</div><span style={{ width: 46 }} />
        </div>
        {load === 'loading'
          ? <Skeleton h={170} r={28} />
          : (
            <Empty icon={<Ic i={MapPin} w="fill" size={46} />} title={t('no_herds_t')} text={t('no_herds_s')}>
              <Btn style={{ marginTop: 14 }} onClick={() => setNewHerd(true)} icon={<Ic i={Plus} w="bold" size={22} />}>{t('herd_add')}</Btn>
            </Empty>
          )}
      </div>
      {newHerd && <HerdFormSheet onClose={() => setNewHerd(false)} />}
    </Screen>
  );
}

function Form({ original }: { original?: Horse }) {
  const editing = !!original;
  const { t } = useI18n();
  const nav = useNavigate();
  const [qs] = useSearchParams();
  const idx = useIndex();
  const store = useStore();
  const toast = useToast();
  const lookup = useLookup();
  const { backend } = useServices();
  const { online } = useStoreState();

  const std = !!original && original.sequence_no > 0;
  const now = new Date();
  // Opened from an empty slot of a pedigree tree: the new horse becomes that parent of `child`.
  const child = original ? undefined : idx.horsesById.get(qs.get('for') ?? '');
  const role: 'father' | 'mother' = qs.get('as') === 'mother' ? 'mother' : 'father';

  const [mode, setMode] = useState<Mode>(original ? (std ? 'std' : 'custom') : 'std');
  const [yy, setYy] = useState(child ? '' : pad2(now.getFullYear() % 100));
  const [seq, setSeq] = useState(() => (child ? '' : String(original ? original.sequence_no : nextSeq(idx.horsesById.values(), now.getFullYear() % 100))));
  const [seqTouched, setSeqTouched] = useState(false);
  const [custom, setCustom] = useState(original && !std ? original.brand : '');
  const [fullYear, setFullYear] = useState(child ? '' : String(original ? original.birth_year : now.getFullYear()));
  const [sexPick, setSexPick] = useState<Sex | null>(() => {
    if (!original) return null;
    return std ? (original.sex === sexFromSeq(original.sequence_no) ? null : original.sex) : original.sex;
  });
  const [sexOpen, setSexOpen] = useState(false);

  const [name, setName] = useState(original?.name ?? '');
  const [breed, setBreed] = useState(original?.breed ?? '');
  const [color, setColor] = useState(original?.color ?? '');
  const [notes, setNotes] = useState(original?.notes ?? '');
  const [sireId, setSireId] = useState<string | null>(original?.sire_id ?? null);
  const [damId, setDamId] = useState<string | null>(original?.dam_id ?? null);
  const [herdId, setHerdId] = useState<string>(() => {
    if (original?.herd_id) return original.herd_id;
    const want = child?.herd_id ?? qs.get('herd') ?? prefs.lastHerd.get();
    if (want && idx.herdInfo.has(want)) return want;
    return idx.herds.length === 1 ? idx.herds[0]!.id : '';
  });
  const [isLead, setIsLead] = useState(original?.is_lead ?? false);
  const [isPublic, setIsPublic] = useState(original?.is_public ?? true);

  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, true>>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stamp, setStamp] = useState(false);
  const [pop, setPop] = useState<Pop>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEnsureHorses([sireId, damId]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  // The brand and the sex it implies.
  const yyN = parseInt(yy, 10), seqN = parseInt(seq, 10);
  const autoSex: Sex = mode === 'std' ? sexFromSeq(Number.isFinite(seqN) ? seqN : 1) : 'м';
  const sex: Sex = child ? (role === 'mother' ? 'ж' : 'м') : sexPick ?? autoSex;
  const stdValid = /^\d{1,2}$/.test(yy) && Number.isInteger(seqN) && seqN >= 1;
  const brand = editing ? original.brand : mode === 'std' ? (stdValid ? `${pad2(yyN)}/${seqN}` : '-') : custom.trim() || '-';
  // What the big plate shows while the brand is still incomplete.
  const ghost = !editing && (mode === 'std' ? !stdValid : !custom.trim());
  const plate = !ghost ? brand : mode === 'std' ? `${Number.isFinite(yyN) ? pad2(yyN) : '--'}/${Number.isFinite(seqN) ? seqN : '--'}` : '--';
  const isDup = useMemo(() => {
    if (editing || brand === '-') return false;
    for (const h of idx.horsesById.values()) if (h.brand === brand) return true;
    return false;
  }, [editing, brand, idx]);

  // Suggesting the next free number only makes sense for new foals.
  const suggestSeq = (year: number) => { if (!seqTouched && !child) setSeq(String(nextSeq(idx.horsesById.values(), year))); };
  const stepYy = (d: number) => {
    const from = Number.isFinite(yyN) ? yyN + d : child ? child.birth_year - MIN_PARENT_AGE : d;
    const v = (from + 100) % 100;
    setYy(pad2(v));
    suggestSeq(v);
  };
  const stepSeq = (d: number) => { setSeqTouched(true); setSeq(String(Math.max(1, (Number.isFinite(seqN) ? seqN : 0) + d))); };

  const herd = herdId ? idx.herdInfo.get(herdId)?.herd : undefined;
  const childYear = editing ? original.birth_year : mode === 'std' ? (stdValid ? 2000 + yyN : undefined) : /^\d{4}$/.test(fullYear) ? Number(fullYear) : undefined;
  const sire = lookup(sireId), dam = lookup(damId);
  const canLead = sex === 'м';

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await resizePhoto(file);
      setPhoto(prev => { if (prev) URL.revokeObjectURL(prev.url); return { blob, url: URL.createObjectURL(blob) }; });
    } catch {
      toast.show(t('photo_big'), { icon: 'warn', pos: 'bottom' });
    }
  };

  const focusField = (f: Field) => {
    const target = { year: 'f-yy', seq: 'f-seq', text: 'f-cust', fullYear: 'f-year', future: mode === 'std' ? 'f-yy' : 'f-year', older: mode === 'std' ? 'f-yy' : 'f-year', herd: 'f-herd' }[f];
    setTimeout(() => document.getElementById(target)?.focus(), 0);
  };

  const submit = async () => {
    if (busy) return;
    const errs: Partial<Record<Field, true>> = {};
    let first: Field | null = null;
    const flag = (f: Field) => { errs[f] = true; first ??= f; };

    if (!editing) {
      const e: BrandError | null = validateBrand(mode === 'std' ? { mode: 'std', yy: yyN, seq: seqN } : { mode: 'custom', text: custom, year: parseInt(fullYear, 10) });
      if (e) flag(e);
      else if (child && (mode === 'std' ? 2000 + yyN : parseInt(fullYear, 10)) > child.birth_year - MIN_PARENT_AGE) flag('older');
    }
    if (!herdId) flag('herd');
    setErrors(errs);
    setFormErr(null);
    if (first) { focusField(first); return; }
    if (isDup) { setFormErr(t('e_dup', { brand })); return; }

    setBusy(true);
    try {
      if (editing) {
        const next: Partial<HorseInput> = {
          herd_id: herdId, sex, name: name.trim() || null, breed: breed.trim() || null, color: color.trim() || null,
          notes: notes.trim() || null, sire_id: sireId, dam_id: damId, is_public: isPublic, is_lead: canLead && isLead,
        };
        const patch: Partial<HorseInput> = {};
        for (const k of Object.keys(next) as (keyof HorseInput)[]) if (next[k] !== original[k]) (patch as Record<string, unknown>)[k] = next[k];
        if (Object.keys(patch).length) await store.updateHorse(original.id, patch);
        if (photo) await store.setPhoto(original.id, photo.blob);
        toast.show(t(online ? 'saved' : 'saved_off'), { pos: 'bottom' });
        leave();
        return;
      }
      const b = buildBrand(mode === 'std' ? { mode: 'std', yy: yyN, seq: seqN } : { mode: 'custom', text: custom, year: parseInt(fullYear, 10) });
      const input: HorseInput = {
        herd_id: herdId, brand: b.brand, sequence_no: b.sequence_no, birth_year: b.birth_year, sex,
        name: name.trim() || null, breed: breed.trim() || null, color: color.trim() || null,
        sire_id: sireId, dam_id: damId, photo_url: null, notes: notes.trim() || null,
        is_public: isPublic, is_lead: canLead && isLead,
        died_at: null, disposition: 'alive', disposition_notes: null, disposed_at: null,
      };
      const newId = await store.createHorse(input, photo?.blob);
      if (child) await store.updateHorse(child.id, role === 'father' ? { sire_id: newId } : { dam_id: newId });
      prefs.lastHerd.set(herdId);
      setStamp(true);
      await sleep(reducedMotion() ? 450 : 1300);
      toast.show(t(online ? 'saved' : 'saved_off'), { pos: 'bottom' });
      leave();
    } catch {
      setStamp(false);
      setBusy(false);
      setFormErr(t('e_save'));
    }
  };

  /** Back to where the person came from; when the form was opened directly, to the closest page. */
  const leave = () => {
    const stack = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (stack > 0) { nav(-1); return; }
    const of = original ?? child;
    nav(of ? `/horse/${of.id}` : herdId ? `/herd/${herdId}` : '/', { replace: true });
  };

  const remove = async () => {
    if (!original) return;
    const stack = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    await store.deleteHorse(original.id);
    toast.show(t('deleted'), { pos: 'bottom' });
    // The detail page underneath is gone too, so skip over it.
    if (stack >= 2) nav(-2); else nav(original.herd_id ? `/herd/${original.herd_id}` : '/', { replace: true });
  };

  const err = (f: Field, key: Parameters<typeof t>[0]): ReactNode => errors[f]
    ? <span className="help err" role="alert"><Ic i={WarningCircle} w="fill" size={16} />{t(key)}</span>
    : null;
  const sexOf = (s: Sex) => (s === 'ж' ? 'f' : 'm');
  const photoSrc = photo?.url ?? original?.photo_url ?? null;

  return (
    <Screen>
      <div className="scroll with-cta">
        <div className="stag">
          <div className="navbar" style={{ ['--i' as string]: 0 }}>
            <button className="gbtn" onClick={leave} aria-label={t('a_close')}><Ic i={editing ? CaretLeft : X} w="bold" size={22} /></button>
            <div className="ttl">{t(editing ? 'edit_t' : 'add_t')}</div>
            <span style={{ width: 46 }} />
          </div>

          {child && (
            <p className="help" style={{ margin: '-4px 0 14px', textAlign: 'center' }}>
              {t(role === 'father' ? 'as_father' : 'as_mother', { horse: `${child.brand} ${child.name?.trim() ?? ''}`.trim() })}
            </p>
          )}

          {!editing && (
            <div className="seg wide" style={{ marginBottom: 14, ['--i' as string]: 0 }} role="group" aria-label={t('brand')}>
              <button type="button" aria-pressed={mode === 'std'} onClick={() => setMode('std')}>{t('b_std')}</button>
              <button type="button" aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>{t('b_custom')}</button>
            </div>
          )}

          <div className="card builder" style={{ ['--i' as string]: 1 }}>
            <BigPlate mark={plate} className={`${mode === 'std' || editing ? sexOf(sex) : 'm'}${ghost ? ' ghost' : ''}`} aria-label={t('brand')} />

            {editing && <span className="help">{t('brand_fixed')}</span>}

            {mode === 'std' && (
              <>
                <span className={`sexline ${sexOf(sex)}`}>
                  <Ic i={sex === 'ж' ? GenderFemale : GenderMale} w="bold" size={18} />
                  {sexPick || child ? t(sex === 'ж' ? 'sex_f' : 'sex_m') : t(sex === 'ж' ? 'auto_f' : 'auto_m')}
                </span>
                {!editing && (
                  <div className="steppers">
                    <div className="stepper">
                      <label htmlFor="f-yy">{t('year')}</label>
                      <div className="ctl">
                        <button type="button" onClick={() => stepYy(-1)} aria-label={`${t('year')}: ${t('a_minus')}`}><Ic i={Minus} w="bold" size={20} /></button>
                        <input id="f-yy" inputMode="numeric" autoComplete="off" placeholder="--" value={yy} aria-invalid={!!errors.year}
                          onChange={e => { const v = digits(e.target.value, 2); setYy(v); if (v.length === 2) suggestSeq(parseInt(v, 10)); }}
                          onBlur={() => { if (yy.length === 1) setYy(pad2(Number(yy))); }} />
                        <button type="button" onClick={() => stepYy(1)} aria-label={`${t('year')}: ${t('a_plus')}`}><Ic i={Plus} w="bold" size={20} /></button>
                      </div>
                    </div>
                    <div className="stepper">
                      <label htmlFor="f-seq">{t('no')}</label>
                      <div className="ctl">
                        <button type="button" onClick={() => stepSeq(-1)} aria-label={`${t('no')}: ${t('a_minus')}`}><Ic i={Minus} w="bold" size={20} /></button>
                        <input id="f-seq" inputMode="numeric" autoComplete="off" placeholder="--" value={seq} aria-invalid={!!errors.seq}
                          onChange={e => { setSeqTouched(true); setSeq(digits(e.target.value, 5)); }} />
                        <button type="button" onClick={() => stepSeq(1)} aria-label={`${t('no')}: ${t('a_plus')}`}><Ic i={Plus} w="bold" size={20} /></button>
                      </div>
                    </div>
                  </div>
                )}
                {!editing && (errors.year || errors.seq || errors.future || errors.older) && (
                  <div style={{ display: 'grid', gap: 4, width: '100%', textAlign: 'left' }}>{err('year', 'e_year')}{err('future', 'e_future')}{err('older', 'e_older')}{err('seq', 'e_seq')}</div>
                )}
                {!child && <button type="button" className="link" style={{ minHeight: 0 }} aria-expanded={sexOpen} onClick={() => setSexOpen(o => !o)}>{t('sex_change')}</button>}
                {!child && sexOpen && <SexSeg sex={sex} onPick={s => setSexPick(s === autoSex ? null : s)} />}
              </>
            )}

            {mode === 'custom' && (
              <div style={{ display: 'grid', gap: 16, width: '100%', textAlign: 'left' }}>
                {!editing && (
                  <>
                    <div className="field">
                      <label htmlFor="f-cust">{t('cust_l')}</label>
                      <input id="f-cust" className="input" value={custom} maxLength={14} placeholder={t('cust_ph')} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                        aria-invalid={!!errors.text} onChange={e => setCustom(e.target.value)} />
                      {err('text', 'e_text')}
                    </div>
                    <div className="field">
                      <label htmlFor="f-year">{t('year_full')}</label>
                      <input id="f-year" className="input" inputMode="numeric" value={fullYear} autoComplete="off" aria-invalid={!!errors.fullYear}
                        onChange={e => setFullYear(digits(e.target.value, 4))} />
                      {err('fullYear', 'e_full_year')}
                      {err('future', 'e_future')}
                      {err('older', 'e_older')}
                    </div>
                  </>
                )}
                {!child && <div className="field"><span className="lab">{t('sex_l')}</span><SexSeg sex={sex} onPick={setSexPick} /></div>}
              </div>
            )}
          </div>
          {isDup && !busy && <p className="help err" role="alert" style={{ marginTop: 10 }}><Ic i={WarningCircle} w="fill" size={16} />{t('e_dup', { brand })}</p>}

          <div style={{ display: 'grid', gap: 18, marginTop: 22, ['--i' as string]: 2 }}>
            <div className="field">
              <label htmlFor="f-name">{t('name_l')} <small>{t('opt')}</small></label>
              <input id="f-name" className="input" value={name} maxLength={60} autoComplete="off" autoCapitalize="sentences" onChange={e => setName(e.target.value)} />
            </div>

            <PickRow
              k={t('father')} onClick={() => setPop('sire')}
              lead={sire ? <Avatar horse={sire} small /> : <span className="av sm m"><Ic i={HorseIcon} w="fill" size={22} /></span>}
              v={sire ? <>{horseTitle(sire)}&nbsp;&nbsp;<span className="cross">{sire.brand}</span></> : <span className="mut">{t('pick')}</span>}
            />
            <PickRow
              k={t('mother')} onClick={() => setPop('dam')}
              lead={dam ? <Avatar horse={dam} small /> : <span className="av sm f"><Ic i={HorseIcon} w="fill" size={22} /></span>}
              v={dam ? <>{horseTitle(dam)}&nbsp;&nbsp;<span className="cross">{dam.brand}</span></> : <span className="mut">{t('pick')}</span>}
            />
            <div className="field">
              <PickRow
                id="f-herd" k={t('herd')} onClick={() => setPop('herd')} invalid={!!errors.herd}
                lead={<span className="av sm" style={{ color: 'var(--tx2)' }}><Ic i={MapPin} w="fill" size={22} /></span>}
                v={herd ? herd.name : <span className="mut">{t('pick')}</span>}
              />
              {err('herd', 'e_herd')}
            </div>

            <div className="grid2">
              <div className="field">
                <label htmlFor="f-breed">{t('breed_l')} <small>{t('opt')}</small></label>
                <input id="f-breed" className="input" value={breed} maxLength={40} autoComplete="off" onChange={e => setBreed(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="f-color">{t('color_l')} <small>{t('opt')}</small></label>
                <input id="f-color" className="input" value={color} maxLength={40} autoComplete="off" onChange={e => setColor(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="f-notes">{t('notes_l')} <small>{t('opt')}</small></label>
              <textarea id="f-notes" className="input" value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} />
            </div>

            {backend.photosEnabled && (
              <div>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                {photoSrc ? (
                  <div className="photo-prev">
                    <Photo src={photoSrc} fallback={<span />} />
                    <Btn kind="alt" size="sm" type="button" onClick={() => fileRef.current?.click()} icon={<Ic i={Camera} size={18} />}>{t('photo_change')}</Btn>
                  </div>
                ) : (
                  <button type="button" className="photo-add" onClick={() => fileRef.current?.click()}><Ic i={Camera} size={30} />{t('photo_add')}</button>
                )}
              </div>
            )}

            <div className="list">
              {canLead && <SwitchRow title={t('lead_l')} desc={t('lead_d')} on={isLead} onChange={setIsLead} />}
              <SwitchRow title={t('public_l')} desc={t('public_d')} on={isPublic} onChange={setIsPublic} />
            </div>

            {formErr && <div className="formerr" role="alert"><Ic i={WarningCircle} w="fill" size={20} />{formErr}</div>}

            {editing && (
              <Btn kind="ghost" className="danger" type="button" onClick={() => setPop('delete')} icon={<Ic i={Trash} size={20} />}>{t('del_horse')}</Btn>
            )}
          </div>
        </div>
      </div>

      <div className="cta-bar">
        <Btn block onClick={() => void submit()} disabled={busy} icon={<Ic i={Stamp} w="fill" size={24} />}>{t('save_horse')}</Btn>
      </div>

      {stamp && (
        <div className="stamp" aria-hidden="true">
          <BigPlate mark={brand} className={mode === 'std' ? sexOf(sex) : 'm'} />
        </div>
      )}

      {(pop === 'sire' || pop === 'dam') && (
        <ParentPicker
          role={pop === 'sire' ? 'father' : 'mother'} current={pop === 'sire' ? sireId : damId} forHorse={original?.id} childYear={childYear} herdId={herdId}
          onClose={() => setPop(null)}
          onPick={pid => { if (pop === 'sire') setSireId(pid); else setDamId(pid); setPop(null); }}
        />
      )}
      {pop === 'herd' && (
        <Sheet title={t('herd_pick_t')} onClose={() => setPop(null)}>
          <div className="body">
            <div className="opts" role="radiogroup" aria-label={t('herd_pick_t')}>
              {idx.herds.map(h => (
                <button key={h.id} type="button" className="opt" role="radio" aria-checked={herdId === h.id} onClick={() => { setHerdId(h.id); setErrors(e => ({ ...e, herd: undefined })); setPop(null); }}>
                  <Ic i={MapPin} w={herdId === h.id ? 'fill' : 'regular'} size={22} />
                  <span style={{ textAlign: 'left', minWidth: 0 }}>{h.name}{h.location && <small style={{ display: 'block', color: 'var(--tx3)', fontWeight: 500, fontSize: 13.5 }}>{h.location}</small>}</span>
                </button>
              ))}
            </div>
            <Btn kind="ghost" block style={{ marginTop: 10 }} onClick={() => setPop('newherd')} icon={<Ic i={Plus} w="bold" size={20} />}>{t('herd_add')}</Btn>
          </div>
        </Sheet>
      )}
      {pop === 'newherd' && <HerdFormSheet onClose={() => setPop(null)} onSaved={hid => { setHerdId(hid); setErrors(e => ({ ...e, herd: undefined })); }} />}
      {pop === 'delete' && original && (
        <ConfirmSheet title={t('del_horse_t')} text={t('del_horse_d', { name: horseTitle(original) })} confirm={t('yes_sure')} onClose={() => setPop(null)} onConfirm={() => void remove()} />
      )}
    </Screen>
  );
}

function SexSeg({ sex, onPick }: { sex: Sex; onPick: (s: Sex) => void }) {
  const { t } = useI18n();
  return (
    <div className="seg wide" role="group" aria-label={t('sex_l')} style={{ width: '100%' }}>
      <button type="button" aria-pressed={sex === 'м'} onClick={() => onPick('м')}><Ic i={GenderMale} w="bold" size={18} />{t('sex_m')}</button>
      <button type="button" aria-pressed={sex === 'ж'} onClick={() => onPick('ж')}><Ic i={GenderFemale} w="bold" size={18} />{t('sex_f')}</button>
    </div>
  );
}

function PickRow({ k, v, lead, onClick, id, invalid }: { k: string; v: ReactNode; lead: ReactNode; onClick: () => void; id?: string; invalid?: boolean }) {
  return (
    <button type="button" id={id} className="pick" onClick={onClick} style={invalid ? { borderColor: 'var(--bad)' } : undefined}>
      {lead}
      <span style={{ minWidth: 0, textAlign: 'left' }}><div className="k">{k}</div><div className="v">{v}</div></span>
      <Ic i={CaretDown} w="bold" size={18} className="mut" />
    </button>
  );
}

function SwitchRow({ title, desc, on, onChange }: { title: string; desc: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="li" style={{ padding: '12px 18px' }} onClick={() => onChange(!on)}>
      <span className="grow" style={{ textAlign: 'left' }}><div className="lt">{title}</div><div className="ld" style={{ lineHeight: 1.35 }}>{desc}</div></span>
      <span className="switch" aria-checked={on} aria-hidden="true" />
    </button>
  );
}
