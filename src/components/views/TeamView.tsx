import React, { useEffect, useState } from 'react';
import { useAppContext } from '../../AppContext';
import { 
  getColorGroupClasses, 
  getColorGroupDot, 
  getColorGroupLabel, 
  getColorGroupSolid, 
  getRankBadgeClasses, 
  getRankDisplay, 
  getStatusLabel, pluralize } from '../../utils';
import { getNextRankInfo, calculateDailyPoints, localDateString, shiftDateString } from '../../constants/ranks';
import { Child } from '../../types';
import DailyGradingCard from '../DailyGradingCard';
import PromotionModal from '../PromotionModal';
import RecruitQualificationModal from '../RecruitQualificationModal';
import LeaderboardView from './LeaderboardView';
import { 
  Rocket, 
  Sparkles, 
  Calendar, 
  CheckCircle, 
  FileText, 
  UserPlus, 
  Award, 
  ShieldCheck, 
  Users,
  CheckCircle2,
  Table,
  LayoutList,
  Save,
  Check,
  Search,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CalendarCheck
} from 'lucide-react';

export default function TeamView() {
  const { 
    activeTab, 
    setActiveTab,
    currentUser, 
    children, 
    gradings, 
    saveDailyGrading, 
    reports, 
    saveMonthlyReport, 
    addChild,
    addToast,
    refreshData
  } = useAppContext();
  
  const groupColor = currentUser.color_group;
  // Promotions and recruit qualification are decided by the group's Pilote (Admin/Dev use their own views).
  const canManageProgress = currentUser.role === 'Pilote';

  const [selectedDate, setSelectedDate] = useState<string>(localDateString());
  const [selectedChildForPromotion, setSelectedChildForPromotion] = useState<Child | null>(null);
  const [selectedChildForRecruit, setSelectedChildForRecruit] = useState<Child | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');

  // New child modal state
  const [isAddChildOpen, setIsAddChildOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newStatus, setNewStatus] = useState<'Recruit' | 'Qualified Astronaute'>('Recruit');

  // Report state
  const reportMonth = localDateString().slice(0, 7);
  const reportMonthLabel = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${reportMonth}-01`));
  const latestReport = reports.find(r => r.color_group === groupColor && r.month_year === reportMonth);
  const [reportContent, setReportContent] = useState(latestReport?.content || '');
  const [reportDirty, setReportDirty] = useState(false);

  // Reports load after the view mounts: show the saved report unless the leader is already typing.
  useEffect(() => {
    if (!reportDirty) setReportContent(latestReport?.content || '');
  }, [latestReport?.id, latestReport?.content, reportDirty]);

  if (!groupColor) {
    return (
      <div className="p-5 sm:p-10">
        <div className="mx-auto max-w-lg rounded-[1.75rem] border border-slate-200/80 bg-white p-8 text-center card-shadow-lg">
          <div className="accent-coral mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-rose-600">
            <Users size={24} />
          </div>
          <p className="font-display text-lg font-bold text-slate-900">Aucun groupe de couleur assigné pour cet utilisateur.</p>
        </div>
      </div>
    );
  }

  const groupChildren = children.filter(c => c.color_group === groupColor);
  const recruits = groupChildren.filter(c => c.status === 'Recruit');
  const qualified = groupChildren.filter(c => c.status === 'Qualified Astronaute');
  const readyForPromotion = groupChildren.filter(c => getNextRankInfo(c).isEligible);

  // Filtered roster
  const filteredRoster = groupChildren.filter(child => {
    if (!rosterSearch.trim()) return true;
    const query = rosterSearch.toLowerCase();
    return `${child.first_name} ${child.last_name}`.toLowerCase().includes(query) ||
           child.current_rank.toLowerCase().includes(query);
  });

  // Calculate live daily stats for this group and date
  const groupGradingsToday = gradings.filter(g => 
    g.date === selectedDate && groupChildren.some(c => c.id === g.child_id)
  );

  const totalPointsRecordedToday = groupGradingsToday.reduce((acc, g) => acc + calculateDailyPoints(g), 0);
  const presentCountToday = groupGradingsToday.filter(g => g.presence).length;

  const handleCreateChild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFirstName.trim() || !newLastName.trim()) return;

    addChild({
      first_name: newFirstName.trim(),
      last_name: newLastName.trim(),
      color_group: groupColor,
      status: newStatus,
      qualification_progress: {
        consecutive_weeks: newStatus === 'Qualified Astronaute' ? 3 : 0,
        recited_astronaut_verse: newStatus === 'Qualified Astronaute',
        recited_motto: newStatus === 'Qualified Astronaute',
        recited_nt_books: newStatus === 'Qualified Astronaute',
      },
      current_rank: newStatus === 'Qualified Astronaute' ? 'Astronaute' : 'Recruit',
      total_accumulated_points: 0,
    });

    setNewFirstName('');
    setNewLastName('');
    setIsAddChildOpen(false);
  };

  const handleSaveReport = async (status: 'Draft' | 'Submitted') => {
    await saveMonthlyReport({
      id: latestReport?.id,
      color_group: groupColor,
      month_year: reportMonth,
      content: reportContent,
      status,
    });
    setReportDirty(false);
  };

  const handleMarkAllPresent = async () => {
    const results = await Promise.all(groupChildren.map(child => {
      const existing = gradings.find(g => g.child_id === child.id && g.date === selectedDate);
      return saveDailyGrading({
        id: existing?.id,
        child_id: child.id,
        date: selectedDate,
        presence: true,
        punctuality: existing?.punctuality ?? true,
        good_behavior: existing?.good_behavior ?? true,
        verse_of_the_day: existing?.verse_of_the_day ?? false,
        bible: existing?.bible ?? true,
        cleanliness: existing?.cleanliness ?? true,
        scarf: existing?.scarf ?? false,
        visitors_count: existing?.visitors_count ?? 0,
      }, { silent: true, skipRefresh: true });
    }));
    await refreshData();
    const saved = results.filter(Boolean).length;
    if (saved === groupChildren.length) {
      addToast('success', 'Présences Enregistrées', `Tous les membres (${saved}) sont marqués Présents.`);
    } else {
      addToast('warning', 'Enregistrement partiel', `${saved} sur ${pluralize(groupChildren.length, 'présence enregistrée', 'présences enregistrées')}.`);
    }
  };

  const shiftDate = (days: number) => {
    setSelectedDate(shiftDateString(selectedDate, days));
  };

  // Top Mobile Segmented Control Bar
  const renderSegmentedTabs = () => (
    <div className="mb-6 mx-auto sm:mx-0 flex w-full max-w-2xl items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 card-shadow">
      <button
        type="button"
        onClick={() => setActiveTab('Daily Grading')}
        className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'Daily Grading' || activeTab === 'Attendance'
            ? 'bg-white text-rose-600 card-shadow ring-1 ring-slate-200/70'
            : 'text-slate-500 hover:bg-white/60 hover:text-slate-900'
        }`}
      >
        <CalendarCheck size={16} className="shrink-0" />
        <span className="leading-tight">Notation & Présences</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('Group Roster')}
        className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'Group Roster' || activeTab === 'Effectif du Groupe'
            ? 'bg-white text-rose-600 card-shadow ring-1 ring-slate-200/70'
            : 'text-slate-500 hover:bg-white/60 hover:text-slate-900'
        }`}
      >
        <Users size={16} className="shrink-0" />
        <span className="leading-tight">Effectif ({groupChildren.length})</span>
        {readyForPromotion.length > 0 && (
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 ring-2 ring-amber-100 animate-pulse" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('Report Form')}
        className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'Report Form' || activeTab === 'Rapport Mensuel'
            ? 'bg-white text-rose-600 card-shadow ring-1 ring-slate-200/70'
            : 'text-slate-500 hover:bg-white/60 hover:text-slate-900'
        }`}
      >
        <FileText size={16} className="shrink-0" />
        <span className="leading-tight">Rapport</span>
      </button>
    </div>
  );

  // 1. Group Roster & Recruits View
  if (activeTab === 'Group Roster' || activeTab === 'Effectif du Groupe') {
    return (
      <div className="mx-auto max-w-7xl space-y-5 sm:space-y-7 p-4 pb-24 sm:p-7 lg:p-10 md:pb-10 animate-in fade-in duration-200">
        {renderSegmentedTabs()}

        {/* Header Ribbon */}
        <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-5 sm:p-7 card-shadow-lg">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <div className={`flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border ${getColorGroupClasses(groupColor)}`}>
                <Rocket size={24} />
              </div>
              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${getColorGroupDot(groupColor)}`} />
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Espace Direction • Groupe {getColorGroupLabel(groupColor)}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Effectif & Suivi des Qualifications
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  {pluralize(groupChildren.length, 'enfant inscrit', 'enfants inscrits')} ({pluralize(qualified.length, 'qualifié')}, {pluralize(recruits.length, 'recrue')} en observation)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsAddChildOpen(true)}
              className="flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-rose-700 active:scale-[0.98]"
            >
              <UserPlus size={17} />
              <span>Inscrire un Nouvel Enfant</span>
            </button>
          </div>
        </div>

        {/* Group Summary */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 card-shadow">
            <div className="accent-blue mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-blue-600">
              <Users size={20} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Enfants inscrits</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{groupChildren.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 card-shadow">
            <div className="accent-teal mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-teal-700">
              <ShieldCheck size={20} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Qualifiés</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{qualified.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 card-shadow">
            <div className="accent-orange mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-orange-600">
              <UserPlus size={20} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recrues en observation</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{recruits.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 card-shadow">
            <div className="accent-purple mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-purple-600">
              <Award size={20} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Promotions prêtes</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{readyForPromotion.length}</p>
          </div>
        </div>

        {/* Promotion banner for group */}
        {readyForPromotion.length > 0 && (
          <div className="accent-amber flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 p-4 sm:p-5 card-shadow">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950 shadow-sm">
                <Sparkles size={20} />
              </div>
              <div>
                <p className="font-display text-sm sm:text-base font-bold text-amber-950">
                  {pluralize(readyForPromotion.length, 'candidat prêt', 'candidats prêts')} pour le passage de grade !
                </p>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-amber-800">
                  Faites réciter le passage biblique de promotion pour valider leur nouveau grade.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 card-shadow">
          <div className="relative max-w-md flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rose-400" />
            <input
              type="text"
              placeholder="Rechercher par nom ou rang..."
              value={rosterSearch}
              onChange={e => setRosterSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-3 pl-11 pr-4 text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-rose-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-100"
            />
          </div>

          <div className="shrink-0 rounded-full border border-rose-100 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
            <strong>{filteredRoster.length}</strong> / {groupChildren.length}
          </div>
        </div>

        {/* Children Cards for Mobile / Table for Desktop */}
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white card-shadow-lg">
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50/95 px-5 py-4 backdrop-blur-xs">Candidat</th>
                  <th className="px-5 py-4">Statut</th>
                  <th className="px-5 py-4">Rang Actuel</th>
                  <th className="px-5 py-4 text-right">Points Cumulés</th>
                  <th className="px-5 py-4">Progression Rang</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredRoster.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center">
                      <div className="accent-coral mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-rose-500">
                        <Search size={22} />
                      </div>
                      <p className="font-display text-base font-bold text-slate-800">Aucun enfant ne correspond à la recherche.</p>
                    </td>
                  </tr>
                ) : (
                  filteredRoster.map(child => {
                    const { nextRank, isEligible, progressPercent } = getNextRankInfo(child);
                    return (
                      <tr key={child.id} className="group transition-colors hover:bg-rose-50/30">
                        <td className="sticky left-0 z-10 border-r border-slate-100 bg-white px-5 py-4 transition-colors group-hover:bg-rose-50/40 sm:border-r-0">
                          <div className="flex items-center gap-3">
                            <div className="accent-purple flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-100 text-xs font-extrabold text-purple-700">
                              {child.first_name[0]}{child.last_name[0]}
                            </div>
                            <span className="whitespace-nowrap font-bold text-slate-900">
                              {child.first_name} {child.last_name}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            child.status === 'Recruit'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-teal-200 bg-teal-50 text-teal-800'
                          }`}>
                            {getStatusLabel(child.status)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${getRankBadgeClasses(child.current_rank)}`}>
                            {getRankDisplay(child.current_rank)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-mono font-bold text-slate-900">
                          {child.total_accumulated_points} pts
                        </td>
                        <td className="min-w-44 px-5 py-4">
                          {nextRank ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-slate-500">
                                <span>{nextRank.title}</span>
                                <span className="font-bold text-slate-700">{progressPercent}%</span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full transition-all ${isEligible ? 'bg-amber-400' : 'bg-rose-400'}`}
                                  style={{ width: `${progressPercent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">Rang Max Atteint</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canManageProgress && isEligible && (
                              <button
                                type="button"
                                onClick={() => setSelectedChildForPromotion(child)}
                                className="min-h-10 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-amber-700 active:scale-95"
                              >
                                Promouvoir
                              </button>
                            )}
                            {canManageProgress && child.status === 'Recruit' && (
                              <button
                                type="button"
                                onClick={() => setSelectedChildForRecruit(child)}
                                className="min-h-10 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-700 transition-all cursor-pointer hover:bg-teal-100 active:scale-95"
                              >
                                Qualif ({child.qualification_progress?.consecutive_weeks || 0}/3)
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Card View */}
          <div className="space-y-3 bg-slate-50/70 p-3 md:hidden">
            {filteredRoster.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center card-shadow">
                <div className="accent-coral mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-rose-500">
                  <Search size={22} />
                </div>
                <p className="font-display text-sm font-bold text-slate-800">Aucun enfant ne correspond à la recherche.</p>
              </div>
            ) : (
              filteredRoster.map(child => {
                const { nextRank, isEligible, progressPercent } = getNextRankInfo(child);
                return (
                  <div key={child.id} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 card-shadow">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="accent-coral flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-100 text-sm font-extrabold text-rose-700">
                          {child.first_name[0]}{child.last_name[0]}
                        </div>
                        <div className="min-w-0">
                          <h4 className="truncate font-display text-base font-bold text-slate-900">
                            {child.first_name} {child.last_name}
                          </h4>
                          <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            child.status === 'Recruit'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-teal-200 bg-teal-50 text-teal-800'
                          }`}>
                            {getStatusLabel(child.status)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getRankBadgeClasses(child.current_rank)}`}>
                          {getRankDisplay(child.current_rank)}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {child.total_accumulated_points} pts
                        </span>
                      </div>
                    </div>

                    {/* Progress */}
                    {nextRank ? (
                      <div className="accent-blue space-y-2 rounded-2xl border border-blue-100 p-3.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span>Rang suivant: <strong className="text-slate-900">{nextRank.title}</strong></span>
                          <span className="font-mono font-bold text-blue-700">{progressPercent}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/80">
                          <div
                            className={`h-full rounded-full transition-all ${isEligible ? 'bg-amber-400' : 'bg-blue-500'}`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="accent-amber rounded-xl border border-amber-200/70 p-3 text-center text-xs font-bold text-amber-800">
                        Palier Maximal Atteint
                      </div>
                    )}

                    {/* Action buttons on mobile */}
                    <div className="flex items-center gap-2">
                      {canManageProgress && isEligible && (
                        <button
                          type="button"
                          onClick={() => setSelectedChildForPromotion(child)}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-amber-700 active:scale-[0.98]"
                        >
                          <Sparkles size={15} className="shrink-0" />
                          <span>Promouvoir ({nextRank?.title})</span>
                        </button>
                      )}
                      {canManageProgress && child.status === 'Recruit' && (
                        <button
                          type="button"
                          onClick={() => setSelectedChildForRecruit(child)}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-bold text-teal-700 transition-all cursor-pointer hover:bg-teal-100 active:scale-[0.98]"
                        >
                          <ShieldCheck size={15} className="shrink-0" />
                          <span>Qualif ({child.qualification_progress?.consecutive_weeks || 0}/3)</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Add Child Bottom Sheet / Modal */}
        {isAddChildOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
            <div role="dialog" aria-modal="true" aria-label="Inscrire un enfant" className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[2rem] border border-slate-200/80 bg-white p-5 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-7">
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300 sm:hidden" />

              <div className="mb-6 flex items-start gap-3.5">
                <div className="accent-coral flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-rose-600">
                  <UserPlus size={23} />
                </div>
                <div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    Inscrire un Enfant • Groupe {getColorGroupLabel(groupColor)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Créez une nouvelle fiche de recrue ou d'astronaute qualifié.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateChild} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-slate-700">Prénom</label>
                  <input
                    type="text"
                    required
                    value={newFirstName}
                    onChange={e => setNewFirstName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-rose-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-100"
                    placeholder="Ex: Samuel"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-slate-700">Nom de Famille</label>
                  <input
                    type="text"
                    required
                    value={newLastName}
                    onChange={e => setNewLastName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-rose-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-100"
                    placeholder="Ex: Kouamé"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-slate-700">Statut d'Entrée</label>
                  <select
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value as any)}
                    className="w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-800 transition-all focus:border-rose-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-100"
                  >
                    <option value="Recruit">Recrue (Stage d'intégration 3 semaines)</option>
                    <option value="Qualified Astronaute">Astronaute Qualifié (Rang Astronaute actif)</option>
                  </select>
                </div>

                <div className="flex flex-col-reverse items-stretch justify-end gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setIsAddChildOpen(false)}
                    className="min-h-11 cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-rose-700 active:scale-[0.98]"
                  >
                    <Check size={16} />
                    Enregistrer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modals */}
        <PromotionModal
          child={selectedChildForPromotion}
          isOpen={Boolean(selectedChildForPromotion)}
          onClose={() => setSelectedChildForPromotion(null)}
        />
        <RecruitQualificationModal
          child={selectedChildForRecruit}
          isOpen={Boolean(selectedChildForRecruit)}
          onClose={() => setSelectedChildForRecruit(null)}
        />
      </div>
    );
  }

  // 2. Daily Grading & Attendance View
  if (activeTab === 'Daily Grading' || activeTab === 'Attendance' || activeTab === 'Évaluation Quotidienne' || activeTab === 'Présences') {
    return (
      <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6 p-4 pb-32 sm:p-7 lg:p-10 md:pb-24 animate-in fade-in duration-200">
        {renderSegmentedTabs()}

        {/* Header Toolbar */}
        <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-5 sm:p-7 card-shadow-lg">
          <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
            <div className="flex items-start gap-3.5">
              <div className="accent-teal flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl text-teal-700">
                <CalendarCheck size={25} />
              </div>
              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${getColorGroupDot(groupColor)}`} />
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Groupe {getColorGroupLabel(groupColor)} • Feuille Quotidienne
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Notation des 8 Critères & Présence
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Barème officiel jusqu'à 250 pts/enfant (+25 pts par invité).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Date Navigator Stepper */}
              <div className="flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5">
                <button
                  type="button"
                  onClick={() => shiftDate(-7)}
                  title="Semaine précédente"
                  aria-label="Semaine précédente"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors cursor-pointer hover:bg-white hover:text-rose-600"
                >
                  <ChevronLeft size={16} />
                </button>
                <Calendar size={15} className="ml-1 text-rose-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  className="cursor-pointer bg-transparent px-1 py-1 text-xs font-bold text-slate-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => shiftDate(7)}
                  title="Semaine suivante"
                  aria-label="Semaine suivante"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors cursor-pointer hover:bg-white hover:text-rose-600"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Quick Presets */}
              <button
                type="button"
                onClick={() => setSelectedDate(localDateString())}
                className="min-h-11 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-700 transition-all cursor-pointer hover:bg-blue-100 active:scale-95"
              >
                Aujourd’hui
              </button>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="min-h-11 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-teal-700 active:scale-95"
              >
                Tous Présents
              </button>
            </div>
          </div>
        </div>

        {/* List of cards */}
        <div className="space-y-4">
          {groupChildren.length === 0 ? (
            <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-10 sm:p-14 text-center card-shadow-lg">
              <div className="accent-blue mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-blue-600">
                <Users size={28} />
              </div>
              <p className="font-display text-lg font-bold text-slate-900">Aucun enfant assigné au Groupe {getColorGroupLabel(groupColor)}.</p>
              <p className="mt-2 text-sm text-slate-500">Inscrivez des enfants depuis l'onglet Effectif.</p>
            </div>
          ) : (
            groupChildren.map(child => (
              <DailyGradingCard
                key={child.id}
                child={child}
                date={selectedDate}
                isExpandedDefault={true}
              />
            ))
          )}
        </div>

        {/* Sticky Real-Time Summary Bar at bottom */}
        {/* On mobile: placed above the bottom navigation (bottom-16); on desktop: bottom-4 */}
        <div className="pointer-events-none fixed bottom-16 left-3 right-3 z-30 mx-auto max-w-4xl sm:left-64 sm:right-8 md:bottom-4">
          <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 card-shadow-xl backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:p-4 sm:px-5">
            <div className="grid min-w-0 grid-cols-3 items-center gap-2 text-[11px] sm:flex sm:gap-4 sm:text-xs">
              <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5">
                <span className="font-medium text-slate-400">Séance :</span>
                <span className="truncate font-bold text-slate-700">{selectedDate}</span>
              </div>
              <span className="hidden text-slate-200 sm:inline">|</span>
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5">
                <span className="font-medium text-slate-400">Présents :</span>
                <span className="whitespace-nowrap font-mono font-extrabold text-teal-700">
                  {presentCountToday}/{groupChildren.length}
                </span>
              </div>
              <span className="hidden text-slate-200 sm:inline">|</span>
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5">
                <span className="font-medium text-slate-400">Total :</span>
                <span className="whitespace-nowrap font-mono font-extrabold text-orange-600">
                  +{totalPointsRecordedToday} pts
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="min-h-10 w-full shrink-0 whitespace-nowrap rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer hover:bg-rose-700 sm:w-auto"
            >
              Tous Présents
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Leaderboard & Ranks Tab
  if (activeTab === 'Leaderboard' || activeTab === 'Ranks' || activeTab === 'Classement' || activeTab === 'Rangs') {
    return <LeaderboardView />;
  }

  // 4. Monthly Report Form View
  if (activeTab === 'Report Form' || activeTab === 'Monthly Report' || activeTab === 'Rapport Mensuel' || activeTab === 'Formulaire de Rapport') {
    return (
      <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7 p-4 pb-24 sm:p-7 lg:p-10 md:pb-10 animate-in fade-in duration-200">
        {renderSegmentedTabs()}

        <div className="flex items-start gap-4 rounded-[1.75rem] border border-slate-200/80 bg-white p-5 sm:p-7 card-shadow-lg">
          <div className="accent-purple flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl text-purple-600">
            <FileText size={25} />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Rapport Mensuel de Groupe</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">
              Transmission du bilan d'activité et des faits marquants du Groupe {getColorGroupLabel(groupColor)} au Grand Leader.
            </p>
          </div>
        </div>

        <div className="space-y-5 rounded-[1.75rem] border border-slate-200/80 bg-white p-5 sm:p-7 card-shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${getColorGroupClasses(groupColor)}`}>
                Groupe {getColorGroupLabel(groupColor)}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-500">• Période : {reportMonthLabel}</span>
            </div>

            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${
              latestReport?.status === 'Submitted' ? 'border-amber-200 bg-amber-50 text-amber-800' :
              latestReport?.status === 'Reviewed' ? 'border-teal-200 bg-teal-50 text-teal-800' :
              'border-slate-200 bg-slate-100 text-slate-600'
            }`}>
              {getStatusLabel(latestReport?.status || 'Draft')}
            </span>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-800">
              Synthèse & Observations Pédagogiques
            </label>
            <textarea
              className="h-60 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 p-4 font-sans text-sm leading-7 text-slate-800 outline-none transition-all placeholder-slate-400 focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-100"
              placeholder="Indiquez l'évolution des recrues, le taux de mémorisation des versets, les difficultés rencontrées et les besoins matériels..."
              value={reportContent}
              onChange={e => { setReportContent(e.target.value); setReportDirty(true); }}
            />
            <div className="mt-2 flex items-start justify-between gap-3 text-[11px] leading-relaxed text-slate-400">
              <span>Mentionnez les candidats prêts pour l'examen de passage de grade.</span>
              <span className="shrink-0 font-semibold text-slate-500">{pluralize(reportContent.length, 'caractère')}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse items-stretch justify-end gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => handleSaveReport('Draft')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors cursor-pointer hover:bg-slate-50"
            >
              <Save size={16} />
              Enregistrer Brouillon
            </button>
            <button
              type="button"
              onClick={() => handleSaveReport('Submitted')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all cursor-pointer hover:bg-rose-700 active:scale-[0.98]"
            >
              <CheckCircle2 size={16} />
              Soumettre le Rapport
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

