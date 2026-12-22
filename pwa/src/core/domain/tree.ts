import type { Horse } from './types';

export interface TreeNode {
  /** Generation: 0 is the horse itself, 1 parents, and so on. */
  g: number;
  /** Index inside the generation, top to bottom. Sire is 2*i, dam is 2*i+1. */
  i: number;
  id: string | null;
  horse: Horse | null;
}

export function buildTreeNodes(rootId: string, find: (id: string) => Horse | undefined, gens: number): TreeNode[] {
  const nodes: TreeNode[] = [];
  const rec = (id: string | null, g: number, i: number) => {
    const horse = id ? find(id) ?? null : null;
    nodes.push({ g, i, id, horse });
    if (g + 1 < gens && horse) {
      rec(horse.sire_id, g + 1, 2 * i);
      rec(horse.dam_id, g + 1, 2 * i + 1);
    }
  };
  rec(rootId, 0, 0);
  return nodes;
}

export const NODE_W = 104;
export const NODE_H = 60;
export const GAP_X = 22;

export interface TreeLayout {
  width: number;
  height: number;
  pos: (n: Pick<TreeNode, 'g' | 'i'>) => { x: number; y: number };
  links: { d: string; key: string }[];
}

export function layoutTree(nodes: TreeNode[], gens: number): TreeLayout {
  const height = 2 ** (gens - 1) * (gens === 3 ? 100 : 74);
  const width = gens * NODE_W + (gens - 1) * GAP_X;
  const pos = (n: Pick<TreeNode, 'g' | 'i'>) => ({ x: n.g * (NODE_W + GAP_X), y: (n.i + 0.5) * (height / 2 ** n.g) - NODE_H / 2 });
  const links = nodes
    .filter(n => n.g > 0)
    .map(n => {
      const a = pos({ g: n.g - 1, i: n.i >> 1 });
      const b = pos(n);
      const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2, mx = (x1 + x2) / 2;
      return { key: `${n.g}_${n.i}`, d: `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` };
    });
  return { width, height, pos, links };
}
