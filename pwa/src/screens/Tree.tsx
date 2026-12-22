import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useEnsureHorses, useIndex, useLoad, useLookup, useResolving, useStore } from '@/core/data';
import { brandSize, buildTreeNodes, horseTitle, layoutTree, NODE_H, NODE_W, type TreeNode } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { prefs } from '@/core/prefs';
import { useToast } from '@/core/toast';
import { Btn } from '@/ui/bits';
import { CaretLeft, Horse as HorseIcon, Ic, PlusCircle, Printer } from '@/ui/icons';
import { ParentPicker } from '@/ui/ParentPicker';
import { Screen, useBack } from '@/ui/Screen';
import { Empty, Skeleton } from '@/ui/shared';

type Gens = 3 | 4;

export default function Tree() {
  const { id = '' } = useParams();
  const { t, date } = useI18n();
  const nav = useNavigate();
  const back = useBack(`/horse/${id}`);
  const idx = useIndex();
  const load = useLoad();
  const lookup = useLookup();
  const store = useStore();
  const toast = useToast();
  const [gens, setGens] = useState<Gens>(() => (prefs.get('sh.gens') === '3' ? 3 : 4));
  const [pick, setPick] = useState<{ child: string; role: 'father' | 'mother' } | null>(null);

  const root = lookup(id);
  useEnsureHorses([id]);
  const resolving = useResolving(id);

  const nodes = useMemo(() => (root ? buildTreeNodes(root.id, lookup, gens) : []), [root, lookup, gens]);
  // Ancestors that belong to other people are fetched one generation at a time.
  useEnsureHorses(nodes.filter(n => n.id && !n.horse).map(n => n.id));
  const layout = useMemo(() => layoutTree(nodes, gens), [nodes, gens]);

  const setGen = (g: Gens) => { prefs.set('sh.gens', String(g)); setGens(g); };
  const childOf = (n: TreeNode) => nodes.find(x => x.g === n.g - 1 && x.i === n.i >> 1)?.horse ?? null;

  let body;
  if (!root) {
    body = resolving || load === 'loading'
      ? <div style={{ padding: '10px 20px' }}><Skeleton h={300} r={28} /></div>
      : <Empty bad icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('horse_gone')} text={t('horse_gone_s')}><Btn style={{ marginTop: 14 }} onClick={() => nav('/', { replace: true })}>{t('tab_herds')}</Btn></Empty>;
  } else {
    body = (
      <div className="treewrap" tabIndex={-1}>
        <div className="canvas" style={{ width: layout.width, height: layout.height }}>
          <svg className="links" width={layout.width} height={layout.height} aria-hidden="true">
            {layout.links.map(l => <path key={l.key} d={l.d} />)}
          </svg>
          {nodes.map(n => {
            const p = layout.pos(n);
            const style = { left: p.x, top: p.y, ['--g' as string]: n.g, width: NODE_W, height: NODE_H };
            if (n.horse) {
              const h = n.horse;
              return (
                <button key={`${n.g}_${n.i}`} className={`node ${h.sex === 'ж' ? 'f' : 'm'} ${n.g === 0 ? 'self' : ''}`.trim()} style={style}
                  onClick={() => (n.g === 0 ? back() : nav(`/horse/${h.id}`))}>
                  <span className={`b ${brandSize(h.brand)}`.trim()}>{h.brand}</span><span className="n">{h.name?.trim() || t('unnamed')}</span>
                </button>
              );
            }
            const child = childOf(n);
            const editable = !!child && idx.horsesById.has(child.id) && !n.id;
            return (
              <button key={`${n.g}_${n.i}`} className="node unk" style={{ ...style, opacity: editable || n.id ? 1 : 0.6 }} disabled={!editable}
                onClick={() => child && setPick({ child: child.id, role: n.i % 2 === 0 ? 'father' : 'mother' })}>
                {editable && <Ic i={PlusCircle} size={20} />}{n.id ? '…' : editable ? t('add_anc') : t('pk_none')}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const picked = pick ? idx.horsesById.get(pick.child) : undefined;
  return (
    <Screen>
      <div className="pad" style={{ paddingTop: 'calc(var(--top) + 10px)' }}>
        <div className="navbar" style={{ marginBottom: 14 }}>
          <button className="gbtn" onClick={back} aria-label={t('a_back')}><Ic i={CaretLeft} w="bold" size={22} /></button>
          <div className="ttl">
            {t('tree_t')}
            {root && <div className="sub2" style={{ fontSize: 13.5, fontWeight: 500 }}>{root.name?.trim() || t('unnamed')} <span className="num" style={{ fontSize: 16 }}>{root.brand}</span></div>}
          </div>
          <button className="gbtn" onClick={() => window.print()} aria-label={t('a_print')} disabled={!root}><Ic i={Printer} w="bold" size={22} /></button>
        </div>
        <div className="seg wide" style={{ marginBottom: 12 }} role="group" aria-label={t('tree_t')}>
          <button aria-pressed={gens === 3} onClick={() => setGen(3)}>{t('gen3')}</button>
          <button aria-pressed={gens === 4} onClick={() => setGen(4)}>{t('gen4')}</button>
        </div>
      </div>
      {root && <div className="print-only" style={{ padding: '0 0 12px' }}><h1 style={{ fontSize: 22, margin: 0 }}>{horseTitle(root)} {root.brand}</h1><p style={{ margin: '4px 0 0' }}>{date(new Date())}</p></div>}
      {body}
      {pick && picked && (
        <ParentPicker
          role={pick.role} current={null} forHorse={picked.id} onClose={() => setPick(null)}
          onCreate={() => nav(`/horse/new?for=${picked.id}&as=${pick.role}`)}
          onPick={pid => {
            void store.updateHorse(picked.id, pick.role === 'father' ? { sire_id: pid } : { dam_id: pid });
            toast.show(t('parent_set'), { pos: 'bottom' });
            setPick(null);
          }}
        />
      )}
    </Screen>
  );
}
