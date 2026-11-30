import React from 'react';
import { useAppContext } from '../AppContext';
import { getColorGroupDot, getColorGroupLabel, getRoleLabel } from '../utils';
import { 
  Users, 
  Database, 
  LayoutDashboard, 
  FileText, 
  Trophy, 
  Rocket, 
  Award,
  CalendarCheck,
  Sparkles,
  BookOpen
} from 'lucide-react';

export default function Sidebar() {
  const { currentUser, activeTab, setActiveTab } = useAppContext();

  const getNavItems = () => {
    switch (currentUser.role) {
      case 'Dev':
        return [
          { id: 'Users', icon: Users, label: 'Gestion des Utilisateurs' },
          { id: 'Logs', icon: Database, label: 'Journaux Système & BD' },
          { id: 'Leaderboard', icon: Trophy, label: 'Classement & Rangs' },
        ];
      case 'Admin':
        return [
          { id: 'Overview', icon: LayoutDashboard, label: 'Vue Globale' },
          { id: 'Leaderboard', icon: Trophy, label: 'Classement & Rangs' },
          { id: 'Reports', icon: FileText, label: 'Rapports des Groupes' },
          { id: 'Roster', icon: Users, label: 'Effectif Global des Enfants' },
        ];
      case 'Pilote':
      case 'Co-Pilote':
      case 'Helper':
        return [
          { id: 'Daily Grading', icon: CalendarCheck, label: 'Notation Quotidienne' },
          { id: 'Group Roster', icon: Users, label: 'Effectif & Recrues' },
          { id: 'Leaderboard', icon: Trophy, label: 'Classement & Rangs' },
          { id: 'Report Form', icon: FileText, label: 'Rapport Mensuel' },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();

  const getPortalTitle = () => {
    if (currentUser.role === 'Dev') return 'Console Développeur';
    if (currentUser.role === 'Admin') return 'Administration';
    return `Groupe ${getColorGroupLabel(currentUser.color_group)}`;
  };

  return (
    <aside className="hidden md:flex w-64 flex-col justify-between h-[calc(100vh-2rem)] sticky top-4 ml-4 my-4 select-none shrink-0">
      <div className="bg-white rounded-2xl card-shadow p-5 space-y-6 flex-1 flex flex-col">
        {/* Brand */}
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-md">
            <Rocket size={20} />
          </div>
          <div>
            <h1 className="font-display text-base font-bold tracking-tight text-slate-900">Astronautes</h1>
            <p className="text-[10px] text-slate-500 font-medium">Ministère des Enfants</p>
          </div>
        </div>

        <div className="flex-1">
          <div className="flex items-center justify-between px-3 mb-3">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {getPortalTitle()}
            </span>
            {currentUser.color_group && (
              <span className={`w-2 h-2 rounded-full ${getColorGroupDot(currentUser.color_group)}`} />
            )}
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left relative group ${
                    isActive
                      ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                  }`}
                >
                  <Icon size={16} className={`transition-colors ${isActive ? 'text-rose-500' : 'text-slate-400 group-hover:text-slate-600'}`} />
                  <span className="truncate">{item.label}</span>
                  {isActive && (
                    <span className="absolute right-2.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Info in Sidebar */}
        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Rôle Actuel</span>
            <span className="font-semibold text-slate-700">{getRoleLabel(currentUser.role)}</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Groupe Assigné</span>
            <span className="font-medium text-slate-700">
              {currentUser.color_group ? `Groupe ${getColorGroupLabel(currentUser.color_group)}` : 'Supervision Globale'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

