import React, { useState, useRef, useEffect } from 'react';
import { useAppContext } from '../AppContext';
import { getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getRoleClasses, getRoleLabel } from '../utils';
import { ChevronDown, Rocket, Check, Sparkles, Shield, UserCircle2, Menu, Lock } from 'lucide-react';

export default function Header() {
  const { currentUser, users, setIsAiAssistantOpen, lockSession, setIsMobileDrawerOpen } = useAppContext();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Secure profile switch requiring target user PIN
  const handleSecureProfileSwitch = (targetUserId: string) => {
    setIsDropdownOpen(false);
    const target = users.find(u => u.id === targetUserId);
    const targetName = target ? target.name : 'l\'utilisateur';
    lockSession(targetUserId, `Authentification requise pour basculer sur le profil ${targetName}.`);
  };

  return (
    <>
      <header className="px-4 sm:px-6 py-3 flex items-center justify-between max-w-full">
        {/* Brand & Logo + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile hamburger button with 44px min touch target */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:hidden transition-colors cursor-pointer shrink-0 active:scale-95"
            aria-label="Ouvrir le menu principal"
          >
            <Menu size={20} />
          </button>

          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-md shrink-0 relative group md:hidden">
            <Rocket size={16} className="transition-transform group-hover:scale-110 duration-200" />
          </div>
          
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate md:hidden">
                Astronautes
              </span>
              {currentUser.color_group ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 border border-slate-200 text-slate-700 shrink-0">
                  <span className={`w-2 h-2 rounded-full ${getColorGroupDot(currentUser.color_group)}`} />
                  <span className="hidden xs:inline text-slate-500">Groupe</span> {getColorGroupLabel(currentUser.color_group)}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                  {currentUser.role}
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-medium truncate hidden sm:block tracking-wide md:hidden">
              Ministère des Enfants
            </span>
          </div>
        </div>

        {/* Header Actions: Lock, AI Assistant & User Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Lock Session Button */}
          <button
            type="button"
            onClick={() => lockSession(undefined, "Session verrouillée manuellement.")}
            className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer card-shadow active:scale-95 min-h-[36px]"
            title="Verrouiller la session avec code PIN"
            aria-label="Verrouiller la session"
          >
            <Lock size={14} className="text-slate-400" />
            <span className="hidden md:inline">Verrouiller</span>
          </button>

          {/* AI Assistant Button */}
          <button
            type="button"
            onClick={() => setIsAiAssistantOpen(true)}
            className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white border border-rose-500 p-2 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-md min-h-[36px] active:scale-95"
            title="Ouvrir l'Assistant IA Astronautes"
            aria-label="Assistant IA"
          >
            <Sparkles size={14} className="shrink-0" />
            <span className="hidden md:inline font-medium">Assistant IA</span>
          </button>

          {/* User Switcher Dropdown with Strict PIN Gate */}
          <div className="relative" ref={dropdownRef}>
            <button 
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              aria-label={`Profil : ${currentUser.name}. Changer de profil`}
              className="bg-[#fffaf8] hover:bg-rose-50/70 border border-rose-100 hover:border-rose-200 rounded-2xl md:rounded-[24px] p-1.5 sm:p-2.5 md:p-4 flex items-center justify-between transition-all cursor-pointer card-shadow group active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 text-left"
            >
              <div className="flex items-center gap-2 md:gap-3 min-w-0">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl bg-[#fffaf8] border border-rose-200 text-rose-600 shadow-sm flex items-center justify-center text-[11px] font-extrabold shrink-0 group-hover:bg-rose-50 group-hover:border-rose-300 transition-colors">
                  {currentUser.name.split(' ').map(n => n[0]).join('')}
                </div>
                {/* Name and role are hidden on phones to keep the header on one line */}
                <div className="min-w-0 hidden sm:block max-w-[160px] md:max-w-none">
                  <span className="block font-display font-bold text-sm md:text-base text-slate-800 leading-tight truncate">
                    {currentUser.name}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wide ${getRoleClasses(currentUser.role)}`}>
                      {getRoleLabel(currentUser.role)}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronDown size={14} className={`text-slate-400 group-hover:text-rose-500 transition-transform duration-200 shrink-0 ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-72 sm:w-80 bg-[#fffdfb] rounded-[24px] shadow-xl border border-rose-100 py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-200 divide-y divide-rose-50">
                <div className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      Changer de Profil
                    </p>
                    <p className="text-[10px] text-rose-500 font-medium mt-1 flex items-center gap-1.5">
                      <Lock size={10} />
                      <span>Code PIN requis pour chaque profil</span>
                    </p>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded font-semibold border ${getRoleClasses(currentUser.role)}`}>
                    Actuel : {currentUser.role}
                  </span>
                </div>

                <div className="py-1 max-h-64 overflow-y-auto">
                  {users.map(user => {
                    const isSelected = currentUser.id === user.id;
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => handleSecureProfileSwitch(user.id)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-all cursor-pointer card-shadow ${isSelected ? 'bg-rose-50 text-slate-900 border border-rose-200 rounded-xl' : 'bg-transparent text-slate-600 hover:bg-slate-50/50 rounded-xl hover:border-rose-100'}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-7 h-7 rounded-xl border flex items-center justify-center text-[10px] font-bold shrink-0 ${isSelected ? 'bg-rose-100 border-rose-200 text-rose-700' : 'bg-white border-slate-200 text-slate-500'}`}>
                            {user.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div className="min-w-0">
                            <p className={`font-semibold truncate ${isSelected ? 'text-slate-900' : 'text-slate-700'} text-[11px]`}>{user.name}</p>
                            <p className="text-[9px] text-slate-400 truncate">
                              {user.color_group ? `Gr. ${getColorGroupLabel(user.color_group)}` : 'Supervision Globale'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${getRoleClasses(user.role)}`}>
                            {user.role}
                          </span>
                          {isSelected ? (
                            <Check size={14} className="text-emerald-500" />
                          ) : (
                            <Lock size={12} className="text-slate-300" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDropdownOpen(false);
                      lockSession(undefined, "Session verrouillée. Entrez le code PIN pour vous reconnecter.");
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-[#fffaf8] hover:bg-rose-50/70 text-slate-700 hover:text-rose-600 transition-all cursor-pointer border border-rose-100 hover:border-rose-200 active:scale-95"
                  >
                    <Lock size={13} className="text-rose-500" />
                    <span>Verrouiller / Déconnexion</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}


