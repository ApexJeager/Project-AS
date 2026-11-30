import React, { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '../AppContext';
import { getRoleClasses, getRoleLabel, getColorGroupClasses, getColorGroupDot, getColorGroupLabel, getInitials } from '../utils';
import { Shield, Lock, Unlock, Check, Delete, ChevronDown, Rocket, AlertCircle, Sparkles, Loader2 } from 'lucide-react';
import { User } from '../types';

export default function PinLockScreen() {
  const { users, currentUser, unlockSession, isLocked, targetLockUserId, lockReason } = useAppContext();
  
  const [selectedUserId, setSelectedUserId] = useState<string>(
    targetLockUserId || currentUser?.id || users[0]?.id || ''
  );
  const [pin, setPin] = useState<string>('');
  const [isError, setIsError] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  // True while the server checks the PIN (a few seconds), so the screen never looks frozen.
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  // Profiles load from the server first; typing a PIN before that would fail with "user not found".
  const profilesLoading = users.length === 0;
  const isBusy = isSuccess || isVerifying || profilesLoading;
  const [showProfileDropdown, setShowProfileDropdown] = useState<boolean>(false);

  // Sync selectedUserId if targetLockUserId changes
  useEffect(() => {
    if (targetLockUserId) {
      setSelectedUserId(targetLockUserId);
      setPin('');
      setIsError(false);
      setErrorMessage('');
    }
  }, [targetLockUserId]);

  // Profiles load asynchronously: once they arrive, make sure the selected id is a real profile,
  // so the PIN is always checked against the profile shown on screen.
  useEffect(() => {
    if (users.length > 0 && !users.some(u => u.id === selectedUserId)) {
      setSelectedUserId(users[0].id);
    }
  }, [users, selectedUserId]);

  const selectedUser = users.find(u => u.id === selectedUserId) || users[0] || currentUser;

  // Clear pin when selected user changes
  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    setPin('');
    setIsError(false);
    setErrorMessage('');
    setShowProfileDropdown(false);
  };

  const handleKeyPress = useCallback((digit: string) => {
    if (isBusy) return;
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setIsError(false);
      setErrorMessage('');

      // Auto submit upon 4th digit
      if (nextPin.length === 4) {
        void verifyPin(nextPin);
      }
    }
  }, [pin, isBusy, selectedUserId]);

  const handleBackspace = useCallback(() => {
    if (isBusy) return;
    setPin(prev => prev.slice(0, -1));
    setIsError(false);
    setErrorMessage('');
  }, [isBusy]);

  const handleClear = useCallback(() => {
    if (isBusy) return;
    setPin('');
    setIsError(false);
    setErrorMessage('');
  }, [isBusy]);

  const verifyPin = async (pinToTest: string) => {
    setIsVerifying(true);
    let result: { success: boolean; error?: string };
    try {
      result = await unlockSession(selectedUserId, pinToTest);
    } finally {
      setIsVerifying(false);
    }
    if (result.success) {
      setIsSuccess(true);
    } else {
      setIsError(true);
      setErrorMessage(result.error || 'Code PIN incorrect.');
      // Auto clear after error feedback
      setTimeout(() => {
        setPin('');
      }, 550);
    }
  };

  // Keyboard input listener
  useEffect(() => {
    if (!isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLocked, handleKeyPress, handleBackspace, handleClear]);

  if (!isLocked) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#fff9f7] flex flex-col items-center justify-between p-4 sm:p-6 text-slate-800 select-none overflow-y-auto overflow-x-hidden animate-in fade-in duration-200">
      
      {/* Soft playful background color */}
      <div className="absolute -top-24 -left-24 w-72 h-72 bg-rose-100/60 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-28 w-80 h-80 bg-teal-100/50 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-64 h-64 bg-amber-100/40 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header & Logo */}
      <div className="w-full max-w-md flex items-center justify-between pt-2 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl solid-coral border border-rose-200 card-shadow flex items-center justify-center text-white">
            <Rocket size={20} />
          </div>
          <div>
            <h1 className="font-display text-base font-bold tracking-tight text-slate-800 flex items-center gap-1.5">
              <span>Astronautes</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 border border-rose-100 text-rose-600">
                Sécurité PIN
              </span>
            </h1>
            <p className="text-[11px] text-slate-500 font-medium">Ministère des Enfants</p>
          </div>
        </div>
      </div>

      {/* Main Lockpad Card */}
      <div className="w-full max-w-sm my-auto flex flex-col items-center space-y-5 relative z-10 bg-white/95 backdrop-blur-sm border border-rose-100/80 rounded-[32px] p-4 sm:p-6 card-shadow-xl">
        
        {/* Security Warning / Reason Banner */}
        {lockReason && lockReason !== 'inactivity' && (
          <div className="w-full p-3.5 accent-amber border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-3 animate-in fade-in card-shadow">
            <Shield className="text-amber-600 shrink-0 mt-0.5" size={16} />
            <div>
              <p className="font-bold text-amber-800 text-[11px] uppercase tracking-wider">Sécurité d'Accès</p>
              <p className="text-[11px] text-amber-700 mt-0.5 leading-relaxed">{lockReason}</p>
            </div>
          </div>
        )}

        {/* User Profile Selector Badge */}
        <div className="relative w-full">
          <button
            type="button"
            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
            disabled={isBusy}
            className="w-full bg-[#fffaf8] hover:bg-rose-50/70 border border-rose-100 hover:border-rose-200 rounded-[24px] p-4 flex items-center justify-between transition-all cursor-pointer card-shadow group active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl accent-coral border border-rose-200 text-rose-600 flex items-center justify-center font-extrabold text-base shadow-sm shrink-0">
                {getInitials(selectedUser.name)}
              </div>
              <div className="text-left min-w-0">
                <p className="font-display font-bold text-sm sm:text-base text-slate-800 truncate">{selectedUser.name}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold tracking-wide border ${getRoleClasses(selectedUser.role)}`}>
                    {getRoleLabel(selectedUser.role)}
                  </span>
                  {selectedUser.color_group && (
                    <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getColorGroupClasses(selectedUser.color_group)}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${getColorGroupDot(selectedUser.color_group)}`} />
                      Gr. {getColorGroupLabel(selectedUser.color_group)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-slate-400 group-hover:text-rose-500 shrink-0 pl-2">
              <span className="text-[11px] font-semibold hidden sm:inline">Changer</span>
              <ChevronDown size={16} className={`transition-transform duration-200 ${showProfileDropdown ? 'rotate-180' : ''}`} />
            </div>
          </button>

          {/* Profile Dropdown Selection Menu */}
          {showProfileDropdown && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-rose-100 rounded-[24px] p-2 card-shadow-xl z-20 max-h-64 overflow-y-auto divide-y divide-rose-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Sélectionner un profil
              </div>
              {users.map(user => {
                const isCurrent = user.id === selectedUserId;
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => handleSelectUser(user.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isCurrent ? 'bg-teal-50 text-teal-800 font-semibold border border-teal-100' : 'text-slate-600 border border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold shrink-0 ${isCurrent ? 'bg-white border-teal-200 text-teal-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                        {getInitials(user.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-700 truncate">{user.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {user.color_group ? `Groupe ${getColorGroupLabel(user.color_group)}` : getRoleLabel(user.role)}
                        </p>
                      </div>
                    </div>
                    {isCurrent && <Check size={14} className="text-teal-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* PIN Entry Prompt & Dots */}
        <div className="flex flex-col items-center space-y-3.5">
          <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
            <Lock size={15} className="text-rose-400" />
            <span>Code PIN à 4 chiffres</span>
          </div>

          {/* 4 Concealed PIN Dots */}
          <div aria-busy={isVerifying} className={`flex items-center gap-4 my-1 transition-all ${isError ? 'animate-bounce text-rose-500' : ''} ${isVerifying ? 'animate-pulse' : ''}`}>
            {[0, 1, 2, 3].map((index) => {
              const isFilled = pin.length > index;
              return (
                <div
                  key={index}
                  className={`w-5 h-5 rounded-full border-2 transition-all duration-200 flex items-center justify-center ${
                    isSuccess 
                      ? 'border-emerald-500 bg-emerald-500 scale-110 shadow-sm'
                      : isError
                        ? 'border-rose-600 bg-rose-600 scale-110 shadow-sm'
                        : isFilled
                          ? 'border-rose-500 bg-rose-500 scale-110 shadow-sm'
                          : 'border-slate-200 bg-slate-50'
                  }`}
                />
              );
            })}
          </div>

          {/* Error / Status text */}
          <div className="h-5 flex items-center justify-center text-center">
            {isError && (
              <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5 animate-in fade-in">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMessage || 'Code PIN incorrect'}</span>
              </p>
            )}
            {profilesLoading && !isError && (
              <p role="status" className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                <Loader2 size={14} className="animate-spin" />
                <span>Chargement des profils…</span>
              </p>
            )}
            {isVerifying && (
              <p role="status" className="text-xs font-bold text-slate-500 flex items-center gap-1.5 animate-in fade-in">
                <Loader2 size={14} className="animate-spin" />
                <span>Vérification du code PIN…</span>
              </p>
            )}
            {isSuccess && (
              <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 animate-in fade-in">
                <Unlock size={14} />
                <span>Accès autorisé...</span>
              </p>
            )}
          </div>
        </div>

        {/* 0-9 Numeric Keypad */}
        <div className="w-full grid grid-cols-3 gap-3 max-w-[280px]">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleKeyPress(num.toString())}
              disabled={isBusy}
              className="h-14 sm:h-15 rounded-2xl bg-white hover:bg-rose-50 active:bg-rose-100 active:scale-95 border border-slate-200 hover:border-rose-200 font-display text-2xl font-bold text-slate-700 flex items-center justify-center transition-all cursor-pointer card-shadow disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              {num}
            </button>
          ))}

          {/* Clear Button */}
          <button
            type="button"
            onClick={handleClear}
            disabled={isBusy || pin.length === 0}
            className="h-14 sm:h-15 rounded-2xl bg-amber-50 hover:bg-amber-100 active:scale-95 text-xs font-bold text-amber-700 border border-amber-200 flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Effacer
          </button>

          {/* Digit 0 */}
          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            disabled={isBusy}
            className="h-14 sm:h-15 rounded-2xl bg-white hover:bg-rose-50 active:bg-rose-100 active:scale-95 border border-slate-200 hover:border-rose-200 font-display text-2xl font-bold text-slate-700 flex items-center justify-center transition-all cursor-pointer card-shadow disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            0
          </button>

          {/* Backspace Button */}
          <button
            type="button"
            onClick={handleBackspace}
            disabled={isBusy || pin.length === 0}
            aria-label="Effacer le dernier chiffre"
            className="h-14 sm:h-15 rounded-2xl bg-blue-50 hover:bg-blue-100 active:scale-95 text-blue-600 border border-blue-200 flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            <Delete size={20} />
          </button>
        </div>

        {/* Master Developer Mention */}
        <div className="text-center pt-1">
          <p className="text-[11px] leading-relaxed text-slate-400">
            Les accès sont protégés par un code confidentiel à 4 chiffres. Contactez un administrateur si vous avez besoin d’aide.
          </p>
        </div>
      </div>

      {/* Footer Info */}
      <div className="w-full max-w-md text-center py-2 border-t border-rose-100/80 relative z-10">
        <p className="text-[10px] text-slate-400">
          Système protégé contre les accès non autorisés • Ministère des Enfants Astronautes
        </p>
      </div>
    </div>
  );
}
