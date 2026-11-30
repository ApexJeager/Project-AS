import React, { useState } from 'react';
import { Child } from '../types';
import { useAppContext } from '../AppContext';
import { getNextRankInfo } from '../constants/ranks';
import { getRankBadgeClasses, getRankDisplay } from '../utils';
import { Award, BookOpen, CheckCircle2, Sparkles, X, ChevronRight, Check } from 'lucide-react';

interface PromotionModalProps {
  child: Child | null;
  isOpen: boolean;
  onClose: () => void;
  key?: React.Key;
}

export default function PromotionModal({ child, isOpen, onClose }: PromotionModalProps) {
  const { promoteChildRank } = useAppContext();
  const [verseRecited, setVerseRecited] = useState(false);

  if (!isOpen || !child) return null;

  const { nextRank, pointsNeeded, isEligible } = getNextRankInfo(child);

  if (!nextRank) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm">
        <div role="dialog" aria-modal="true" aria-label="Rang maximal atteint" className="w-full max-w-sm rounded-[1.75rem] border border-slate-200/80 bg-white p-7 text-center card-shadow-xl">
          <div className="accent-amber mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/70 text-amber-600">
            <Award size={25} />
          </div>
          <h3 className="font-display text-xl font-extrabold text-slate-900">Rang Suprême Atteint</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {child.first_name} {child.last_name} a atteint le grade maximal : <span className="font-bold text-amber-700">{getRankDisplay(child.current_rank)}</span>.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-6 min-h-11 w-full rounded-xl bg-slate-100 py-2.5 text-sm font-bold text-slate-700 transition-colors cursor-pointer hover:bg-slate-200"
          >
            Fermer
          </button>
        </div>
      </div>
    );
  }

  const handlePromote = () => {
    // Points threshold (and qualification) are enforced here and again on the server.
    if (!verseRecited || !isEligible) return;
    promoteChildRank(child.id, nextRank.title);
    setVerseRecited(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={`Promotion de ${child.first_name} ${child.last_name}`} className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[2rem] border border-slate-200/80 bg-white card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem]">
        <div className="mx-auto my-2.5 h-1.5 w-12 shrink-0 rounded-full bg-slate-300 sm:hidden" />

        {/* Modal Header */}
        <div className="accent-amber relative border-b border-amber-100 p-5 pr-14 sm:p-6 sm:pr-14">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/80 bg-white/70 text-slate-500 transition-colors cursor-pointer hover:bg-white hover:text-rose-600"
          >
            <X size={18} />
          </button>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-700">
            <Sparkles size={15} />
            <span>Examen de Promotion de Rang</span>
          </div>
          <h3 className="font-display text-2xl font-extrabold text-slate-900">{child.first_name} {child.last_name}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${getRankBadgeClasses(child.current_rank)}`}>
              {getRankDisplay(child.current_rank)}
            </span>
            <ChevronRight size={15} className="text-amber-500" />
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${getRankBadgeClasses(nextRank.title)}`}>
              {nextRank.title}
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Points Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="accent-blue rounded-2xl border border-blue-100 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Points Cumulés</p>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">{child.total_accumulated_points} <span className="text-xs font-normal text-slate-500">pts</span></p>
            </div>
            <div className="accent-purple rounded-2xl border border-purple-100 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Seuil {nextRank.title}</p>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">{nextRank.points} <span className="text-xs font-normal text-slate-500">pts</span></p>
            </div>
          </div>

          {!isEligible && (
            <div className="accent-amber rounded-2xl border border-amber-200/80 p-3.5 text-sm leading-relaxed text-amber-900">
              <span className="font-bold">Attention :</span> Il manque {pointsNeeded} points ou le statut Recrue est en cours.
            </div>
          )}

          {/* Scripture Memory Requirement */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <BookOpen size={17} className="text-rose-500" />
              <span>Passage Biblique Obligatoire de Promotion</span>
            </div>
            <div className="accent-coral space-y-2.5 rounded-2xl border border-rose-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-sm font-bold text-slate-900">{nextRank.verse}</span>
                <span className="rounded-full border border-rose-200 bg-white/80 px-2.5 py-1 text-[10px] font-bold text-rose-700">Récitation</span>
              </div>
              {nextRank.verseDescription && (
                <p className="font-serif text-sm italic leading-relaxed text-slate-700">
                  « {nextRank.verseDescription} »
                </p>
              )}
            </div>
          </div>

          {/* Verification Checkbox */}
          <div>
            <button
              type="button"
              onClick={() => setVerseRecited(!verseRecited)}
              aria-pressed={verseRecited}
              className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                verseRecited
                  ? 'accent-teal border-teal-200 text-teal-950 shadow-sm ring-2 ring-teal-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/30'
              }`}
            >
              <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] ${
                verseRecited ? 'solid-teal font-bold text-white shadow-sm' : 'border border-slate-300 bg-white'
              }`}>
                {verseRecited && <Check size={12} strokeWidth={3} />}
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold">Passage Récité Par Cœur Sans Faute</p>
                <p className={`mt-1 text-xs leading-relaxed ${verseRecited ? 'text-teal-800' : 'text-slate-500'}`}>
                  Le candidat a récité fidèlement le passage <span className="font-semibold">{nextRank.verse}</span>.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Modal Footer */}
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
            onClick={handlePromote}
            disabled={!verseRecited || !isEligible}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center text-sm font-bold leading-tight shadow-sm transition-all ${
              verseRecited
                ? 'bg-rose-600 text-white cursor-pointer hover:bg-rose-700 active:scale-[0.98]'
                : 'bg-slate-200 text-slate-400 shadow-none cursor-not-allowed'
            }`}
          >
            <CheckCircle2 size={17} className="shrink-0" />
            Promouvoir au rang de {nextRank.title}
          </button>
        </div>
      </div>
    </div>
  );
}

