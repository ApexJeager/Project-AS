import React, { useState } from 'react';
import { useAppContext } from '../../AppContext';
import { getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getRankBadgeClasses, getRankDisplay, getStatusLabel, pluralize } from '../../utils';
import { getNextRankInfo } from '../../constants/ranks';
import { Child } from '../../types';
import LeaderboardView from './LeaderboardView';
import PromotionModal from '../PromotionModal';
import { 
  Users, 
  UserCheck, 
  Sparkles, 
  BarChart3, 
  Trophy, 
  BookOpen, 
  Award, 
  Rocket, 
  CheckCircle2, 
  FileText,
  Search,
  LayoutDashboard
} from 'lucide-react';

export default function AdminView() {
  const { currentUser, activeTab, setActiveTab, children, attendances, reports, updateReportStatus, lockSession } = useAppContext();
  const [selectedChildForPromotion, setSelectedChildForPromotion] = useState<Child | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterGroupFilter, setRosterGroupFilter] = useState('All');

  const isAdminOrDev = currentUser.role === 'Admin' || currentUser.role === 'Dev';

  if (!isAdminOrDev) {
    return (
      <div className="px-4 py-10 sm:py-16 max-w-lg mx-auto text-center animate-in fade-in">
        <div className="accent-amber border border-amber-200 rounded-[2rem] p-7 sm:p-9 text-amber-950 card-shadow-xl relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/50" />
          <div className="relative w-16 h-16 mx-auto mb-5 rounded-2xl bg-white text-amber-600 flex items-center justify-center card-shadow rotate-3">
            <Sparkles size={30} />
          </div>
          <p className="relative font-display font-extrabold text-xl tracking-tight">Accès Réservé à l'Administration</p>
          <p className="relative text-sm text-amber-800 mt-3 leading-relaxed">Vous devez disposer d'un compte Administrateur ou Développeur pour accéder à cette vue.</p>
          <button
            type="button"
            onClick={() => lockSession(undefined, "Accès réservé à l'Administration. Veuillez vous authentifier.")}
            className="relative mt-6 w-full px-5 py-3 bg-rose-600 text-white text-sm font-bold rounded-xl hover:bg-rose-700 transition-colors card-shadow cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            S'authentifier en tant qu'Administrateur
          </button>
        </div>
      </div>
    );
  }

  if (activeTab === 'Leaderboard' || activeTab === 'Ranks' || activeTab === 'Classement' || activeTab === 'Rangs') {
    return <LeaderboardView />;
  }

  // Top Mobile Segmented Sub-tabs
  const renderAdminSubTabs = () => (
    <div className="bg-white p-1.5 rounded-2xl flex items-center gap-1.5 max-w-full overflow-x-auto whitespace-nowrap scrollbar-none border border-rose-100 card-shadow" role="group" aria-label="Sections de l'administration">
      <button
        type="button"
        onClick={() => setActiveTab('Overview')}
        aria-pressed={activeTab === 'Overview' || activeTab === "Vue d'Ensemble"}
        className={`shrink-0 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
          activeTab === 'Overview' || activeTab === "Vue d'Ensemble"
            ? 'bg-rose-600 text-white card-shadow'
            : 'text-slate-500 hover:text-rose-700 hover:bg-rose-50'
        }`}
      >
        <LayoutDashboard size={14} />
        <span>Aperçu Global</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('Roster')}
        aria-pressed={activeTab === 'Roster' || activeTab === 'Tous les Enfants'}
        className={`shrink-0 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
          activeTab === 'Roster' || activeTab === 'Tous les Enfants'
            ? 'bg-rose-600 text-white card-shadow'
            : 'text-slate-500 hover:text-rose-700 hover:bg-rose-50'
        }`}
      >
        <Users size={14} />
        <span>Effectif des 4 Groupes ({children.length})</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('Reports')}
        aria-pressed={activeTab === 'Reports' || activeTab === 'Rapports Mensuels'}
        className={`shrink-0 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
          activeTab === 'Reports' || activeTab === 'Rapports Mensuels'
            ? 'bg-rose-600 text-white card-shadow'
            : 'text-slate-500 hover:text-rose-700 hover:bg-rose-50'
        }`}
      >
        <FileText size={14} />
        <span>Rapports Mensuels</span>
      </button>
    </div>
  );

  if (activeTab === 'Overview' || activeTab === "Vue d'Ensemble") {
    const totalKids = children.length;
    const qualifiedKids = children.filter(c => c.status === 'Qualified Astronaute').length;
    const recruitsCount = children.filter(c => c.status === 'Recruit').length;
    const totalPoints = children.reduce((sum, c) => sum + c.total_accumulated_points, 0);
    const readyPromotions = children.filter(c => getNextRankInfo(c).isEligible);

    const groupStats = ['Red', 'Green', 'Yellow', 'Blue'].map(color => {
      const groupKids = children.filter(c => c.color_group === color);
      const groupPts = groupKids.reduce((s, k) => s + k.total_accumulated_points, 0);
      return {
        color,
        count: groupKids.length,
        points: groupPts,
      };
    });

    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-28 md:pb-10 animate-in fade-in duration-200">
        {renderAdminSubTabs()}

        {/* Header */}
        <div className="accent-coral p-6 sm:p-8 rounded-[2rem] border border-rose-100 card-shadow-lg relative overflow-hidden">
          <div className="absolute -right-12 -top-16 w-56 h-56 rounded-full bg-white/45 pointer-events-none" />
          <div className="absolute right-24 -bottom-16 w-36 h-36 rounded-full bg-orange-100/50 pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-extrabold text-rose-700 uppercase tracking-[0.16em] mb-3 bg-white/70 px-3 py-1.5 rounded-full border border-white/80">
                <Trophy size={14} />
                <span>Portail d'Administration du Ministère</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">Supervision Globale des Astronautes</h2>
              <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">Supervision générale sur les 4 groupes de couleur, indicateurs d'assiduité et validation des rapports mensuels.</p>
            </div>
            <div className="hidden sm:flex w-20 h-20 shrink-0 rounded-[1.75rem] solid-coral text-white items-center justify-center card-shadow-lg -rotate-3">
              <Rocket size={36} />
            </div>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="accent-blue p-5 rounded-2xl border border-blue-100 card-shadow-lg relative overflow-hidden">
            <div className="absolute -right-5 -bottom-7 w-24 h-24 rounded-full bg-white/45" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold text-blue-700 uppercase tracking-[0.12em]">Total des Inscrits</p>
                <p className="text-4xl font-display font-extrabold text-slate-900 mt-3 tracking-tight">{totalKids}</p>
              </div>
              <div className="w-12 h-12 bg-blue-500 rounded-2xl flex items-center justify-center text-white card-shadow rotate-3">
                <Users size={23} />
              </div>
            </div>
            <p className="relative inline-flex mt-4 text-xs text-blue-800 font-semibold bg-white/75 border border-white/90 px-2.5 py-1 rounded-full">{pluralize(recruitsCount, 'recrue')} en formation</p>
          </div>

          <div className="accent-emerald p-5 rounded-2xl border border-emerald-100 card-shadow-lg relative overflow-hidden">
            <div className="absolute -right-5 -bottom-7 w-24 h-24 rounded-full bg-white/45" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-[0.12em]">Astronautes Qualifiés</p>
                <p className="text-4xl font-display font-extrabold text-slate-900 mt-3 tracking-tight">{qualifiedKids}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center text-white card-shadow -rotate-3">
                <UserCheck size={23} />
              </div>
            </div>
            <p className="relative inline-flex mt-4 text-xs text-emerald-800 font-bold bg-white/75 border border-white/90 px-2.5 py-1 rounded-full">{Math.round((qualifiedKids / (totalKids || 1)) * 100)}% de taux de qualification</p>
          </div>

          <div className="accent-orange p-5 rounded-2xl border border-orange-100 card-shadow-lg relative overflow-hidden">
            <div className="absolute -right-5 -bottom-7 w-24 h-24 rounded-full bg-white/45" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold text-orange-700 uppercase tracking-[0.12em]">Prêts pour Promotion</p>
                <p className="text-4xl font-display font-extrabold text-slate-900 mt-3 tracking-tight">{readyPromotions.length}</p>
              </div>
              <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center text-white card-shadow rotate-3">
                <Sparkles size={23} />
              </div>
            </div>
            <p className="relative inline-flex mt-4 text-xs text-orange-800 font-semibold bg-white/75 border border-white/90 px-2.5 py-1 rounded-full">Examen de verset en attente</p>
          </div>

          <div className="accent-purple p-5 rounded-2xl border border-purple-100 card-shadow-lg relative overflow-hidden">
            <div className="absolute -right-5 -bottom-7 w-24 h-24 rounded-full bg-white/45" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold text-purple-700 uppercase tracking-[0.12em]">Points Attribués</p>
                <p className="text-4xl font-display font-extrabold text-slate-900 mt-3 tracking-tight">{totalPoints.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-purple-500 rounded-2xl flex items-center justify-center text-white card-shadow -rotate-3">
                <BarChart3 size={23} />
              </div>
            </div>
            <p className="relative inline-flex mt-4 text-xs text-purple-800 font-semibold bg-white/75 border border-white/90 px-2.5 py-1 rounded-full">Sur 8 critères officiels</p>
          </div>
        </div>

        {/* Group Distribution & Points */}
        <section className="bg-white rounded-[1.75rem] border border-slate-100 card-shadow p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl accent-teal text-teal-700 flex items-center justify-center">
              <Award size={20} />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900 tracking-tight">Aperçu des Groupes de Couleur</h3>
              <p className="text-xs text-slate-500 mt-0.5">Effectifs et points cumulés de chaque équipe</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {groupStats.map(stat => (
              <div key={stat.color} className={`p-5 rounded-2xl border ${getColorGroupClasses(stat.color as any)} card-shadow transition-transform hover:-translate-y-0.5`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ring-4 ring-white/80 ${getColorGroupDot(stat.color as any)}`} />
                    <p className="text-sm font-bold">Groupe {getColorGroupLabel(stat.color)}</p>
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-white/80 border border-white/90">
                    {stat.points} pts
                  </span>
                </div>
                <p className="text-3xl font-display font-extrabold mt-5">{stat.count} <span className="text-sm font-sans font-semibold opacity-70">candidats</span></p>
              </div>
            ))}
          </div>
        </section>

        {/* Pending Promotions list */}
        {readyPromotions.length > 0 && (
          <section className="bg-white rounded-[1.75rem] border border-amber-200 card-shadow-lg overflow-hidden">
            <div className="accent-amber px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/70">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400 text-amber-950 flex items-center justify-center card-shadow shrink-0">
                  <BookOpen size={21} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-slate-900 text-base sm:text-lg tracking-tight">Candidats Prêts pour l'Examen de Récitation Biblique</h3>
                  <p className="text-xs text-amber-800 mt-1">Une nouvelle étape de leur aventure les attend</p>
                </div>
              </div>
              <span className="self-start sm:self-auto text-xs font-extrabold bg-white text-amber-800 px-3 py-1.5 rounded-full border border-amber-200 card-shadow">
                {pluralize(readyPromotions.length, 'Éligible')}
              </span>
            </div>

            <div className="divide-y divide-amber-100 px-5 sm:px-6">
              {readyPromotions.map(child => {
                const { nextRank } = getNextRankInfo(child);
                return (
                  <div key={child.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl solid-coral text-white text-sm font-extrabold flex items-center justify-center shrink-0 card-shadow">
                        {child.first_name[0]}{child.last_name[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{child.first_name} {child.last_name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getColorGroupClasses(child.color_group)}`}>
                            Groupe {getColorGroupLabel(child.color_group)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                          {getRankDisplay(child.current_rank)} <span className="text-rose-400 px-1">→</span> <strong className="text-slate-800">{nextRank?.title}</strong> <span className="text-amber-700">({nextRank?.verse})</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedChildForPromotion(child)}
                      className="w-full sm:w-auto min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-500 text-amber-950 rounded-xl text-xs font-extrabold card-shadow transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                    >
                      <Sparkles size={14} />
                      Examen
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <PromotionModal
          child={selectedChildForPromotion}
          isOpen={Boolean(selectedChildForPromotion)}
          onClose={() => setSelectedChildForPromotion(null)}
        />
      </div>
    );
  }

  if (activeTab === 'Reports' || activeTab === 'Rapports Mensuels') {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-8 pb-28 md:pb-10 animate-in fade-in duration-200">
        {renderAdminSubTabs()}

        <div className="accent-blue rounded-[2rem] border border-blue-100 card-shadow-lg p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/50" />
          <div className="relative flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-blue-500 text-white flex items-center justify-center card-shadow shrink-0 -rotate-3">
              <FileText size={28} />
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-blue-700 uppercase tracking-[0.16em] mb-1.5">Suivi des équipes</div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Rapports Mensuels de Groupe</h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">Consultez et validez les récapitulatifs mensuels soumis par les Pilotes de Groupe.</p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="bg-white rounded-[1.75rem] border border-blue-100 card-shadow p-10 sm:p-14 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl accent-blue text-blue-500 flex items-center justify-center mb-4">
                <FileText size={28} />
              </div>
              <h3 className="font-display text-lg font-extrabold text-slate-800">Aucun rapport mensuel</h3>
              <p className="text-sm text-slate-500 mt-2">Les récapitulatifs soumis par les Pilotes de Groupe apparaîtront ici.</p>
            </div>
          ) : reports.map(report => (
            <article key={report.id} className="bg-white p-5 sm:p-6 rounded-[1.75rem] border border-blue-100 card-shadow-lg space-y-5 transition-transform hover:-translate-y-0.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${getColorGroupClasses(report.color_group)}`}>
                    <span className={`w-2 h-2 rounded-full ${getColorGroupDot(report.color_group)}`} />
                    Groupe {getColorGroupLabel(report.color_group)}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 border border-blue-100 px-3 py-1.5 font-mono text-xs font-bold">{report.month_year}</span>
                </div>
                <span className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  report.status === 'Submitted' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                  report.status === 'Reviewed' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                  'bg-slate-50 text-slate-600 border-slate-200'
                }`}>
                  {report.status === 'Reviewed' && <CheckCircle2 size={13} />}
                  {getStatusLabel(report.status)}
                </span>
              </div>
              <p className="text-slate-700 bg-slate-50/80 border border-slate-100 rounded-2xl p-4 sm:p-5 text-sm leading-relaxed whitespace-pre-wrap">{report.content}</p>

              {report.status === 'Submitted' && (
                <div className="pt-4 border-t border-blue-50 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => updateReportStatus(report.id, 'Reviewed')}
                    className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer card-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
                  >
                    <CheckCircle2 size={17} />
                    Valider le Rapport
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'Roster' || activeTab === 'Tous les Enfants') {
    const filteredRosterChildren = children.filter(child => {
      if (rosterGroupFilter !== 'All' && child.color_group !== rosterGroupFilter) return false;
      if (rosterSearch.trim()) {
        const q = rosterSearch.toLowerCase();
        return `${child.first_name} ${child.last_name}`.toLowerCase().includes(q) ||
               child.current_rank.toLowerCase().includes(q);
      }
      return true;
    });

    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-28 md:pb-10 animate-in fade-in duration-200">
        {renderAdminSubTabs()}

        <div className="accent-purple rounded-[2rem] border border-purple-100 card-shadow-lg p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/50" />
          <div className="relative flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-purple-500 text-white flex items-center justify-center card-shadow shrink-0 rotate-3">
              <Users size={28} />
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-purple-700 uppercase tracking-[0.16em] mb-1.5">Annuaire des astronautes</div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Répertoire Général de Tous les Enfants</h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">Annuaire complet des membres répartis dans les 4 groupes de couleur.</p>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-[1.75rem] border border-purple-100 card-shadow flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-purple-400" />
            <input
              type="text"
              aria-label="Rechercher un enfant par nom ou rang"
              placeholder="Rechercher par nom ou rang..."
              value={rosterSearch}
              onChange={e => setRosterSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-400 focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap scrollbar-none pb-1 lg:pb-0" role="group" aria-label="Filtrer l'effectif par groupe">
            {['All', 'Red', 'Green', 'Yellow', 'Blue'].map((grp) => (
              <button
                key={grp}
                type="button"
                aria-pressed={rosterGroupFilter === grp}
                onClick={() => setRosterGroupFilter(grp)}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-1 ${
                  rosterGroupFilter === grp
                    ? grp === 'All'
                      ? 'bg-rose-600 text-white border-rose-600 card-shadow'
                      : `${getColorGroupClasses(grp)} ring-2 ring-slate-200 ring-offset-1`
                    : 'bg-white text-slate-500 border-slate-200 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                }`}
              >
                {getColorGroupLabel(grp)}
              </button>
            ))}
          </div>
        </div>

        {/* Dual Mode: Desktop Table / Mobile Cards */}
        <div className="bg-white rounded-[1.75rem] card-shadow-lg border border-purple-100 overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-purple-50/70 border-b border-purple-100 text-slate-500 font-extrabold uppercase tracking-[0.1em] text-[10px]">
                <tr>
                  <th className="px-5 py-4">Nom & Prénom</th>
                  <th className="px-5 py-4">Groupe</th>
                  <th className="px-5 py-4">Rang</th>
                  <th className="px-5 py-4">Total Points</th>
                  <th className="px-5 py-4">Statut</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRosterChildren.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center">
                      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl accent-purple text-purple-500 flex items-center justify-center">
                        <Search size={24} />
                      </div>
                      <p className="font-display font-bold text-slate-700">Aucun enfant ne correspond aux critères.</p>
                      <p className="text-xs text-slate-500 mt-1.5">Essayez un autre nom, rang ou groupe.</p>
                    </td>
                  </tr>
                ) : (
                  filteredRosterChildren.map(child => {
                    const { isEligible, nextRank } = getNextRankInfo(child);
                    return (
                      <tr key={child.id} className="hover:bg-rose-50/35 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl accent-coral text-rose-700 font-extrabold flex items-center justify-center text-xs shrink-0">
                              {child.first_name[0]}{child.last_name[0]}
                            </div>
                            <span className="font-bold text-slate-900">{child.first_name} {child.last_name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${getColorGroupClasses(child.color_group)}`}>
                            <span className={`w-2 h-2 rounded-full ${getColorGroupDot(child.color_group)}`} />
                            Groupe {getColorGroupLabel(child.color_group)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${getRankBadgeClasses(child.current_rank)}`}>
                            {getRankDisplay(child.current_rank)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex bg-purple-50 text-purple-800 px-2.5 py-1 rounded-full font-mono font-bold text-xs">{child.total_accumulated_points} pts</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            child.status === 'Qualified Astronaute' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                            {getStatusLabel(child.status)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {isEligible ? (
                            <button
                              type="button"
                              onClick={() => setSelectedChildForPromotion(child)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 bg-amber-400 hover:bg-amber-500 text-amber-950 rounded-xl text-xs font-extrabold card-shadow cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                            >
                              <Sparkles size={13} />
                              Promouvoir ({nextRank?.title})
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-slate-500 text-xs font-medium"><Rocket size={13} /> En progression</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Card View */}
          <div className="md:hidden p-3 space-y-3 bg-purple-50/35">
            {filteredRosterChildren.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-purple-100">
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl accent-purple text-purple-500 flex items-center justify-center">
                  <Search size={24} />
                </div>
                <p className="font-display font-bold text-slate-700 text-sm">Aucun enfant ne correspond aux critères.</p>
                <p className="text-xs text-slate-500 mt-1.5">Essayez un autre nom, rang ou groupe.</p>
              </div>
            ) : (
              filteredRosterChildren.map(child => {
                const { isEligible, nextRank } = getNextRankInfo(child);
                return (
                  <article key={child.id} className="p-4 space-y-4 bg-white rounded-2xl border border-purple-100 card-shadow">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl accent-coral text-rose-700 font-extrabold flex items-center justify-center text-sm shrink-0">
                          {child.first_name[0]}{child.last_name[0]}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-display font-extrabold text-slate-900 text-base tracking-tight">
                            {child.first_name} {child.last_name}
                          </h4>
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getColorGroupClasses(child.color_group)} mt-1.5`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${getColorGroupDot(child.color_group)}`} />
                            Groupe {getColorGroupLabel(child.color_group)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${getRankBadgeClasses(child.current_rank)}`}>
                          {getRankDisplay(child.current_rank)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                          child.status === 'Qualified Astronaute' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}>
                          {getStatusLabel(child.status)}
                        </span>
                      </div>
                    </div>

                    <div className="accent-purple p-3.5 rounded-xl border border-purple-100 flex items-center justify-between text-xs">
                      <span className="text-purple-700 font-semibold">Total Cumulé :</span>
                      <span className="font-mono font-extrabold text-slate-900 text-sm">{child.total_accumulated_points} pts</span>
                    </div>

                    {isEligible ? (
                      <button
                        type="button"
                        onClick={() => setSelectedChildForPromotion(child)}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-amber-400 hover:bg-amber-500 text-amber-950 rounded-xl text-xs font-extrabold card-shadow transition-all cursor-pointer min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                      >
                        <Sparkles size={15} />
                        <span>Promouvoir au rang de {nextRank?.title}</span>
                      </button>
                    ) : (
                      <p className="flex items-center justify-center gap-2 text-xs text-slate-500 font-medium"><Rocket size={14} /> En progression vers le prochain rang</p>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>

        <PromotionModal
          child={selectedChildForPromotion}
          isOpen={Boolean(selectedChildForPromotion)}
          onClose={() => setSelectedChildForPromotion(null)}
        />
      </div>
    );
  }

  return null;
}

