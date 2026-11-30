import React from 'react';
import { useAppContext } from '../AppContext';
import { getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getRoleClasses, getRoleLabel } from '../utils';
import { 
  X, 
  UserCircle2, 
  Check, 
  CalendarCheck, 
  Users, 
  Trophy, 
  FileText, 
  Database, 
  Sparkles, 
  RotateCcw, 
  BookOpen, 
  Shield, 
  LayoutDashboard,
  Rocket,
  Lock,
  KeyRound
} from 'lucide-react';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const { 
    currentUser, 
    users, 
    activeTab, 
    setActiveTab, 
    setIsAiAssistantOpen,
    resetDatabase,
    lockSession,
  } = useAppContext();

  if (!isOpen) return null;

  const handleUserChange = (userId: string) => {
    onClose();
    const target = users.find(u => u.id === userId);
    const targetName = target ? target.name : 'l\'utilisateur';
    lockSession(userId, `Authentification PIN requise pour basculer sur le profil ${targetName}.`);
  };

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    onClose();
  };

  const handleOpenAi = () => {
    setIsAiAssistantOpen(true);
    onClose();
  };

  const handleLockSession = () => {
    onClose();
    lockSession(undefined, "Session verrouillée manuellement.");
  };

  const handleReset = () => {
    // resetDatabase asks the Dev to type RESET before anything is deleted.
    onClose();
    void resetDatabase();
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden flex animate-in fade-in duration-200">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-700/20 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content */}
      <div className="relative ml-auto w-[85%] max-w-sm bg-[#fffdfb] text-slate-800 h-full card-shadow-xl border-l border-rose-100 rounded-l-[28px] flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-250 z-10">
        
        {/* Header */}
        <div className="p-5 border-b border-rose-100/80 bg-white/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl solid-coral border border-rose-200 card-shadow flex items-center justify-center text-white">
              <Rocket size={20} />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-800 leading-tight">Astronautes</h3>
              <p className="text-[11px] text-slate-500 font-medium">Ministère des Enfants</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            aria-label="Fermer le menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body content */}
        <div className="p-5 space-y-6 flex-1">
          
          {/* Active User Card */}
          <div className="accent-coral rounded-[24px] p-4 border border-rose-100 card-shadow space-y-3">
            <div className="flex items-center justify-between text-[10px] text-rose-500 uppercase tracking-wider font-bold">
              <span>Profil Actif</span>
              <span className={`px-2 py-1 rounded-full border normal-case tracking-normal ${getRoleClasses(currentUser.role)}`}>
                {currentUser.role}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white border border-rose-200 text-rose-600 shadow-sm flex items-center justify-center text-sm font-extrabold shrink-0">
                {currentUser.name.split(' ').map(n => n[0]).join('')}
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-base text-slate-800 truncate">{currentUser.name}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="text-[11px] text-slate-500 font-medium">
                    {getRoleLabel(currentUser.role)}
                  </span>
                  {currentUser.color_group && (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getColorGroupClasses(currentUser.color_group)}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${getColorGroupDot(currentUser.color_group)}`} />
                      {getColorGroupLabel(currentUser.color_group)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-2">
              Navigation Rapide
            </p>

            {currentUser.role !== 'Dev' && currentUser.role !== 'Admin' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Daily Grading')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Daily Grading' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <CalendarCheck size={18} className="text-rose-500 shrink-0" />
                  <span>Feuille de Notation & Présences</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Group Roster')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Group Roster' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <Users size={18} className="text-teal-500 shrink-0" />
                  <span>Effectif du Groupe & Recrues</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Report Form')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Report Form' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <FileText size={18} className="text-orange-500 shrink-0" />
                  <span>Rapport Mensuel de Groupe</span>
                </button>
              </>
            )}

            {currentUser.role === 'Admin' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Overview')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Overview' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <LayoutDashboard size={18} className="text-blue-500 shrink-0" />
                  <span>Vue d'Ensemble Globale</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Roster')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Roster' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <Users size={18} className="text-teal-500 shrink-0" />
                  <span>Effectif Général des 4 Groupes</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Reports')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Reports' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <FileText size={18} className="text-purple-500 shrink-0" />
                  <span>Validation des Rapports Mensuels</span>
                </button>
              </>
            )}

            {currentUser.role === 'Dev' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Users')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Users' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <Users size={18} className="text-purple-500 shrink-0" />
                  <span>Gestion des Utilisateurs & Rôles</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('Logs')}
                  className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === 'Logs' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <Database size={18} className="text-blue-500 shrink-0" />
                  <span>Journaux Système & Données BD</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleSelectTab('Leaderboard')}
              className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all text-left cursor-pointer ${
                activeTab === 'Leaderboard' ? 'bg-rose-50 text-rose-700 border border-rose-200 card-shadow' : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
              }`}
            >
              <Trophy size={18} className="text-amber-500 shrink-0" />
              <span>Classement Général & 18 Rangs</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAi}
              className="w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold text-purple-700 bg-purple-50/70 hover:bg-purple-100 border border-purple-100 transition-all text-left cursor-pointer"
            >
              <Sparkles size={18} className="text-purple-500 shrink-0" />
              <span>Ouvrir l'Assistant IA Gemini</span>
            </button>
          </div>

          {/* User Switcher List with PIN Gate */}
          <div className="space-y-1.5 pt-4 border-t border-rose-100">
            <div className="flex items-center justify-between px-1 mb-2">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Changer d'Utilisateur
              </p>
              <span className="text-[9px] text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-1 font-semibold flex items-center gap-1">
                <Lock size={10} />
                <span>PIN requis</span>
              </span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {users.map(u => {
                const isSelected = u.id === currentUser.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleUserChange(u.id)}
                    className={`w-full text-left p-2.5 rounded-2xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-white text-slate-600 border border-transparent hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-xl border flex items-center justify-center text-[10px] font-bold shrink-0 ${isSelected ? 'bg-teal-100 border-teal-200 text-teal-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                        {u.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-700 truncate text-[11px]">{u.name}</p>
                        <p className="text-[9px] text-slate-400 truncate">
                          {u.color_group ? `Gr. ${getColorGroupLabel(u.color_group)}` : u.role}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSelected ? (
                        <Check size={14} className="text-teal-600 shrink-0" />
                      ) : (
                        <Lock size={12} className="text-slate-300 shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-rose-100 bg-white space-y-2.5">
          <button
            type="button"
            onClick={handleLockSession}
            className="w-full min-h-11 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer"
          >
            <Lock size={15} className="text-amber-600" />
            <span>Verrouiller l'écran (PIN)</span>
          </button>
          {currentUser.role === 'Dev' && (
          <button
            type="button"
            onClick={handleReset}
            className="w-full min-h-11 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-[11px] font-semibold bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Réinitialiser la base de données</span>
          </button>
          )}
          <p className="text-[10px] text-slate-400 text-center pt-1">
            Ministère des Enfants • v2.0 Mobile Optimized
          </p>
        </div>
      </div>
    </div>
  );
}
