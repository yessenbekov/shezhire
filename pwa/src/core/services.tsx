import { createContext, useContext, type ReactNode } from 'react';
import type { Backend } from './backend/types';
import type { KV } from './sync/kv';
import type { DataStore } from './sync/store';

export interface Services {
  backend: Backend;
  kv: KV;
  store: DataStore;
}
const Ctx = createContext<Services | null>(null);

export function ServicesProvider({ value, children }: { value: Services; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useServices(): Services {
  const v = useContext(Ctx);
  if (!v) throw new Error('ServicesProvider is missing');
  return v;
}
