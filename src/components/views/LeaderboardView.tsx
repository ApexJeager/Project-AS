import React, { useState } from 'react';
import { useAppContext } from '../../AppContext';
import { Child } from '../../types';
import { RANK_SYSTEM, getNextRankInfo } from '../../constants/ranks';
import { getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getRankBadgeClasses, getRankDisplay } from '../../utils';
import PromotionModal from '../PromotionModal';
import RecruitQualificationModal from '../RecruitQualificationModal';
import { 
  Trophy, 
  Search, 
  Sparkles, 
  Award, 
  Rocket, 
  BookOpen, 
  Filter, 
  ChevronRight,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

export default function LeaderboardView() {
  const { children, currentUser } = useAppContext();
  
  // Initial group filter: if Pilote/Helper default to their group, else 'All'
  const [selectedGroup, setSelectedGroup] = useState<string>(
    currentUser.color_group ? currentUser.color_group : 'All'
  );
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showRanksRoadmap, setShowRanksRoadmap] = useState<boolean>(false);

  // Modal states
  const [selectedChildForPromotion, setSelectedChildForPromotion] = useState<Child | null>(null);
  const [selectedChildForRecruit, setSelectedChildForRecruit] = useState<Child | null>(null);

  // Filter and sort children by total_accumulated_points descending
  const filteredChildren = children
    .filter(child => {
      if (selectedGroup !== 'All' && child.color_group !== selectedGroup) return false;
      if (statusFilter !== 'All' && child.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const fullName = `${child.first_name} ${child.last_name}`.toLowerCase();
        return fullName.includes(query) || child.current_rank.toLowerCase().includes(query);
      }
      return true;
    })
    .sort((a, b) => b.total_accumulated_points - a.total_accumulated_points);

  const readyForPromotionCount = children.filter(c => getNextRankInfo(c).isEligible).length;
  const showPodium = filteredChildren.length > 0 && selectedGroup === 'All' && !searchQuery;
  const podiumChildren = showPodium ? filteredChildren.slice(0, 3) : [];
  const listChildren = showPodium ? filteredChildren.slice(3) : filteredChildren;

  // Same rule as the server: Dev/Admin everywhere, a Pilote only for their own group.
  const canManageProgress = (child: Child) =>
    currentUser.role === 'Dev' || currentUser.role === 'Admin' ||
    (currentUser.role === 'Pilote' && currentUser.color_group === child.color_group);

  const renderChildActions = (child: Child, isEligible: boolean, stacked = false) => {
    if (!canManageProgress(child)) return null;
    if (!isEligible && child.status !== 'Recruit') return null;

    return (
      <div className={`flex gap-2 ${stacked ? 'w-full flex-col sm:flex-row md:flex-col' : 'items-center'}`}>
        {isEligible && (
          <button
            type="button"
            onClick={() => setSelectedChildForPromotion(child)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-500 text-amber-950 card-shadow transition-all cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 ${stacked ? 'w-full' : ''}`}
          >
            <Sparkles size={14} />
            Promouvoir
          </button>
        )}

        {child.status === 'Recruit' && (
          <button
            type="button"
            onClick={() => setSelectedChildForRecruit(child)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 ${stacked ? 'w-full' : ''}`}
          >
            <ShieldCheck size={14} />
            Qualif
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-28 md:pb-10 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="accent-coral p-6 sm:p-8 rounded-[2rem] border border-rose-100 card-shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute -top-20 -right-12 w-64 h-64 bg-white/45 rounded-full pointer-events-none" />
        <div className="absolute -bottom-20 right-40 w-40 h-40 bg-orange-100/45 rounded-full pointer-events-none" />

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-extrabold text-rose-700 uppercase tracking-[0.16em] mb-3 bg-white/70 px-3 py-1.5 rounded-full border border-white/80">
            <Trophy size={14} />
            <span>Tableau d'Honneur & Hiérarchie Officielle</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Classement Général des Astronautes
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-2xl leading-relaxed">
            Progression en temps réel basée sur le barème quotidien de 250 points et validation solennelle des versets bibliques de rang.
          </p>
        </div>

        <div className="flex items-center gap-3 relative z-10 shrink-0">
          <div className="hidden lg:flex w-14 h-14 rounded-2xl solid-coral text-white items-center justify-center card-shadow rotate-3">
            <Trophy size={26} />
          </div>
          <button
            type="button"
            aria-expanded={showRanksRoadmap}
            aria-controls="ranks-roadmap"
            onClick={() => setShowRanksRoadmap(!showRanksRoadmap)}
            className="flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 text-xs sm:text-sm font-bold border border-rose-200 transition-all cursor-pointer card-shadow active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            <BookOpen size={17} />
            {showRanksRoadmap ? 'Masquer la Hiérarchie' : 'Matrice des 18 Rangs'}
          </button>
        </div>
      </div>

      {/* Promotion Alert Banner if any kids are ready */}
      {readyForPromotionCount > 0 && (
        <div className="p-4 sm:p-5 accent-amber border border-amber-200 rounded-2xl flex items-center gap-4 card-shadow relative overflow-hidden">
          <div className="absolute -right-8 -top-10 w-28 h-28 rounded-full bg-white/45" />
          <div className="relative w-12 h-12 rounded-2xl bg-amber-400 text-amber-950 flex items-center justify-center font-bold shrink-0 card-shadow -rotate-3">
            <Sparkles size={22} />
          </div>
          <div className="relative">
            <p className="font-display font-extrabold text-amber-950 text-sm sm:text-base tracking-tight">
              {readyForPromotionCount} {readyForPromotionCount === 1 ? 'candidat est prêt' : 'candidats sont prêts'} pour la promotion de rang !
            </p>
            <p className="text-xs sm:text-sm text-amber-800 mt-1 leading-relaxed">
              Le seuil de points a été franchi. Évaluez la récitation du verset assigné.
            </p>
          </div>
        </div>
      )}

      {/* 18 Ranks Roadmap Reference (Collapsible) */}
      {showRanksRoadmap && (
        <section id="ranks-roadmap" className="bg-white rounded-[1.75rem] p-5 sm:p-6 border border-purple-100 card-shadow-lg space-y-5 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-100 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl accent-purple text-purple-700 flex items-center justify-center shrink-0">
                <Award size={22} />
              </div>
              <div>
                <h3 className="font-display font-extrabold text-slate-900 text-lg tracking-tight">Système Officiel des 18 Rangs Astronautes</h3>
                <p className="text-xs text-slate-500 mt-1">Le chemin de progression, étape par étape</p>
              </div>
            </div>
            <span className="self-start sm:self-auto inline-flex items-center gap-1 text-xs text-purple-700 font-bold bg-purple-50 border border-purple-100 px-3 py-1.5 rounded-full">
              Paliers & Versets Bibliques <ChevronRight size={13} />
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {RANK_SYSTEM.map((rank, idx) => (
              <div key={rank.title} className={`p-4 rounded-2xl border space-y-3 card-shadow transition-transform hover:-translate-y-0.5 ${
                idx % 4 === 0 ? 'accent-coral border-rose-100' :
                idx % 4 === 1 ? 'accent-teal border-teal-100' :
                idx % 4 === 2 ? 'accent-orange border-orange-100' :
                'accent-blue border-blue-100'
              }`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-xl text-xs font-mono font-extrabold flex items-center justify-center shrink-0 card-shadow ${
                      idx % 4 === 0 ? 'bg-rose-500 text-white' :
                      idx % 4 === 1 ? 'bg-teal-500 text-white' :
                      idx % 4 === 2 ? 'bg-orange-500 text-white' :
                      'bg-blue-500 text-white'
                    }`}>
                      {idx + 1}
                    </span>
                    <h5 className="font-display font-extrabold text-sm text-slate-900 leading-snug">{rank.title}</h5>
                  </div>
                  <span className="shrink-0 text-[11px] font-mono font-extrabold text-slate-700 bg-white/85 px-2.5 py-1 rounded-full border border-white">
                    {rank.points} pts
                  </span>
                </div>
                <div className="flex items-start gap-2 text-xs text-slate-600 font-medium bg-white/55 rounded-xl px-3 py-2">
                  <BookOpen size={14} className="text-slate-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{rank.verse}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters & Search Bar */}
      <section className="bg-white p-4 sm:p-5 rounded-[1.75rem] border border-blue-100 card-shadow space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-blue-700 uppercase tracking-[0.12em]">
          <Filter size={14} />
          <span>Affiner le classement</span>
        </div>
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" />
            <input
              type="text"
              aria-label="Rechercher un astronaute ou un rang"
              placeholder="Rechercher un astronaute ou rang..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 focus:bg-white transition-all font-medium"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3">
            {/* Group Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap scrollbar-none bg-blue-50/60 p-1.5 rounded-2xl border border-blue-100" role="group" aria-label="Filtrer le classement par groupe">
              {['All', 'Red', 'Green', 'Yellow', 'Blue'].map((grp) => (
                <button
                  key={grp}
                  type="button"
                  aria-pressed={selectedGroup === grp}
                  onClick={() => setSelectedGroup(grp)}
                  className={`shrink-0 min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1 ${
                    selectedGroup === grp
                      ? grp === 'All'
                        ? 'bg-blue-600 text-white border-blue-600 card-shadow'
                        : `${getColorGroupClasses(grp)} ring-2 ring-slate-200`
                      : 'bg-transparent text-slate-500 border-transparent hover:bg-white hover:text-blue-700'
                  }`}
                >
                  {getColorGroupLabel(grp)}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <select
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[44px] px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 cursor-pointer"
            >
              <option value="All">Tous les Statuts</option>
              <option value="Qualified Astronaute">Astronautes Qualifiés</option>
              <option value="Recruit">Recrues</option>
            </select>
          </div>
        </div>
      </section>

      {/* Leaderboard Podium / Ranking Cards */}
      <div className="bg-white rounded-[1.75rem] border border-rose-100 card-shadow-lg overflow-hidden">
        {filteredChildren.length === 0 ? (
          <div className="p-10 sm:p-14 text-center">
            <div className="w-20 h-20 mx-auto rounded-[1.75rem] accent-blue text-blue-500 flex items-center justify-center mb-5 rotate-3">
              <Rocket size={34} />
            </div>
            <p className="font-display font-extrabold text-lg text-slate-800">Aucun candidat ne correspond aux filtres.</p>
            <p className="text-sm text-slate-500 mt-2">Modifiez votre recherche ou vos filtres pour retrouver vos astronautes.</p>
          </div>
        ) : (
          <>
            <div className="px-5 sm:px-6 py-4 bg-white border-b border-rose-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl accent-coral text-rose-600 flex items-center justify-center">
                  <Trophy size={18} />
                </div>
                <h3 className="font-display font-extrabold text-slate-900 tracking-tight">Le classement</h3>
              </div>
              <span className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-100 px-3 py-1.5 rounded-full">
                {filteredChildren.length} {filteredChildren.length === 1 ? 'astronaute' : 'astronautes'}
              </span>
            </div>

            {showPodium && (
              <section className="bg-gradient-to-br from-amber-50 via-rose-50/60 to-blue-50 p-4 sm:p-6 lg:p-8 border-b border-rose-100">
                <div className="text-center mb-7 sm:mb-9">
                  <span className="inline-flex items-center gap-2 text-[11px] font-extrabold text-amber-700 uppercase tracking-[0.16em] bg-white/75 border border-white px-3 py-1.5 rounded-full">
                    <Award size={14} /> Podium des Astronautes
                  </span>
                  <p className="text-sm text-slate-500 mt-3">Les trois premières places de cette aventure</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-4 lg:gap-6 items-start max-w-5xl mx-auto">
                  {podiumChildren.map((child, index) => {
                    const { nextRank, isEligible, progressPercent } = getNextRankInfo(child);

                    return (
                      <article
                        key={child.id}
                        className={`relative rounded-[1.75rem] p-5 sm:p-6 border card-shadow-lg ${
                          index === 0 ? 'md:order-2 md:-translate-y-2 bg-gradient-to-b from-amber-100 via-white to-white border-amber-200' :
                          index === 1 ? 'md:order-1 md:mt-8 bg-gradient-to-b from-slate-100 via-white to-white border-slate-200' :
                          'md:order-3 md:mt-12 bg-gradient-to-b from-orange-100 via-white to-white border-orange-200'
                        }`}
                      >
                        <div className="text-center">
                          <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl card-shadow border ${
                            index === 0 ? 'bg-amber-300 border-amber-200 rotate-3' :
                            index === 1 ? 'bg-slate-200 border-slate-300 -rotate-3' :
                            'bg-orange-200 border-orange-300 rotate-3'
                          }`}>
                            {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                          </div>
                          <p className={`text-[10px] font-extrabold uppercase tracking-[0.16em] mt-4 ${
                            index === 0 ? 'text-amber-700' : index === 1 ? 'text-slate-500' : 'text-orange-700'
                          }`}>
                            {index === 0 ? '1re place' : index === 1 ? '2e place' : '3e place'}
                          </p>
                          <h4 className="font-display font-extrabold text-slate-900 text-xl tracking-tight mt-1.5">
                            {child.first_name} {child.last_name}
                          </h4>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
                          <span className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-bold border ${getColorGroupClasses(child.color_group)}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${getColorGroupDot(child.color_group)}`} />
                            Groupe {getColorGroupLabel(child.color_group)}
                          </span>
                          <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${getRankBadgeClasses(child.current_rank)}`}>
                            {getRankDisplay(child.current_rank)}
                          </span>
                          {child.status === 'Recruit' && (
                            <span className="text-[10px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                              Recrue ({child.qualification_progress?.consecutive_weeks || 0}/3 sem.)
                            </span>
                          )}
                        </div>

                        <div className="accent-purple rounded-2xl border border-purple-100 p-4 my-5 text-center">
                          <span className="text-[10px] text-purple-600 font-extrabold uppercase tracking-[0.12em] block">Points Cumulés</span>
                          <div className="flex items-baseline justify-center gap-1.5 mt-1">
                            <span className="font-display text-3xl font-extrabold text-slate-900 tracking-tight">{child.total_accumulated_points}</span>
                            <span className="text-xs text-purple-600 font-bold">pts</span>
                          </div>
                        </div>

                        {nextRank ? (
                          <div className="space-y-2.5 mb-5">
                            <div className="flex items-start justify-between gap-3 text-[11px] text-slate-500">
                              <span>Vers : <strong className="text-slate-800 font-bold">{nextRank.title}</strong> ({nextRank.points} pts)</span>
                              <span className="font-mono font-extrabold text-teal-700 shrink-0">{progressPercent}%</span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${isEligible ? 'bg-amber-400' : 'bg-teal-500'}`}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3 mb-5 font-bold flex items-center justify-center gap-1.5 text-center">
                            <CheckCircle2 size={15} className="text-amber-500 shrink-0" /> Rang Ultime d'Excellence Atteint
                          </p>
                        )}

                        {renderChildActions(child, isEligible, true)}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {listChildren.length > 0 && (
              <div className="divide-y divide-slate-100">
                {listChildren.map((child, index) => {
                  const { nextRank, isEligible, progressPercent } = getNextRankInfo(child);
                  const position = showPodium ? index + 4 : index + 1;

                  return (
                    <article
                      key={child.id}
                      className={`p-4 sm:p-5 lg:p-6 transition-colors hover:bg-rose-50/35 flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
                        isEligible ? 'bg-amber-50/55' : 'bg-white'
                      }`}
                    >
                      {/* Left info */}
                      <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 flex-1 min-w-0">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl shrink-0 font-mono font-extrabold text-sm flex items-center justify-center bg-rose-50 text-rose-600 border border-rose-100">
                          #{position}
                        </div>

                        <div className="space-y-3 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display font-extrabold text-slate-900 text-base sm:text-lg tracking-tight">
                              {child.first_name} {child.last_name}
                            </span>
                            <span className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-bold border ${getColorGroupClasses(child.color_group)}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${getColorGroupDot(child.color_group)}`} />
                              Groupe {getColorGroupLabel(child.color_group)}
                            </span>
                            <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${getRankBadgeClasses(child.current_rank)}`}>
                              {getRankDisplay(child.current_rank)}
                            </span>
                            {child.status === 'Recruit' && (
                              <span className="text-[10px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                                Recrue ({child.qualification_progress?.consecutive_weeks || 0}/3 sem.)
                              </span>
                            )}
                          </div>

                          {/* Progress bar to next rank */}
                          {nextRank ? (
                            <div className="space-y-2 max-w-lg">
                              <div className="flex items-start justify-between gap-3 text-[11px] text-slate-500">
                                <span>Vers : <strong className="text-slate-800 font-bold">{nextRank.title}</strong> ({nextRank.points} pts)</span>
                                <span className="font-mono font-extrabold text-teal-700 shrink-0">{progressPercent}%</span>
                              </div>
                              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${isEligible ? 'bg-amber-400' : 'bg-teal-500'}`}
                                  style={{ width: `${progressPercent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-amber-800 font-bold flex items-center gap-1.5">
                              <CheckCircle2 size={15} className="text-amber-500" /> Rang Ultime d'Excellence Atteint
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right Score & Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-4 shrink-0 pl-14 sm:pl-16 lg:pl-0">
                        <div className="text-left sm:text-right accent-purple border border-purple-100 rounded-2xl px-4 py-2.5 min-w-[112px]">
                          <span className="text-[9px] text-purple-600 font-extrabold uppercase tracking-[0.12em] block">Points Cumulés</span>
                          <div className="flex items-baseline sm:justify-end gap-1 mt-0.5">
                            <span className="font-mono text-xl font-extrabold text-slate-900 tracking-tight">{child.total_accumulated_points}</span>
                            <span className="text-[10px] text-purple-500 font-bold">pts</span>
                          </div>
                        </div>

                        {renderChildActions(child, isEligible)}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Promotion Modal */}
      <PromotionModal
        child={selectedChildForPromotion}
        isOpen={Boolean(selectedChildForPromotion)}
        onClose={() => setSelectedChildForPromotion(null)}
      />

      {/* Recruit Qualification Modal */}
      <RecruitQualificationModal
        child={selectedChildForRecruit}
        isOpen={Boolean(selectedChildForRecruit)}
        onClose={() => setSelectedChildForRecruit(null)}
      />
    </div>
  );
}

