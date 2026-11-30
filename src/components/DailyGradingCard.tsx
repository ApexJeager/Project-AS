import React, { useState, useEffect, useCallback } from 'react';
import { Child, DailyGrading } from '../types';
import { useAppContext } from '../AppContext';
import { GRADING_CRITERIA, VISITOR_POINTS, calculateDailyPoints } from '../constants/ranks';
import { getColorGroupClasses, getRankBadgeClasses, getRankDisplay } from '../utils';
import { 
  Check, 
  Plus, 
  Minus, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  BookOpen, 
  Clock, 
  Heart, 
  Sparkle, 
  Users as UsersIcon,
  ShieldCheck,
  Award
} from 'lucide-react';

interface DailyGradingCardProps {
  child: Child;
  date: string;
  isExpandedDefault?: boolean;
  key?: React.Key;
}

export default function DailyGradingCard({ child, date, isExpandedDefault = true }: DailyGradingCardProps) {
  const { gradings, saveDailyGrading, addToast } = useAppContext();

  // Find existing grading for this date
  const existingGrading = gradings.find(g => g.child_id === child.id && g.date === date);

  const [presence, setPresence] = useState(existingGrading?.presence ?? true);
  const [punctuality, setPunctuality] = useState(existingGrading?.punctuality ?? true);
  const [goodBehavior, setGoodBehavior] = useState(existingGrading?.good_behavior ?? true);
  const [verseOfTheDay, setVerseOfTheDay] = useState(existingGrading?.verse_of_the_day ?? false);
  const [bible, setBible] = useState(existingGrading?.bible ?? true);
  const [cleanliness, setCleanliness] = useState(existingGrading?.cleanliness ?? true);
  const [scarf, setScarf] = useState(existingGrading?.scarf ?? false);
  const [visitorsCount, setVisitorsCount] = useState(existingGrading?.visitors_count ?? 0);
  const [isSaved, setIsSaved] = useState(Boolean(existingGrading));
  const [isExpanded, setIsExpanded] = useState(isExpandedDefault);

  // Sync state if existingGrading changes
  useEffect(() => {
    if (existingGrading) {
      setPresence(existingGrading.presence);
      setPunctuality(existingGrading.punctuality);
      setGoodBehavior(existingGrading.good_behavior);
      setVerseOfTheDay(existingGrading.verse_of_the_day);
      setBible(existingGrading.bible);
      setCleanliness(existingGrading.cleanliness);
      setScarf(existingGrading.scarf);
      setVisitorsCount(existingGrading.visitors_count);
      setIsSaved(true);
    }
  }, [existingGrading]);

  // Current live points
  const livePoints = calculateDailyPoints({
    presence,
    punctuality,
    good_behavior: goodBehavior,
    verse_of_the_day: verseOfTheDay,
    bible,
    cleanliness,
    scarf,
    visitors_count: visitorsCount,
  });

  const percentageOfDailyMax = Math.min(100, Math.round((livePoints / 250) * 100));

  // Auto-save helper that writes to context
  const triggerAutoSave = useCallback(async (updates: Partial<DailyGrading>, options: { silent?: boolean } = {}): Promise<boolean> => {
    const updatedRecord = {
      id: existingGrading?.id,
      child_id: child.id,
      date,
      presence: updates.presence !== undefined ? updates.presence : presence,
      punctuality: updates.punctuality !== undefined ? updates.punctuality : punctuality,
      good_behavior: updates.good_behavior !== undefined ? updates.good_behavior : goodBehavior,
      verse_of_the_day: updates.verse_of_the_day !== undefined ? updates.verse_of_the_day : verseOfTheDay,
      bible: updates.bible !== undefined ? updates.bible : bible,
      cleanliness: updates.cleanliness !== undefined ? updates.cleanliness : cleanliness,
      scarf: updates.scarf !== undefined ? updates.scarf : scarf,
      visitors_count: updates.visitors_count !== undefined ? updates.visitors_count : visitorsCount,
    };

    // Only show the card as saved once the server has confirmed it.
    const saved = await saveDailyGrading(updatedRecord, options);
    if (saved) setIsSaved(true);
    return saved;
  }, [child.id, date, existingGrading?.id, presence, punctuality, goodBehavior, verseOfTheDay, bible, cleanliness, scarf, visitorsCount, saveDailyGrading]);

  const handleQuickFull = () => {
    setPresence(true);
    setPunctuality(true);
    setGoodBehavior(true);
    setVerseOfTheDay(true);
    setBible(true);
    setCleanliness(true);
    setScarf(true);
    triggerAutoSave({
      presence: true,
      punctuality: true,
      good_behavior: true,
      verse_of_the_day: true,
      bible: true,
      cleanliness: true,
      scarf: true,
    }, { silent: true }).then(saved => {
      if (saved) addToast('success', `${child.first_name} ${child.last_name}`, 'Journée Parfaite validée (250 pts enregistrés).');
    });
  };

  const handleQuickAbsent = () => {
    setPresence(false);
    setPunctuality(false);
    setGoodBehavior(false);
    setVerseOfTheDay(false);
    setBible(false);
    setCleanliness(false);
    setScarf(false);
    setVisitorsCount(0);
    triggerAutoSave({
      presence: false,
      punctuality: false,
      good_behavior: false,
      verse_of_the_day: false,
      bible: false,
      cleanliness: false,
      scarf: false,
      visitors_count: 0,
    }, { silent: true }).then(saved => {
      if (saved) addToast('info', `${child.first_name} ${child.last_name}`, 'Marqué comme Absent pour cette séance.');
    });
  };

  // Toggle presence directly
  const handleTogglePresence = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newPresence = !presence;
    setPresence(newPresence);
    if (!newPresence) {
      setPunctuality(false);
      setGoodBehavior(false);
      setVerseOfTheDay(false);
      setBible(false);
      setCleanliness(false);
      setScarf(false);
      triggerAutoSave({
        presence: false,
        punctuality: false,
        good_behavior: false,
        verse_of_the_day: false,
        bible: false,
        cleanliness: false,
        scarf: false,
      });
    } else {
      triggerAutoSave({ presence: true });
    }
  };

  const criteriaList = [
    { 
      key: 'presence', 
      label: 'Présence', 
      pts: 30, 
      value: presence, 
      toggle: () => { 
        const next = !presence; 
        setPresence(next); 
        triggerAutoSave({ presence: next }); 
      } 
    },
    { 
      key: 'punctuality', 
      label: 'Ponctualité', 
      pts: 40, 
      value: punctuality, 
      toggle: () => { 
        const next = !punctuality; 
        setPunctuality(next); 
        triggerAutoSave({ punctuality: next }); 
      } 
    },
    { 
      key: 'good_behavior', 
      label: 'Bonne Conduite', 
      pts: 40, 
      value: goodBehavior, 
      toggle: () => { 
        const next = !goodBehavior; 
        setGoodBehavior(next); 
        triggerAutoSave({ good_behavior: next }); 
      } 
    },
    { 
      key: 'verse', 
      label: 'Verset du Jour', 
      pts: 40, 
      value: verseOfTheDay, 
      toggle: () => { 
        const next = !verseOfTheDay; 
        setVerseOfTheDay(next); 
        triggerAutoSave({ verse_of_the_day: next }); 
      },
      badge: 'Par cœur'
    },
    { 
      key: 'bible', 
      label: 'Bible Apportée', 
      pts: 50, 
      value: bible, 
      toggle: () => { 
        const next = !bible; 
        setBible(next); 
        triggerAutoSave({ bible: next }); 
      },
      badge: '+50 pts'
    },
    { 
      key: 'cleanliness', 
      label: 'Propreté', 
      pts: 30, 
      value: cleanliness, 
      toggle: () => { 
        const next = !cleanliness; 
        setCleanliness(next); 
        triggerAutoSave({ cleanliness: next }); 
      } 
    },
    { 
      key: 'scarf', 
      label: 'Foulard / Écharpe', 
      pts: 20, 
      value: scarf, 
      toggle: () => { 
        const next = !scarf; 
        setScarf(next); 
        triggerAutoSave({ scarf: next }); 
      } 
    },
  ];

  return (
    <div
      className={`overflow-hidden rounded-[1.75rem] border bg-white transition-all duration-200 card-shadow ${
        !presence
          ? 'border-slate-200 bg-slate-50/60'
          : isSaved
            ? 'border-slate-200/80 hover:border-rose-200 hover:shadow-lg'
            : 'border-amber-300 ring-4 ring-amber-100'
      }`}
    >
      {/* Header / Main Touch Bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex cursor-pointer select-none items-center justify-between gap-3 bg-white p-4 transition-colors hover:bg-rose-50/30 active:bg-rose-50/60 sm:p-5"
      >
        {/* Left child info */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Avatar with Presence Status */}
          <div className="relative shrink-0">
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl border text-sm font-extrabold transition-all sm:h-12 sm:w-12 ${
              presence
                ? getColorGroupClasses(child.color_group)
                : 'border-slate-200 bg-slate-100 text-slate-400'
            }`}>
              {child.first_name[0]}{child.last_name[0]}
            </div>
            <span className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white transition-colors ${
              presence ? 'bg-teal-500' : 'bg-slate-300'
            }`} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
                {child.first_name} {child.last_name}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${getRankBadgeClasses(child.current_rank)}`}>
                {getRankDisplay(child.current_rank)}
              </span>
              {child.status === 'Recruit' && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                  Recrue
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>Cumul : <strong className="font-mono font-bold text-slate-700">{child.total_accumulated_points} pts</strong></span>
              <span className="text-slate-300">•</span>
              <button
                type="button"
                onClick={handleTogglePresence}
                className={`min-h-7 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-all cursor-pointer ${
                  presence
                    ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                    : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                {presence ? '✓ Présent(e)' : '✗ Absent(e)'}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Points Dial & Expand Icon */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="text-right">
            <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">Séance du jour</span>
            <div className="flex items-baseline justify-end gap-1">
              <span className={`font-mono text-xl sm:text-2xl font-extrabold tracking-tight ${
                livePoints >= 250
                  ? 'text-orange-600'
                  : livePoints >= 180
                    ? 'text-teal-700'
                    : livePoints > 0
                      ? 'text-slate-900'
                      : 'text-slate-400'
              }`}>
                +{livePoints}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">pts</span>
            </div>
          </div>

          <div className="accent-blue flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-blue-100 text-blue-600 transition-colors">
            {isExpanded ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
          </div>
        </div>
      </div>

      {/* Expanded Touch-Friendly Checklist & Presets */}
      {isExpanded && (
        <div className="space-y-5 border-t border-slate-100 bg-slate-50/60 p-4 animate-in fade-in duration-150 sm:p-5">

          {/* Quick Presets Bar & 250 pts Live Progress Gauge */}
          <div className="space-y-3">
            <div className="flex flex-col justify-between gap-3 text-[11px] lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  8 Critères d'Excellence
                </span>
                <span className="accent-purple rounded-full px-2.5 py-1 font-mono text-[10px] font-bold text-purple-700">
                  {percentageOfDailyMax}% du max
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  onClick={handleQuickFull}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-[11px] font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-rose-700 active:scale-[0.97]"
                >
                  <Sparkles size={14} className="shrink-0 text-amber-200" />
                  <span>Jour Parfait (250 pts)</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickAbsent}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] font-bold text-slate-600 transition-all cursor-pointer hover:bg-slate-100 active:scale-[0.97]"
                >
                  Absent
                </button>
              </div>
            </div>

            {/* Visual Progress Bar to 250 pts */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white shadow-inner">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  percentageOfDailyMax >= 100
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : percentageOfDailyMax >= 70
                      ? 'bg-teal-500'
                      : 'bg-rose-400'
                }`}
                style={{ width: `${percentageOfDailyMax}%` }}
              />
            </div>
          </div>

          {/* 7 Individual Criteria Touch Buttons */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {criteriaList.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={c.toggle}
                aria-pressed={c.value}
                className={`flex min-h-16 items-center justify-between rounded-2xl border p-3.5 text-left transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                  c.value
                    ? 'accent-teal border-teal-200 text-teal-950 shadow-sm ring-2 ring-teal-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/30'
                }`}
              >
                <div className="min-w-0 pr-1.5">
                  <p className="truncate text-xs font-bold leading-tight">{c.label}</p>
                  <p className={`mt-1 font-mono text-[10px] font-bold ${c.value ? 'text-teal-700' : 'text-slate-400'}`}>
                    +{c.pts} pts
                  </p>
                </div>
                <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] transition-transform ${
                  c.value
                    ? 'solid-teal scale-105 font-black text-white shadow-sm'
                    : 'border border-slate-300 bg-slate-50 text-transparent'
                }`}>
                  <Check size={13} strokeWidth={3.5} />
                </div>
              </button>
            ))}

            {/* 8. Visitors Touch Stepper */}
            <div className="accent-orange col-span-2 flex min-h-16 items-center justify-between rounded-2xl border border-orange-200/80 p-3 shadow-sm sm:col-span-1">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold leading-tight text-slate-900">Visiteurs</p>
                <p className="mt-1 font-mono text-[10px] font-bold text-orange-700">+{VISITOR_POINTS} pts / ami</p>
              </div>

              {/* Large Stepper Controls */}
              <div className="ml-1 flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0, visitorsCount - 1);
                    setVisitorsCount(next);
                    triggerAutoSave({ visitors_count: next });
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200 bg-white text-orange-700 transition-all cursor-pointer hover:bg-orange-100 active:scale-95"
                  aria-label="Diminuer les visiteurs"
                >
                  <Minus size={14} />
                </button>
                <span className="w-5 text-center font-mono text-sm font-extrabold text-orange-950">
                  {visitorsCount}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(100, visitorsCount + 1);
                    setVisitorsCount(next);
                    triggerAutoSave({ visitors_count: next });
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm transition-all cursor-pointer hover:bg-orange-700 active:scale-95"
                  aria-label="Ajouter un visiteur"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Footer Auto-save feedback */}
          <div className="flex flex-col justify-between gap-2 border-t border-slate-200/70 pt-3 text-xs text-slate-500 sm:flex-row sm:items-center">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 size={15} className="shrink-0 text-teal-600" />
              <span>Notation enregistrée automatiquement</span>
            </span>
            <span className="font-mono font-bold text-slate-800">
              Total séance : <span className="text-teal-700">+{livePoints} pts</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}


