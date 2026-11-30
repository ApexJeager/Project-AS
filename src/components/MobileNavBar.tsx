import React, { useState } from 'react';
import { useAppContext } from '../AppContext';
import { getColorGroupDot, getColorGroupLabel } from '../utils';
import { 
  CalendarCheck, 
  Users, 
  Trophy, 
  Sparkles, 
  Menu, 
  LayoutDashboard, 
  Database,
  FileText,
  X
} from 'lucide-react';
import MobileDrawer from './MobileDrawer';

export default function MobileNavBar() {
  const { currentUser, activeTab, setActiveTab, isAiAssistantOpen, setIsAiAssistantOpen } = useAppContext();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const getNavItems = () => {
    switch (currentUser.role) {
      case 'Dev':
        return [
          { id: 'Users', icon: Users, label: 'Utilisateurs' },
          { id: 'Logs', icon: Database, label: 'BD & Logs' },
          { id: 'Leaderboard', icon: Trophy, label: 'Rangs' },
        ];
      case 'Admin':
        return [
          { id: 'Overview', icon: LayoutDashboard, label: 'Aperçu' },
          { id: 'Roster', icon: Users, label: 'Effectif' },
          { id: 'Leaderboard', icon: Trophy, label: 'Rangs' },
        ];
      case 'Pilote':
      case 'Co-Pilote':
      case 'Helper':
      default:
        return [
          { id: 'Daily Grading', icon: CalendarCheck, label: 'Notation' },
          { id: 'Group Roster', icon: Users, label: 'Effectif' },
          { id: 'Leaderboard', icon: Trophy, label: 'Rangs' },
        ];
    }
  };

  const navItems = getNavItems();

  return (
    <>
      {/* Sticky Bottom Navigation Bar (Visible only on mobile < md) */}
      <nav 
        id="mobile-bottom-nav" 
        className="fixed bottom-3 left-3 right-3 z-40 bg-white/95 backdrop-blur-md border border-slate-200 text-slate-400 md:hidden pb-safe card-shadow-xl rounded-2xl"
      >
        <div className="grid grid-cols-5 min-h-16 items-center px-1 pb-0.5">
          {/* Main 3 Tabs */}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id && !isAiAssistantOpen;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  if (isAiAssistantOpen) setIsAiAssistantOpen(false);
                }}
                className={`flex flex-col items-center justify-center h-full py-1 px-0.5 relative transition-colors cursor-pointer ${
                  isActive ? 'text-rose-600' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <div className={`relative p-1.5 rounded-xl transition-all ${isActive ? 'scale-105 bg-rose-100' : ''}`}>
                  <Icon size={18} className={isActive ? 'text-rose-600' : 'text-slate-400'} />
                </div>
                <span className={`text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-full ${isActive ? 'text-rose-600 font-semibold' : ''}`}>
                  {item.label}
                </span>
                {isActive && (
                  <span className="absolute top-0 w-8 h-0.5 bg-rose-500 rounded-full" />
                )}
              </button>
            );
          })}

          {/* AI Assistant Quick Toggle */}
          <button
            type="button"
            onClick={() => setIsAiAssistantOpen(!isAiAssistantOpen)}
            aria-label="Ouvrir l’assistant IA"
            className={`flex min-h-14 flex-col items-center justify-center h-full py-1 px-0.5 relative transition-colors cursor-pointer ${
              isAiAssistantOpen ? 'text-violet-600' : 'text-slate-400 hover:text-violet-500'
            }`}
          >
            <div className={`relative p-1.5 rounded-xl transition-all ${isAiAssistantOpen ? 'scale-105 bg-violet-100' : ''}`}>
              <Sparkles size={18} className={isAiAssistantOpen ? 'text-violet-600' : 'text-slate-400'} />
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-violet-500 animate-pulse ring-2 ring-white" />
            </div>
            <span className={`text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-full ${isAiAssistantOpen ? 'text-violet-600 font-semibold' : ''}`}>
              IA
            </span>
            {isAiAssistantOpen && (
              <span className="absolute top-0 w-8 h-0.5 bg-violet-500 rounded-full" />
            )}
          </button>

          {/* More / Menu Drawer Toggle */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Ouvrir le menu"
            className={`flex min-h-14 flex-col items-center justify-center h-full py-1 px-0.5 relative transition-colors cursor-pointer ${
              isDrawerOpen ? 'text-teal-600' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${isDrawerOpen ? 'bg-teal-100' : ''}`}>
              <Menu size={18} className={isDrawerOpen ? 'text-teal-600' : 'text-slate-400'} />
            </div>
            <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-full">
              Menu
            </span>
          </button>
        </div>
      </nav>

      {/* Slide-out Mobile Navigation Drawer */}
      <MobileDrawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
    </>
  );
}
