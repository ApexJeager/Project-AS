import React, { useState } from 'react';
import { Child } from '../types';
import { useAppContext } from '../AppContext';
import { isRecruitFullyQualified } from '../constants/ranks';
import { getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getStatusLabel } from '../utils';
import { Rocket, ShieldCheck, X, Calendar, Award, Check } from 'lucide-react';

interface RecruitQualificationModalProps {
  child: Child | null;
  isOpen: boolean;
  onClose: () => void;
  key?: React.Key;
}

export default function RecruitQualificationModal({ child, isOpen, onClose }: RecruitQualificationModalProps) {
  const { updateRecruitProgress } = useAppContext();
  const progress = child?.qualification_progress || {
    consecutive_weeks: 0,
    recited_astronaut_verse: false,
    recited_motto: false,
    recited_nt_books: false,
  };

  const [weeks, setWeeks] = useState(progress.consecutive_weeks);
  const [verse, setVerse] = useState(progress.recited_astronaut_verse);
  const [motto, setMotto] = useState(progress.recited_motto);
  const [ntBooks, setNtBooks] = useState(progress.recited_nt_books);

  React.useEffect(() => {
    setWeeks(progress.consecutive_weeks);
    setVerse(progress.recited_astronaut_verse);
    setMotto(progress.recited_motto);
    setNtBooks(progress.recited_nt_books);
  }, [child?.id, progress.consecutive_weeks, progress.recited_astronaut_verse, progress.recited_motto, progress.recited_nt_books]);

  if (!isOpen || !child) return null;

  const isReady = weeks >= 3 && verse && motto && ntBooks;

  const handleSave = () => {
    updateRecruitProgress(child.id, {
      consecutive_weeks: weeks,
      recited_astronaut_verse: verse,
      recited_motto: motto,
      recited_nt_books: ntBooks,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={`Qualification de ${child.first_name} ${child.last_name}`} className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[2rem] border border-slate-200/80 bg-white card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem]">
        <div className="mx-auto my-2.5 h-1.5 w-12 shrink-0 rounded-full bg-slate-300 sm:hidden" />

        {/* Header */}
        <div className="accent-blue relative border-b border-blue-100 p-5 pr-14 sm:p-6 sm:pr-14">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/80 bg-white/70 text-slate-500 transition-colors cursor-pointer hover:bg-white hover:text-rose-600"
          >
            <X size={18} />
          </button>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700">
            <Rocket size={15} />
            <span>Processus de Qualification Recrue</span>
          </div>
          <h3 className="font-display text-2xl font-extrabold text-slate-900">{child.first_name} {child.last_name}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${getColorGroupClasses(child.color_group)}`}>
              <span className={`h-2 w-2 rounded-full ${getColorGroupDot(child.color_group)}`} />
              Groupe {getColorGroupLabel(child.color_group)}
            </span>
            <span className="rounded-full border border-blue-200 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-blue-700">
              {getStatusLabel(child.status)}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-slate-600">
            Validez les 4 prérequis indispensables pour qualifier cette recrue au rang d'<strong className="text-slate-900">Astronaute Qualifié</strong>.
          </p>

          {/* 1. Consecutive Weeks */}
          <div className="accent-blue space-y-3 rounded-2xl border border-blue-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-900">
                <Calendar size={17} className="text-blue-600" />
                <span className="text-sm font-bold">1. Présence Consécutive (3 Dimanches)</span>
              </div>
              <span className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold ${weeks >= 3 ? 'border border-teal-200 bg-teal-50 text-teal-700' : 'border border-blue-100 bg-white/80 text-blue-700'}`}>
                {weeks} / 3 Semaines
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[1, 2, 3].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeeks(w === weeks && w > 0 ? w - 1 : w)}
                  aria-pressed={weeks >= w}
                  className={`min-h-11 rounded-xl border px-2 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    weeks >= w
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-blue-100 bg-white/85 text-slate-600 hover:border-blue-300 hover:bg-white'
                  }`}
                >
                  Semaine {w} {weeks >= w ? '✓' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Verse 2 Tim 2:16 */}
          <button
            type="button"
            onClick={() => setVerse(!verse)}
            aria-pressed={verse}
            className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              verse ? 'accent-teal border-teal-200 text-teal-950 shadow-sm ring-2 ring-teal-100' : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/30'
            }`}
          >
            <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] ${
              verse ? 'solid-teal font-bold text-white shadow-sm' : 'border border-slate-300 bg-white'
            }`}>
              {verse && <Check size={12} strokeWidth={3} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">2. Verset de l'Astronaute Récité</span>
                <span className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold ${verse ? 'border-teal-200 bg-white/80 text-teal-700' : 'border-slate-200 bg-slate-100 text-slate-600'}`}>2 Tim 2:16</span>
              </div>
              <p className={`mt-2 font-serif text-xs sm:text-sm italic leading-relaxed ${verse ? 'text-teal-800' : 'text-slate-600'}`}>
                « Évite les discours vains et profanes; car ceux qui les tiennent avanceront toujours plus dans l'impiété. »
              </p>
            </div>
          </button>

          {/* 3. Motto */}
          <button
            type="button"
            onClick={() => setMotto(!motto)}
            aria-pressed={motto}
            className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              motto ? 'accent-teal border-teal-200 text-teal-950 shadow-sm ring-2 ring-teal-100' : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/30'
            }`}
          >
            <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] ${
              motto ? 'solid-teal font-bold text-white shadow-sm' : 'border border-slate-300 bg-white'
            }`}>
              {motto && <Check size={12} strokeWidth={3} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">3. Devise des Astronautes Récitée</span>
              </div>
              <p className={`mt-2 font-serif text-xs sm:text-sm italic leading-relaxed ${motto ? 'text-teal-800' : 'text-slate-600'}`}>
                « Toujours plus haut, fidèles à Christ et à sa Parole ! »
              </p>
            </div>
          </button>

          {/* 4. NT Books */}
          <button
            type="button"
            onClick={() => setNtBooks(!ntBooks)}
            aria-pressed={ntBooks}
            className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              ntBooks ? 'accent-teal border-teal-200 text-teal-950 shadow-sm ring-2 ring-teal-100' : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/30'
            }`}
          >
            <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] ${
              ntBooks ? 'solid-teal font-bold text-white shadow-sm' : 'border border-slate-300 bg-white'
            }`}>
              {ntBooks && <Check size={12} strokeWidth={3} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">4. Récitation des 27 Livres du Nouveau Testament</span>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${ntBooks ? 'border-teal-200 bg-white/80 text-teal-700' : 'border-slate-200 bg-slate-100 text-slate-600'}`}>Matthieu à Apocalypse</span>
              </div>
              <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${ntBooks ? 'text-teal-800' : 'text-slate-500'}`}>
                Récité les 27 livres sans hésitation dans l'ordre canonique.
              </p>
            </div>
          </button>

          {/* Status feedback */}
          {isReady ? (
            <div className="accent-emerald flex items-center gap-3 rounded-2xl border border-emerald-200/80 p-4 text-emerald-950 animate-in fade-in">
              <Award className="shrink-0 text-emerald-600" size={22} />
              <div>
                <p className="font-display text-sm font-bold">Les 4 critères de qualification sont validés !</p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  L'enregistrement promouvra automatiquement cet enfant au statut d'<strong>Astronaute Qualifié</strong>.
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-3.5 text-center text-xs leading-relaxed text-slate-500">
              Les critères peuvent être validés et enregistrés progressivement au fil des dimanches.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse items-stretch justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors cursor-pointer hover:bg-slate-200/70"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-rose-700 active:scale-[0.98]"
          >
            <ShieldCheck size={17} />
            Enregistrer la Qualification
          </button>
        </div>
      </div>
    </div>
  );
}
