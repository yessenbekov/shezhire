export type Sex = 'м' | 'ж';
export type Lang = 'kk' | 'ru';
export type Disposition = 'alive' | 'dead' | 'sold' | 'slaughtered' | 'other';
export type ThemeChoice = 'dark' | 'light';
export type ThemePref = ThemeChoice | 'system';

export interface Herd {
  id: string;
  owner_id: string;
  name: string;
  location: string | null;
  notes: string | null;
  created_at: string;
}

export interface Horse {
  id: string;
  owner_id: string;
  herd_id: string | null;
  brand: string;
  sequence_no: number;
  birth_year: number;
  sex: Sex;
  name: string | null;
  breed: string | null;
  color: string | null;
  sire_id: string | null;
  dam_id: string | null;
  photo_url: string | null;
  notes: string | null;
  is_public: boolean;
  is_lead: boolean;
  died_at: string | null;
  disposition: Disposition | null;
  disposition_notes: string | null;
  disposed_at: string | null;
  created_at: string;
}

/** Row of shezhire_user_settings. Null means "not set, use the default". */
export interface Settings {
  theme: ThemeChoice | null;
  age_names: Record<string, string> | null;
  language: Lang | null;
}

export interface Snapshot {
  herds: Herd[];
  horses: Horse[];
}

export type HorseInput = Omit<Horse, 'id' | 'owner_id' | 'created_at'>;
