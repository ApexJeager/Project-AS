import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { pluralize } from '../utils';
import { useAppContext } from '../AppContext';
import { api } from '../services/api';
import { DatabaseTable } from '../types';
import { RANK_SYSTEM } from '../constants/ranks';
import {
  Table2,
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  User,
  Clock,
  FileText,
  Database as DbIcon,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

type RawRow = Record<string, unknown>;
type Mode = 'create' | 'edit';

const TABLES: DatabaseTable[] = ['users', 'children', 'daily_gradings', 'attendances', 'monthly_reports'];

const TABLE_LABELS: Record<DatabaseTable, string> = {
  users: 'Utilisateurs',
  children: 'Enfants',
  daily_gradings: 'Évaluations quotidiennes',
  attendances: 'Présences',
  monthly_reports: 'Rapports mensuels',
};

const TABLE_ICONS: Record<DatabaseTable, React.ElementType> = {
  users: User,
  children: User,
  daily_gradings: Clock,
  attendances: DbIcon,
  monthly_reports: FileText,
};

/** Columns are fixed per table, so the forms work even when a table is empty. */
const COLUMNS: Record<DatabaseTable, readonly string[]> = {
  users: ['name', 'role', 'color_group'],
  children: ['first_name', 'last_name', 'color_group', 'status', 'current_rank', 'qualification_progress', 'total_accumulated_points'],
  daily_gradings: ['child_id', 'date', 'presence', 'punctuality', 'good_behavior', 'verse_of_the_day', 'bible', 'cleanliness', 'scarf', 'visitors_count', 'total_day_points', 'recorded_by'],
  attendances: ['child_id', 'date', 'status', 'recorded_by_user_id'],
  monthly_reports: ['color_group', 'month_year', 'status', 'content', 'updated_at'],
};

/** Computed or audit fields: never typed by hand. */
const COMPUTED_FIELDS: Record<DatabaseTable, readonly string[]> = {
  users: [],
  children: ['total_accumulated_points'],
  daily_gradings: ['total_day_points', 'recorded_by'],
  attendances: ['recorded_by_user_id'],
  monthly_reports: ['updated_at'],
};

/** Fields that identify a row: set on creation, read-only afterwards. */
const IMMUTABLE_AFTER_CREATE: Record<DatabaseTable, readonly string[]> = {
  users: [],
  children: [],
  daily_gradings: ['child_id', 'date'],
  attendances: ['child_id', 'date'],
  monthly_reports: [],
};

const BOOLEAN_FIELDS = new Set(['presence', 'punctuality', 'good_behavior', 'verse_of_the_day', 'bible', 'cleanliness', 'scarf']);
const NUMBER_FIELDS = new Set(['visitors_count']);
const LONG_TEXT_FIELDS = new Set(['content']);
const GROUPS = ['Red', 'Green', 'Yellow', 'Blue'] as const;
const RANK_OPTIONS = ['Recruit', ...RANK_SYSTEM.map(rank => rank.title)];

const SELECT_FIELDS: Record<DatabaseTable, Record<string, readonly string[]>> = {
  users: { role: ['Dev', 'Admin', 'Pilote', 'Co-Pilote', 'Helper'], color_group: GROUPS },
  children: { color_group: GROUPS, status: ['Recruit', 'Qualified Astronaute'], current_rank: RANK_OPTIONS },
  daily_gradings: {},
  attendances: { status: ['Present', 'Absent'] },
  monthly_reports: { color_group: GROUPS, status: ['Draft', 'Submitted', 'Reviewed'] },
};

const INPUT_TYPES: Record<string, string> = { date: 'date', month_year: 'month' };

const DEFAULT_PROGRESS = { consecutive_weeks: 0, recited_astronaut_verse: false, recited_motto: false, recited_nt_books: false };

const CREATE_DEFAULTS: Record<DatabaseTable, RawRow> = {
  users: { role: 'Pilote', color_group: 'Red' },
  children: { color_group: 'Red', status: 'Recruit', current_rank: 'Recruit', qualification_progress: DEFAULT_PROGRESS },
  daily_gradings: {
    presence: false, punctuality: false, good_behavior: false, verse_of_the_day: false,
    bible: false, cleanliness: false, scarf: false, visitors_count: 0,
  },
  attendances: { status: 'Present' },
  monthly_reports: { color_group: 'Red', status: 'Draft', content: '' },
};

const LABELS: Record<string, string> = {
  name: 'Nom complet',
  role: 'Rôle',
  color_group: 'Groupe de couleur',
  pinCode: 'Code PIN (4 chiffres)',
  first_name: 'Prénom',
  last_name: 'Nom',
  status: 'Statut',
  current_rank: 'Rang actuel',
  qualification_progress: 'Qualification',
  total_accumulated_points: 'Points cumulés',
  child_id: 'ID enfant',
  date: 'Date',
  presence: 'Présence',
  punctuality: 'Ponctualité',
  good_behavior: 'Bon comportement',
  verse_of_the_day: 'Verset du jour',
  bible: 'Bible',
  cleanliness: 'Propreté',
  scarf: 'Foulard',
  visitors_count: 'Visiteurs',
  total_day_points: 'Points du jour',
  recorded_by: 'Saisi par',
  recorded_by_user_id: 'Saisi par',
  month_year: 'Mois',
  content: 'Contenu du rapport',
  updated_at: 'Mis à jour',
};

const OPTION_LABELS: Record<string, string> = {
  Draft: 'Brouillon',
  Submitted: 'Soumis',
  Reviewed: 'Validé',
  Present: 'Présent',
  Absent: 'Absent',
  Recruit: 'Recrue',
  'Qualified Astronaute': 'Astronaute qualifié',
  Dev: 'Développeur',
  Admin: 'Administrateur',
  Pilote: 'Pilote',
  'Co-Pilote': 'Co-Pilote',
  Helper: 'Assistant',
  Red: 'Rouge',
  Green: 'Vert',
  Yellow: 'Jaune',
  Blue: 'Bleu',
};

const ID_PATTERN = /^[A-Za-z0-9_-]{1,120}$/;
const inputClass = 'w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300';
const compactInputClass = 'h-9 w-full min-w-[110px] rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300';

function labelFor(field: string): string {
  return LABELS[field] ?? field.replace(/_/g, ' ');
}

function isGlobalRole(role: unknown): boolean {
  return role === 'Dev' || role === 'Admin';
}

function asProgress(value: unknown): typeof DEFAULT_PROGRESS {
  return { ...DEFAULT_PROGRESS, ...(value && typeof value === 'object' && !Array.isArray(value) ? value as object : {}) };
}

function formatCell(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field === 'qualification_progress') {
    const progress = asProgress(value);
    const recited = [progress.recited_astronaut_verse, progress.recited_motto, progress.recited_nt_books].filter(Boolean).length;
    return `${progress.consecutive_weeks}/3 sem. · ${recited}/3 récitations`;
  }
  if (typeof value === 'string' && OPTION_LABELS[value]) return OPTION_LABELS[value];
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Converts form values into what the API expects (numbers, null group for global roles). */
function normalizeForSave(table: DatabaseTable, values: RawRow, mode: Mode): RawRow {
  const result: RawRow = { id: typeof values.id === 'string' ? values.id.trim() : values.id };
  for (const field of COLUMNS[table]) {
    if (COMPUTED_FIELDS[table].includes(field)) continue;
    if (mode === 'edit' && IMMUTABLE_AFTER_CREATE[table].includes(field)) continue;
    let value = values[field];
    if (NUMBER_FIELDS.has(field)) value = Number(value) || 0;
    if (BOOLEAN_FIELDS.has(field)) value = value === true;
    if (field === 'qualification_progress') value = asProgress(value);
    if (typeof value === 'string' && field !== 'content') value = value.trim();
    result[field] = value;
  }
  if (table === 'users') {
    if (isGlobalRole(result.role)) result.color_group = null;
    if (mode === 'create' || (typeof values.pinCode === 'string' && values.pinCode !== '')) result.pinCode = values.pinCode;
  }
  return result;
}

function validate(table: DatabaseTable, values: RawRow, mode: Mode): string | null {
  if (mode === 'create' && !ID_PATTERN.test(String(values.id ?? ''))) {
    return 'Identifiant invalide (lettres, chiffres, _ ou -, 120 caractères max).';
  }
  const hasText = (field: string) => typeof values[field] === 'string' && (values[field] as string).trim().length > 0;
  const inOptions = (field: string) => (SELECT_FIELDS[table][field] ?? []).includes(String(values[field] ?? ''));

  switch (table) {
    case 'users':
      if (!hasText('name')) return 'Le nom est requis.';
      if (!inOptions('role')) return 'Rôle invalide.';
      if (!isGlobalRole(values.role) && !inOptions('color_group')) return 'Groupe de couleur requis pour ce rôle.';
      if ((mode === 'create' || values.pinCode) && !/^\d{4}$/.test(String(values.pinCode ?? ''))) {
        return 'Le code PIN doit comporter exactement 4 chiffres.';
      }
      return null;
    case 'children':
      if (!hasText('first_name') || !hasText('last_name')) return 'Prénom et nom requis.';
      if (!inOptions('color_group')) return 'Groupe invalide.';
      if (!inOptions('status')) return 'Statut invalide.';
      if (!inOptions('current_rank')) return 'Rang invalide.';
      return null;
    case 'daily_gradings': {
      if (mode === 'create' && !ID_PATTERN.test(String(values.child_id ?? ''))) return 'ID enfant invalide.';
      if (mode === 'create' && !/^\d{4}-\d{2}-\d{2}$/.test(String(values.date ?? ''))) return 'Date invalide.';
      const visitors = Number(values.visitors_count ?? 0);
      if (!Number.isInteger(visitors) || visitors < 0 || visitors > 100) return 'Nombre de visiteurs invalide (0-100).';
      return null;
    }
    case 'attendances':
      if (mode === 'create' && !ID_PATTERN.test(String(values.child_id ?? ''))) return 'ID enfant invalide.';
      if (mode === 'create' && !/^\d{4}-\d{2}-\d{2}$/.test(String(values.date ?? ''))) return 'Date invalide.';
      if (!inOptions('status')) return 'Statut de présence invalide.';
      return null;
    case 'monthly_reports':
      if (!inOptions('color_group')) return 'Groupe invalide.';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(values.month_year ?? ''))) return 'Mois invalide (AAAA-MM).';
      if (typeof values.content !== 'string' || values.content.length > 50_000) return 'Contenu invalide (50 000 caractères max).';
      if (!inOptions('status')) return 'Statut de rapport invalide.';
      return null;
    default:
      return null;
  }
}

interface FieldEditorProps {
  table: DatabaseTable;
  field: string;
  values: RawRow;
  onChange: (field: string, value: unknown) => void;
  compact?: boolean;
}

function FieldEditor({ table, field, values, onChange, compact = false }: FieldEditorProps) {
  const value = values[field];
  const className = compact ? compactInputClass : inputClass;
  const options = SELECT_FIELDS[table][field];

  if (BOOLEAN_FIELDS.has(field)) {
    return (
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={value === true}
          onChange={e => onChange(field, e.target.checked)}
          className="rounded border-slate-300 bg-white text-rose-600 focus:ring-rose-500 focus:ring-1"
        />
        {!compact && labelFor(field)}
      </label>
    );
  }

  if (field === 'qualification_progress') {
    const progress = asProgress(value);
    const update = (key: keyof typeof DEFAULT_PROGRESS, next: number | boolean) => onChange(field, { ...progress, [key]: next });
    return (
      <div className="flex flex-col gap-1.5 text-xs text-slate-600">
        <label className="flex items-center gap-2">
          Semaines
          <select
            value={progress.consecutive_weeks}
            onChange={e => update('consecutive_weeks', Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          >
            {[0, 1, 2, 3].map(week => <option key={week} value={week}>{week}/3</option>)}
          </select>
        </label>
        {([
          ['recited_astronaut_verse', 'Verset 2 Tim 2:16'],
          ['recited_motto', 'Devise'],
          ['recited_nt_books', '27 livres du NT'],
        ] as const).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={progress[key]}
              onChange={e => update(key, e.target.checked)}
              className="rounded border-slate-300 bg-white text-rose-600 focus:ring-rose-500 focus:ring-1"
            />
            {label}
          </label>
        ))}
      </div>
    );
  }

  if (options) {
    const allowNone = table === 'users' && field === 'color_group';
    const disabled = allowNone && isGlobalRole(values.role);
    return (
      <select
        value={disabled ? '' : String(value ?? '')}
        onChange={e => onChange(field, e.target.value === '' ? null : e.target.value)}
        disabled={disabled}
        className={`${className} disabled:bg-slate-50 disabled:text-slate-400`}
      >
        {(allowNone || value === undefined || value === null || value === '') && (
          <option value="">{allowNone ? 'Aucun (Dev / Admin)' : 'Sélectionner…'}</option>
        )}
        {options.map(option => <option key={option} value={option}>{OPTION_LABELS[option] ?? option}</option>)}
      </select>
    );
  }

  if (NUMBER_FIELDS.has(field)) {
    return (
      <input
        type="number"
        min={0}
        max={100}
        step={1}
        value={value === undefined || value === null ? '' : String(value)}
        onChange={e => onChange(field, e.target.value === '' ? '' : Number(e.target.value))}
        className={className}
      />
    );
  }

  if (LONG_TEXT_FIELDS.has(field)) {
    return (
      <textarea
        value={String(value ?? '')}
        onChange={e => onChange(field, e.target.value)}
        rows={compact ? 3 : 6}
        maxLength={50_000}
        className={compact ? `${compactInputClass} h-auto min-w-[220px]` : 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300'}
      />
    );
  }

  return (
    <input
      type={INPUT_TYPES[field] ?? 'text'}
      value={String(value ?? '')}
      onChange={e => onChange(field, e.target.value)}
      className={className}
    />
  );
}

export default function SupabaseTableManager() {
  const { currentUser, addToast, refreshData } = useAppContext();
  const isDev = currentUser.role === 'Dev';

  const [table, setTable] = useState<DatabaseTable>('users');
  const [rows, setRows] = useState<RawRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<RawRow>({});
  const [createValues, setCreateValues] = useState<RawRow>({});
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ table: DatabaseTable; id: string } | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api.getDatabaseRows(table));
    } catch (error) {
      addToast('warning', 'Échec du chargement', error instanceof Error ? error.message : 'Impossible de charger les lignes.');
    } finally {
      setLoading(false);
    }
    // addToast is recreated on every render; depending on it would reload in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table]);

  useEffect(() => {
    setEditingId(null);
    setEditValues({});
    void loadRows();
  }, [loadRows]);

  const Icon = TABLE_ICONS[table];
  const columns = COLUMNS[table];

  const filteredRows = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return rows;
    return rows.filter(row => Object.values(row).some(value =>
      value != null && formatCell('', value).toLowerCase().includes(term)));
  }, [rows, search]);

  const isEditable = (field: string, mode: Mode) =>
    !COMPUTED_FIELDS[table].includes(field) && !(mode === 'edit' && IMMUTABLE_AFTER_CREATE[table].includes(field));

  const startEdit = (row: RawRow) => {
    setEditingId(String(row.id));
    setEditValues({ ...row });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const openCreate = () => {
    setCreateValues({ ...CREATE_DEFAULTS[table] });
    setIsCreateOpen(true);
  };

  const closeCreate = () => {
    setIsCreateOpen(false);
    setCreateValues({});
  };

  const handleSave = async (mode: Mode) => {
    const values = mode === 'create' ? createValues : editValues;
    const error = validate(table, values, mode);
    if (error) {
      addToast('warning', 'Données invalides', error);
      return;
    }
    const payload = normalizeForSave(table, values, mode);
    setIsSaving(true);
    try {
      if (mode === 'create') {
        const created = await api.createDatabaseRow(table, payload);
        setRows(prev => [created, ...prev]);
        closeCreate();
        addToast('success', 'Enregistrement créé', `${TABLE_LABELS[table]} : ligne ajoutée.`);
      } else {
        const id = String(values.id);
        const updated = await api.updateDatabaseRow(table, id, payload);
        setRows(prev => prev.map(row => (row.id === id ? updated : row)));
        cancelEdit();
        addToast('success', 'Enregistrement mis à jour', `${TABLE_LABELS[table]} : ligne modifiée.`);
      }
      // Gradings change children's totals: reload the affected rows and the app data.
      if (table === 'daily_gradings') void loadRows();
      void refreshData();
    } catch (saveError) {
      addToast('warning', 'Échec de l\'enregistrement', saveError instanceof Error ? saveError.message : 'Impossible d\'enregistrer.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.deleteDatabaseRow(confirmDelete.table, confirmDelete.id);
      setRows(prev => prev.filter(row => row.id !== confirmDelete.id));
      addToast('info', 'Enregistrement supprimé', `${confirmDelete.id} retiré de la base de données.`);
      setConfirmDelete(null);
      void refreshData();
    } catch (error) {
      addToast('warning', 'Échec de la suppression', error instanceof Error ? error.message : 'Impossible de supprimer.');
    } finally {
      setDeleting(false);
    }
  };

  if (!isDev) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-800">
        Le gestionnaire de base de données est réservé au Développeur.
      </div>
    );
  }

  const busy = loading || isSaving;

  return (
    <section className="mx-auto max-w-[100rem] space-y-6 p-4 pb-24 sm:p-6 lg:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 rounded-xl border border-rose-100 bg-white/80 px-4 py-2.5 card-shadow">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
            <Icon size={18} />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-500">Gestionnaire de base de données</span>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">{TABLE_LABELS[table]}</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Table"
            value={table}
            onChange={e => setTable(e.target.value as DatabaseTable)}
            disabled={busy}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            {TABLES.map(name => <option key={name} value={name}>{TABLE_LABELS[name]}</option>)}
          </select>
          <input
            type="search"
            placeholder="Rechercher…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-10 min-w-[180px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:border-transparent"
          />
          <button
            type="button"
            onClick={openCreate}
            disabled={busy}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white card-shadow transition-colors hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
            title="Ajouter un enregistrement"
            aria-label="Ajouter un enregistrement"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {filteredRows.length === 0 && !loading && (
        <div className="rounded-3xl border border-rose-100/80 bg-rose-50/50 p-16 text-center card-shadow">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-200 bg-rose-100 text-rose-500">
            <Table2 size={30} />
          </div>
          <p className="font-display text-lg font-bold text-slate-700">{search ? 'Aucun résultat' : 'Aucun enregistrement'}</p>
          <p className="mt-1 text-sm text-slate-500">{search ? 'Aucune ligne ne correspond à votre recherche.' : 'Ajoutez un premier enregistrement avec le bouton +.'}</p>
        </div>
      )}

      <div className="rounded-[2rem] border border-rose-100/80 bg-white card-shadow-xl overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="border-b border-rose-100 bg-rose-50/60 text-[10px] font-bold uppercase tracking-[0.16em] text-rose-600">
            <tr>
              <th scope="col" className="px-4 py-3.5">ID</th>
              {columns.map(field => <th key={field} scope="col" className="px-4 py-3.5 whitespace-nowrap">{labelFor(field)}</th>)}
              <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rose-50/60">
            {filteredRows.map(row => {
              const rowId = String(row.id);
              const isEdit = editingId === rowId;
              return (
                <tr key={rowId} className={`transition-colors ${isEdit ? 'bg-rose-50/40' : 'hover:bg-rose-50/40'}`}>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400 truncate max-w-[150px]">{rowId}</td>
                  {columns.map(field => (
                    <td key={field} className="px-4 py-3 align-top">
                      {isEdit && isEditable(field, 'edit') ? (
                        <FieldEditor
                          table={table}
                          field={field}
                          values={editValues}
                          onChange={(name, value) => setEditValues(prev => ({ ...prev, [name]: value }))}
                          compact
                        />
                      ) : BOOLEAN_FIELDS.has(field) ? (
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${row[field] ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${row[field] ? 'bg-rose-600' : 'bg-slate-400'}`} />
                          {row[field] ? 'Oui' : 'Non'}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-600 truncate max-w-[220px] block" title={formatCell(field, row[field])}>{formatCell(field, row[field])}</span>
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right align-top">
                    <div className="flex items-center justify-end gap-1.5">
                      {isEdit ? (
                        <>
                          {table === 'users' && (
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="Nouveau PIN"
                              aria-label="Nouveau code PIN (facultatif)"
                              value={String(editValues.pinCode ?? '')}
                              onChange={e => setEditValues(prev => ({ ...prev, pinCode: e.target.value.replace(/\D/g, '') }))}
                              className="h-9 w-24 rounded-xl border border-slate-200 bg-white px-2 text-xs font-mono"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => void handleSave('edit')}
                            disabled={isSaving}
                            className="flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-600 px-3 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                            Enregistrer
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={isSaving}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-50"
                            title="Annuler"
                            aria-label="Annuler la modification"
                          >
                            <X size={15} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(row)}
                            disabled={busy || editingId !== null}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-white text-xs text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            title="Modifier"
                            aria-label={`Modifier ${rowId}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ table, id: rowId })}
                            disabled={busy || editingId !== null || (table === 'users' && rowId === currentUser.id)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-100 bg-rose-50 text-xs text-rose-500 transition-colors hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            title={table === 'users' && rowId === currentUser.id ? 'Vous ne pouvez pas supprimer votre propre compte' : 'Supprimer'}
                            aria-label={`Supprimer ${rowId}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="border-t border-rose-50/80 p-3 flex items-center justify-between">
          <span className="text-[10px] text-slate-500">
            {filteredRows.length} sur {pluralize(rows.length, 'enregistrement affiché', 'enregistrements affichés')}
          </span>
          <button
            type="button"
            onClick={() => void loadRows()}
            disabled={loading}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            title="Actualiser"
            aria-label="Actualiser"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="create-table-title" className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] border border-rose-100 bg-white p-6 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-8">
            <div className="mb-6 flex items-center gap-4 border-b border-rose-100 pb-5 pr-12">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-500">
                <Plus size={22} />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-500">Nouvel enregistrement</span>
                <h3 id="create-table-title" className="font-display text-xl font-bold tracking-tight text-slate-900">Créer dans {TABLE_LABELS[table]}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">Les points et champs d'audit sont calculés par le serveur.</p>
              </div>
            </div>

            <form onSubmit={e => { e.preventDefault(); void handleSave('create'); }} className="space-y-4">
              <div>
                <label htmlFor="create-id" className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">Identifiant (ID)</label>
                <input
                  id="create-id"
                  type="text"
                  value={String(createValues.id ?? '')}
                  onChange={e => setCreateValues(prev => ({ ...prev, id: e.target.value }))}
                  className={inputClass}
                  placeholder="ex: child_12"
                />
              </div>
              {columns.filter(field => isEditable(field, 'create')).map(field => (
                <div key={field} className="space-y-1.5">
                  {!BOOLEAN_FIELDS.has(field) && (
                    <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{labelFor(field)}</span>
                  )}
                  <FieldEditor
                    table={table}
                    field={field}
                    values={createValues}
                    onChange={(name, value) => setCreateValues(prev => ({ ...prev, [name]: value }))}
                  />
                </div>
              ))}
              {table === 'users' && (
                <div className="space-y-1.5">
                  <label htmlFor="create-pin" className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Code PIN (4 chiffres)</label>
                  <input
                    id="create-pin"
                    type="text"
                    inputMode="numeric"
                    value={String(createValues.pinCode ?? '')}
                    onChange={e => setCreateValues(prev => ({ ...prev, pinCode: e.target.value.replace(/\D/g, '') }))}
                    maxLength={4}
                    className={`${inputClass} font-mono`}
                    placeholder="4 chiffres"
                  />
                </div>
              )}

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCreate}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                >
                  {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                  Créer
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={closeCreate}
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-confirm-title" className="w-full max-w-md rounded-[2rem] border border-rose-100 bg-white p-8 card-shadow-xl animate-in zoom-in duration-200 sm:p-10">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-500">
              <AlertCircle size={26} />
            </div>
            <h3 id="delete-confirm-title" className="font-display text-lg font-bold tracking-tight text-slate-900">
              Supprimer cet enregistrement ?
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              L'enregistrement <strong>{confirmDelete.id}</strong> de la table <strong>{TABLE_LABELS[confirmDelete.table]}</strong> sera définitivement retiré.
              {confirmDelete.table === 'children' && ' Ses évaluations et présences seront aussi supprimées.'} Cette action est irréversible.
            </p>
            <div className="mt-8 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
              >
                {deleting ? <RefreshCw size={16} className="animate-spin" /> : <Trash2 size={16} />}
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
