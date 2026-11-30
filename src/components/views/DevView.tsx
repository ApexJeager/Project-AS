import React, { useEffect, useState } from 'react';
import { useAppContext } from '../../AppContext';
import { AIProvider, getProviderLabel } from '../../services/aiService';
import { getRoleClasses, getColorGroupClasses, getColorGroupDot, getRoleLabel, getColorGroupLabel, getInitials, pluralize } from '../../utils';
import { Role, ColorGroup, User } from '../../types';
import LeaderboardView from './LeaderboardView';
import SupabaseTableManager from '../SupabaseTableManager';
import { api, type AiStatus } from '../../services/api';
import { 
  Shield, 
  Key, 
  KeyRound, 
  Database, 
  RefreshCw,
  UserPlus,
  UsersRound,
  UserRoundCheck,
  Palette,
  CheckCircle2,
  RotateCcw,
  Award,
  Sparkles,
  Bot,
  Eye,
  EyeOff,
  Lock,
  Shuffle,
  AlertTriangle,
  Copy,
  Inbox,
  Trash2,
  Table2
} from 'lucide-react';

export default function DevView() {
  const { 
    currentUser,
    activeTab, 
    setActiveTab,
    users, 
    gradings, 
    children, 
    resetDatabase, 
    addUser,
    deleteUser,
    updateUserPin,
    resetAndRevealPin,
    generateRandomPin,
    aiApiKey,
    setAiApiKey,
    aiProvider,
    setAiProvider,
    setIsAiAssistantOpen,
    lockSession,
    addToast
  } = useAppContext();

  const isDev = currentUser.role === 'Dev';

  // AI API key state in Dev portal
  const [apiKeyInput, setApiKeyInput] = useState(aiApiKey || '');
  const [isSaved, setIsSaved] = useState(false);

  // Add User Form Modal
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<Role>('Pilote');
  const [newGroup, setNewGroup] = useState<ColorGroup>('Red');
  const [newPin, setNewPin] = useState('');

  // PIN Management State
  const [selectedUserForPin, setSelectedUserForPin] = useState<User | null>(null);
  const [editPinInput, setEditPinInput] = useState('');
  const [revealedPins, setRevealedPins] = useState<{ [userId: string]: boolean }>({});
  const [showAllPins, setShowAllPins] = useState(false);
  const [revealingPinUserId, setRevealingPinUserId] = useState<string | null>(null);
  const [revealedPinUserId, setRevealedPinUserId] = useState<string | null>(null);
  const [revealedPin, setRevealedPin] = useState<string | null>(null);

  // User Deletion State
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);

  // Keep the key field in sync with the selected provider (each provider has its own key).
  useEffect(() => {
    setApiKeyInput(aiApiKey || '');
  }, [aiApiKey, aiProvider]);

  // Re-read on every tab change so a failure from a recent chat is reflected.
  useEffect(() => {
    if (!isDev) return;
    api.getAiStatus().then(setAiStatus).catch(() => setAiStatus(null));
  }, [isDev, activeTab]);

  // All hooks are declared above: the role check must come after them (Rules of Hooks).
  if (!isDev) {
    return (
      <div className="mx-auto max-w-lg p-6 py-12 sm:p-10 animate-in fade-in">
        <div className="accent-amber rounded-[2rem] border border-amber-200/80 p-8 text-center card-shadow-lg sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/90 bg-white text-amber-500 card-shadow">
            <Shield size={30} strokeWidth={2.2} />
          </div>
          <span className="mb-3 inline-flex rounded-full border border-amber-200 bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700">
            Espace protégé
          </span>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">Accès réservé au Développeur</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-amber-800">
            Authentifiez-vous avec le compte Développeur et le code PIN maître pour accéder à cette console.
          </p>
          <button
            type="button"
            onClick={() => lockSession(undefined, "Accès réservé au Développeur. Veuillez saisir votre code PIN.")}
            className="mt-7 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white card-shadow transition-all hover:-translate-y-0.5 hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
          >
            <Lock size={16} />
            S'authentifier en tant que Développeur
          </button>
        </div>
      </div>
    );
  }

  const togglePinVisibility = (userId: string) => {
    setRevealedPins(prev => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleOpenPinModal = (user: User) => {
    if (!isDev) {
      addToast('warning', 'Accès Refusé', 'Seul le Développeur a l\'autorisation de modifier les codes PIN.');
      return;
    }
    setSelectedUserForPin(user);
    setEditPinInput(user.pinCode || user.pin || '');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForPin) return;

    if (!isDev) {
      addToast('warning', 'Action Non Autorisée', 'Seul le rôle Développeur peut sauvegarder des modifications de PIN.');
      return;
    }

    if (!/^\d{4}$/.test(editPinInput)) {
      addToast('warning', 'Format Invalide', 'Le code PIN doit comporter exactement 4 chiffres (0-9).');
      return;
    }

    const success = await updateUserPin(selectedUserForPin.id, editPinInput);
    if (success) {
      setSelectedUserForPin(null);
      setEditPinInput('');
    }
  };

  // Generates a new PIN on the server and shows it, so the user is never locked out with an unknown PIN.
  const handleQuickGeneratePin = (userId: string) => {
    void handleRevealPin(userId);
  };

  const handleRevealPin = async (userId: string) => {
    if (!isDev) {
      addToast('warning', 'Accès Refusé', 'Seul le Développeur a l\'autorisation de révéler les codes PIN.');
      return;
    }
    if (revealingPinUserId) return;

    setRevealingPinUserId(userId);
    try {
      const result = await resetAndRevealPin(userId);
      if (result) {
        setRevealedPinUserId(userId);
        setRevealedPin(result.pin);
      }
    } catch {
      addToast('warning', 'Réinitialisation impossible', 'Le nouveau code PIN n\'a pas pu être récupéré. Veuillez réessayer.');
    } finally {
      setRevealingPinUserId(currentId => currentId === userId ? null : currentId);
    }
  };

  const handleCloseRevealedPin = () => {
    setRevealedPin(null);
    setRevealedPinUserId(null);
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setAiApiKey(apiKeyInput);
    setIsSaved(true);
    addToast('success', 'Clé API Sauvegardée', apiKeyInput ? `Clé ${getProviderLabel(aiProvider)} mise à jour avec succès.` : 'Clé réinitialisée (mode local).');
    setTimeout(() => setIsSaved(false), 2500);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const isGlobal = newRole === 'Dev' || newRole === 'Admin';
    const assignedPin = newPin.trim() && /^\d{4}$/.test(newPin) ? newPin.trim() : generateRandomPin();

    addUser({
      name: newName.trim(),
      role: newRole,
      color_group: isGlobal ? null : newGroup,
      pinCode: assignedPin,
      pin: assignedPin,
    });

    setNewName('');
    setNewPin('');
    setIsAddUserOpen(false);
  };

  if (activeTab === 'Leaderboard' || activeTab === 'Ranks' || activeTab === 'Classement' || activeTab === 'Rangs') {
    return <LeaderboardView />;
  }

  // AI status line: personal key, server key, or why the local engine is answering.
  const providerFailure = aiProvider === 'local' ? undefined : aiStatus?.lastFailure?.[aiProvider];
  const envKeyName = aiProvider === 'gemini' ? 'GEMINI_API_KEY' : 'NVIDIA_API_KEY';
  const aiStatusOk = aiProvider !== 'local' && !providerFailure && Boolean(apiKeyInput || aiStatus?.[aiProvider]);
  const aiStatusText = aiProvider === 'local'
    ? 'moteur de règles local actif (100 % autonome)'
    : providerFailure?.reason === 'key_rejected'
      ? `clé ${getProviderLabel(aiProvider)} refusée (révoquée ou invalide) : remplacez ${envKeyName} sur le serveur. Repli sur le moteur local.`
      : providerFailure
        ? `${getProviderLabel(aiProvider)} indisponible lors du dernier appel : repli sur le moteur local.`
        : apiKeyInput
          ? `clé personnelle active (${getProviderLabel(aiProvider)})`
          : aiStatus?.[aiProvider]
            ? `clé serveur configurée (${getProviderLabel(aiProvider)})`
            : `aucune clé serveur (${envKeyName}) : repli sur le moteur de règles local`;

  const globalUserCount = users.filter(user => user.role === 'Dev' || user.role === 'Admin').length;
  const assignedGroupCount = new Set(users.map(user => user.color_group).filter(Boolean)).size;

  // Sub-tabs navigation bar for Dev portal (horizontally scrollable on mobile)
  const renderDevSubTabs = () => {
    const tabs = [
      { id: 'Users', label: 'Utilisateurs & RBAC', icon: UsersRound, active: activeTab === 'Users' || activeTab === 'Utilisateurs' },
      { id: 'PINs', label: 'Gestion des PINs', icon: KeyRound, active: activeTab === 'PINs' || activeTab === 'Gestion des PINs' },
      { id: 'Tables', label: 'Tables Supabase', icon: Table2, active: activeTab === 'Tables' },
      { id: 'Logs', label: 'BD & Logs', icon: Database, active: activeTab === 'Logs' || activeTab === 'Journaux' || activeTab === 'Journaux & Télémétrie' },
    ];

    return (
      <nav aria-label="Navigation du portail développeur" className="mb-2 max-w-full overflow-x-auto rounded-2xl border border-rose-100/80 bg-rose-50/70 p-1.5 card-shadow scrollbar-none">
        <div className="flex min-w-max items-center gap-1.5">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={tab.active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 ${
                  tab.active
                    ? 'bg-white text-rose-600 card-shadow-lg'
                    : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'
                }`}
              >
                <Icon size={16} strokeWidth={tab.active ? 2.4 : 2} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  };

  // Edit PIN Modal component used across views
  const renderEditPinModal = () => {
    if (!selectedUserForPin || !isDev) return null;

    const isTargetDev = selectedUserForPin.role === 'Dev';
    const isValidPin = /^\d{4}$/.test(editPinInput);

    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="edit-pin-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-orange-100 bg-white p-6 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-8">
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

          <div className="flex items-center gap-4 border-b border-orange-100 pb-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-orange-200 bg-orange-50 text-orange-600">
              <KeyRound size={22} />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-orange-500">Sécurité du compte</span>
              <h3 id="edit-pin-title" className="font-display text-xl font-bold tracking-tight text-slate-900">
                {isTargetDev ? 'Éditer le code PIN maître' : 'Éditer le code PIN'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                <strong className="text-slate-700">{selectedUserForPin.name}</strong> · {getRoleLabel(selectedUserForPin.role)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePin} className="space-y-5 pt-6">
            <div>
              <label htmlFor="edit-pin-input" className="mb-2 block text-sm font-semibold text-slate-700">
                Nouveau code PIN <span className="font-normal text-slate-400">(4 chiffres)</span>
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="edit-pin-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  required
                  value={editPinInput}
                  onChange={e => setEditPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="0000"
                  autoFocus
                  className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.35em] text-slate-800 outline-none transition-all placeholder:text-slate-300 focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-100"
                />
                <button
                  type="button"
                  onClick={() => setEditPinInput(generateRandomPin())}
                  className="flex min-h-[52px] shrink-0 items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-semibold text-orange-700 transition-colors hover:bg-orange-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                >
                  <Shuffle size={16} />
                  <span className="hidden sm:inline">Générer</span>
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-400">
                <span>Quatre chiffres numériques uniquement.</span>
                <span className={`shrink-0 font-mono font-semibold ${isValidPin ? 'text-emerald-600' : 'text-orange-600'}`}>
                  {editPinInput.length}/4
                </span>
              </div>
            </div>


            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => {
                  setSelectedUserForPin(null);
                  setEditPinInput('');
                }}
                className="min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!isValidPin}
                className="min-h-[44px] rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white card-shadow transition-all hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sauvegarder le PIN
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  // PIN Reveal Dialog — shows the newly reset plaintext PIN to the Dev
  const renderRevealPinDialog = () => {
    if (!revealedPin || !revealedPinUserId) return null;
    const user = users.find(u => u.id === revealedPinUserId);
    if (!user) return null;

    const handleCopyPin = async () => {
      try {
        await navigator.clipboard.writeText(revealedPin);
        addToast('success', 'PIN copié', 'Le nouveau code PIN est prêt à être communiqué.');
      } catch {
        addToast('warning', 'Copie impossible', 'Sélectionnez le code PIN et copiez-le manuellement.');
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="reveal-pin-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-teal-100 bg-white p-6 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-8">
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

          <div className="flex items-center gap-4 border-b border-teal-100 pb-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-teal-600">
              <KeyRound size={22} />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-600">Nouveau code généré</span>
              <h3 id="reveal-pin-title" className="font-display text-xl font-bold tracking-tight text-slate-900">Code PIN révélé</h3>
              <p className="mt-1 text-xs text-slate-500">
                <strong className="text-slate-700">{user.name}</strong> · {getRoleLabel(user.role)}
              </p>
            </div>
          </div>

          <div className="space-y-5 py-6">
            <div className="accent-teal rounded-2xl border border-teal-200/70 p-4 text-sm leading-6 text-teal-900">
              <p className="font-bold">Le nouveau code PIN a été généré et enregistré.</p>
              <p className="mt-1 text-teal-700">Communiquez-le à l'utilisateur pour sa prochaine connexion.</p>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 to-emerald-50 p-5 text-center">
              <span className="block text-xs font-bold uppercase tracking-[0.18em] text-teal-600">Nouveau PIN</span>
              <span aria-live="polite" className="my-3 block select-all font-mono text-4xl font-bold tracking-[0.35em] text-teal-700">{revealedPin}</span>
              <button
                type="button"
                onClick={handleCopyPin}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2 text-sm font-bold text-teal-700 card-shadow transition-colors hover:bg-teal-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-100"
              >
                <Copy size={15} />
                Copier le code
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleCloseRevealedPin}
              className="min-h-[44px] rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Delete User Confirmation Modal
  const renderDeleteUserModal = () => {
    if (!userToDelete || !isDev) return null;

    const isCurrentActiveUser = userToDelete.id === currentUser.id;

    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
        <div role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-rose-100 bg-white p-6 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-8">
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

          <div className="flex items-center gap-4 border-b border-rose-100 pb-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
              <Trash2 size={22} />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-500">Action définitive</span>
              <h3 id="delete-user-title" className="font-display text-xl font-bold tracking-tight text-slate-900">Supprimer l'utilisateur</h3>
              <p className="mt-1 text-xs text-slate-500">Ce compte sera retiré définitivement de la base.</p>
            </div>
          </div>

          <div className="space-y-4 py-6">
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Nom</span>
                <strong className="text-right text-slate-800">{userToDelete.name}</strong>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Rôle RBAC</span>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${getRoleClasses(userToDelete.role)}`}>
                  {getRoleLabel(userToDelete.role)}
                </span>
              </div>
              {userToDelete.color_group && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-500">Groupe</span>
                  <span className="font-semibold text-slate-700">Groupe {getColorGroupLabel(userToDelete.color_group)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 border-t border-slate-200/70 pt-3">
                <span className="text-slate-500">Identifiant</span>
                <span className="break-all text-right font-mono text-xs text-slate-400">{userToDelete.id}</span>
              </div>
            </div>

            {isCurrentActiveUser ? (
              <div className="accent-amber flex items-start gap-3 rounded-2xl border border-amber-200 p-4 text-sm leading-6 text-amber-900">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
                <span>Vous êtes connecté avec ce compte. Basculez d'abord sur un autre compte Développeur pour le supprimer.</span>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-700">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-500" />
                <p>Cet utilisateur ne pourra plus accéder à l'application ni s'authentifier par code PIN.</p>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => setUserToDelete(null)}
              className="min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={isCurrentActiveUser}
              onClick={async () => {
                const id = userToDelete.id;
                setUserToDelete(null);
                await deleteUser(id);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={16} />
              Confirmer la suppression
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (activeTab === 'Tables') {
    return (
      <div className="mx-auto max-w-[100rem] space-y-6 p-4 pb-24 animate-in fade-in duration-200 sm:space-y-8 sm:p-7 md:pb-8 lg:p-9">
        {renderDevSubTabs()}
        <SupabaseTableManager />
      </div>
    );
  }

  // 1. PIN Management Panel (Dedicated Dev Security View)
  if (activeTab === 'PINs' || activeTab === 'Gestion des PINs' || activeTab === 'Sécurité') {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 animate-in fade-in duration-200 sm:space-y-8 sm:p-7 md:pb-8 lg:p-9">
        {renderDevSubTabs()}

        {/* Non-Dev Warning Guard */}
        {!isDev && (
          <div className="accent-amber flex items-start gap-3 rounded-2xl border border-amber-200 p-5 text-amber-900 card-shadow">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-600" size={20} />
            <div>
              <h4 className="text-sm font-bold text-amber-800">Mode lecture seule · Contrôle réservé au Développeur</h4>
              <p className="mt-1 text-sm leading-6 text-amber-700">
                Vous êtes connecté en tant que <strong>{currentUser.name}</strong> ({getRoleLabel(currentUser.role)}). Seul le profil Développeur peut attribuer, régénérer ou réinitialiser les codes PIN.
              </p>
            </div>
          </div>
        )}

        {/* Header Ribbon */}
        <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[1.75rem] border border-orange-100 bg-gradient-to-br from-white via-white to-orange-50/80 p-6 card-shadow-lg sm:p-8 lg:flex-row lg:items-center">
          <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-orange-100/50 blur-2xl" />
          <div className="relative max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-200/80 bg-orange-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-orange-700">
              <KeyRound size={14} />
              <span>Sécurité & accès</span>
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Gestion des codes PIN
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Générez, attribuez et réinitialisez les accès des comptes depuis un espace simple et sécurisé.
            </p>
          </div>

          <div className="relative flex flex-wrap items-center gap-2.5 lg:max-w-[340px] lg:justify-end">
            {users.some(user => user.pinCode || user.pin) && (
            <button
              type="button"
              aria-pressed={showAllPins}
              onClick={() => setShowAllPins(!showAllPins)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-orange-200 bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-600 card-shadow transition-all hover:border-orange-300 hover:text-orange-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
            >
              {showAllPins ? <EyeOff size={16} /> : <Eye size={16} />}
              <span>{showAllPins ? 'Masquer les PINs révélés' : 'Afficher les PINs révélés'}</span>
            </button>
            )}

            <button
              type="button"
              onClick={() => lockSession()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white card-shadow transition-all hover:-translate-y-0.5 hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
            >
              <Lock size={16} />
              <span>Tester le verrouillage</span>
            </button>
          </div>
        </div>

        {/* Master PIN Highlight Banner */}
        <div className="accent-amber flex flex-col justify-between gap-5 rounded-[1.75rem] border border-amber-200/70 p-5 card-shadow sm:p-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/90 text-amber-500 card-shadow">
              <KeyRound size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-bold text-slate-800">Code PIN maître Développeur</span>
                <span className="rounded-full border border-amber-200 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Master Key
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-6 text-amber-800">
                Changez le PIN initial du compte Développeur dès la première connexion et ne le partagez jamais.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-white bg-white/85 px-4 py-3 card-shadow sm:self-auto">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-100" />
            <span className="text-sm text-slate-500">Comptes sécurisés :</span>
            <span className="font-mono font-bold text-emerald-600">{pluralize(users.length, 'actif')}</span>
          </div>
        </div>

        {/* Users PIN Management: Desktop Table / Mobile Cards */}
        <div className="md:overflow-hidden md:rounded-[1.75rem] md:border md:border-orange-100/80 md:bg-white md:card-shadow-lg">
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-orange-100 bg-gradient-to-r from-orange-50/80 to-rose-50/60 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-4">Utilisateur</th>
                  <th scope="col" className="px-5 py-4">Rôle RBAC</th>
                  <th scope="col" className="px-5 py-4">Périmètre / Groupe</th>
                  <th scope="col" className="px-5 py-4 text-center">Code PIN</th>
                  <th scope="col" className="px-5 py-4 text-right">Actions Développeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center">
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-400">
                        <Inbox size={26} />
                      </div>
                      <p className="font-display text-lg font-bold text-slate-700">Aucun compte à sécuriser</p>
                      <p className="mt-1 text-sm text-slate-400">Les utilisateurs ajoutés apparaîtront ici.</p>
                    </td>
                  </tr>
                )}
                {users.map(user => {
                  const isDevMaster = user.role === 'Dev';
                  const isVisible = showAllPins || revealedPins[user.id];
                  // PINs are stored hashed; a PIN is only known here right after a reset & reveal.
                  const displayPin = user.pinCode || user.pin || '';

                  return (
                    <tr key={user.id} className="transition-colors hover:bg-orange-50/30">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-gradient-to-br from-rose-100 to-orange-100 text-xs font-bold text-rose-600">
                            {getInitials(user.name)}
                          </div>
                          <div className="min-w-0">
                            <span className="block truncate font-semibold text-slate-800">{user.name}</span>
                            <span className="block max-w-[150px] truncate font-mono text-[11px] text-slate-400">{user.id}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getRoleClasses(user.role)}`}>
                          {getRoleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {user.color_group ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${getColorGroupClasses(user.color_group)}`}>
                            <span className={`h-2 w-2 rounded-full ${getColorGroupDot(user.color_group)}`} />
                            Groupe {getColorGroupLabel(user.color_group)}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">Accès global</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="inline-flex items-center gap-2 rounded-xl border border-orange-100 bg-orange-50/50 px-3 py-1.5">
                          <span className="min-w-[52px] text-center font-mono text-sm font-bold tracking-[0.18em] text-slate-700">
                            {isVisible && displayPin ? displayPin : '••••'}
                          </span>
                          {displayPin && (
                          <button
                            type="button"
                            onClick={() => togglePinVisibility(user.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            title={isVisible ? 'Masquer le PIN' : 'Afficher le PIN'}
                            aria-label={isVisible ? `Masquer le PIN de ${user.name}` : `Afficher le PIN de ${user.name}`}
                          >
                            {isVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                          )}
                          {isDevMaster && (
                            <span className="rounded-full bg-amber-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-amber-700">
                              Master
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isDev ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPinModal(user)}
                              className="min-h-[40px] rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-bold text-white card-shadow transition-colors hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                            >
                              Éditer le PIN
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevealPin(user.id)}
                              disabled={revealingPinUserId !== null}
                              title="Réinitialiser et révéler le code PIN"
                              aria-label={`Réinitialiser et révéler le PIN de ${user.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600 transition-colors hover:bg-orange-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {revealingPinUserId === user.id ? <RefreshCw size={16} className="animate-spin" /> : <KeyRound size={16} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickGeneratePin(user.id)}
                              title="Générer un nouveau PIN aléatoire"
                              aria-label={`Générer un nouveau PIN pour ${user.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
                            >
                              <Shuffle size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserToDelete(user)}
                              disabled={user.id === currentUser.id}
                              title={user.id === currentUser.id ? "Impossible de supprimer votre propre compte actif" : "Supprimer cet utilisateur"}
                              aria-label={`Supprimer ${user.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-500 transition-colors hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Verrouillé (Dev uniquement)</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Card View */}
          <div className="space-y-4 md:hidden">
            {users.length === 0 && (
              <div className="rounded-3xl border border-orange-100 bg-white px-6 py-12 text-center card-shadow-lg">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-400">
                  <Inbox size={26} />
                </div>
                <p className="font-display text-lg font-bold text-slate-700">Aucun compte à sécuriser</p>
                <p className="mt-1 text-sm text-slate-400">Les utilisateurs ajoutés apparaîtront ici.</p>
              </div>
            )}
            {users.map(user => {
              const isDevMaster = user.role === 'Dev';
              const isVisible = showAllPins || revealedPins[user.id];
              // PINs are stored hashed; a PIN is only known here right after a reset & reveal.
                  const displayPin = user.pinCode || user.pin || '';

              return (
                <article key={user.id} className="space-y-4 rounded-3xl border border-orange-100/80 bg-white p-5 card-shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-100 to-orange-100 text-sm font-bold text-rose-600">
                        {getInitials(user.name)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="truncate font-display text-base font-bold text-slate-800">{user.name}</h4>
                        <span className="block truncate font-mono text-[11px] text-slate-400">{user.id}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getRoleClasses(user.role)}`}>
                        {getRoleLabel(user.role)}
                      </span>
                      {user.color_group ? (
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getColorGroupClasses(user.color_group)}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${getColorGroupDot(user.color_group)}`} />
                          {getColorGroupLabel(user.color_group)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Global</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-orange-100/70 bg-orange-50/40 p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">Périmètre d'accès</span>
                      <span className="text-right text-xs font-semibold text-slate-700">
                        {user.role === 'Dev' ? 'Système & BDD' :
                         user.role === 'Admin' ? 'Accès global (4 groupes)' :
                         `Groupe ${getColorGroupLabel(user.color_group)}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-orange-100/80 pt-3">
                      <span className="text-xs text-slate-500">Code PIN</span>
                      <div className="inline-flex items-center gap-2 rounded-xl border border-orange-100 bg-white px-3 py-1.5 card-shadow">
                        <span className="min-w-[44px] text-center font-mono text-sm font-bold tracking-[0.18em] text-slate-700">
                          {isVisible && displayPin ? displayPin : '••••'}
                        </span>
                        {displayPin && (
                        <button
                          type="button"
                          onClick={() => togglePinVisibility(user.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-orange-50 hover:text-orange-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
                          aria-label={isVisible ? `Masquer le PIN de ${user.name}` : `Afficher le PIN de ${user.name}`}
                        >
                          {isVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        )}
                        {isDevMaster && (
                          <span className="rounded-full bg-amber-100 px-2 py-1 text-[9px] font-bold uppercase text-amber-700">
                            Master
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isDev && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenPinModal(user)}
                        className="flex min-h-[44px] min-w-[145px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                      >
                        <KeyRound size={16} />
                        <span>Éditer le PIN</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevealPin(user.id)}
                        disabled={revealingPinUserId !== null}
                        title="Réinitialiser et révéler le code PIN"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600 transition-colors hover:bg-orange-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={`Réinitialiser et révéler le PIN de ${user.name}`}
                      >
                        {revealingPinUserId === user.id ? <RefreshCw size={17} className="animate-spin" /> : <KeyRound size={17} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickGeneratePin(user.id)}
                        title="Générer un nouveau PIN aléatoire"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 transition-colors hover:bg-blue-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
                        aria-label={`Générer un nouveau PIN pour ${user.name}`}
                      >
                        <Shuffle size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserToDelete(user)}
                        disabled={user.id === currentUser.id}
                        title={user.id === currentUser.id ? "Impossible de supprimer votre propre compte actif" : "Supprimer cet utilisateur"}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-500 transition-colors hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Supprimer ${user.name}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {renderEditPinModal()}
        {renderRevealPinDialog()}
        {renderDeleteUserModal()}
      </div>
    );
  }

  // 2. Users & RBAC View
  if (activeTab === 'Users' || activeTab === 'Utilisateurs') {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 animate-in fade-in duration-200 sm:space-y-8 sm:p-7 md:pb-8 lg:p-9">
        {renderDevSubTabs()}

        <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[1.75rem] border border-rose-100 bg-gradient-to-br from-white via-white to-rose-50/80 p-6 card-shadow-lg sm:p-8 lg:flex-row lg:items-center">
          <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-rose-100/60 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-200/70 bg-purple-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-purple-700">
              <Shield size={14} />
              <span>Console Développeur</span>
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Utilisateurs & permissions</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">Gérez les rôles, les groupes de couleur et les accès de toute votre équipe en un coup d'œil.</p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddUserOpen(true)}
            className="relative inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 self-start rounded-2xl bg-rose-500 px-5 py-3 text-sm font-bold text-white card-shadow-lg transition-all hover:-translate-y-0.5 hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 lg:self-auto"
          >
            <UserPlus size={18} />
            <span>Ajouter un utilisateur</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="accent-coral flex items-center gap-4 rounded-3xl border border-rose-100/80 p-5 card-shadow">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/90 text-rose-500 card-shadow">
              <UsersRound size={22} />
            </div>
            <div>
              <p className="font-display text-3xl font-bold tracking-tight text-slate-800">{users.length}</p>
              <p className="text-sm font-semibold text-rose-700">Comptes actifs</p>
            </div>
          </div>
          <div className="accent-purple flex items-center gap-4 rounded-3xl border border-purple-100/80 p-5 card-shadow">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/90 text-purple-500 card-shadow">
              <UserRoundCheck size={22} />
            </div>
            <div>
              <p className="font-display text-3xl font-bold tracking-tight text-slate-800">{globalUserCount}</p>
              <p className="text-sm font-semibold text-purple-700">Accès globaux</p>
            </div>
          </div>
          <div className="accent-teal flex items-center gap-4 rounded-3xl border border-teal-100/80 p-5 card-shadow">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/90 text-teal-500 card-shadow">
              <Palette size={22} />
            </div>
            <div>
              <p className="font-display text-3xl font-bold tracking-tight text-slate-800">{assignedGroupCount}<span className="ml-1 text-lg text-slate-400">/ 4</span></p>
              <p className="text-sm font-semibold text-teal-700">Groupes représentés</p>
            </div>
          </div>
        </div>

        <div className="md:overflow-hidden md:rounded-[1.75rem] md:border md:border-rose-100/80 md:bg-white md:card-shadow-lg">
          <div className="hidden items-center justify-between border-b border-rose-100/80 px-6 py-5 md:flex">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-800">Annuaire des comptes</h3>
              <p className="mt-0.5 text-xs text-slate-400">Rôles, groupes et périmètres d'accès</p>
            </div>
            <span className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600">{users.length} {users.length > 1 ? 'comptes' : 'compte'}</span>
          </div>
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-rose-100 bg-gradient-to-r from-rose-50/70 to-purple-50/50 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-4">Utilisateur</th>
                  <th scope="col" className="px-5 py-4">Rôle</th>
                  <th scope="col" className="px-5 py-4">Groupe de couleur</th>
                  <th scope="col" className="px-5 py-4 text-center">Code PIN</th>
                  <th scope="col" className="px-5 py-4">Périmètre d'accès</th>
                  <th scope="col" className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-400">
                        <UsersRound size={26} />
                      </div>
                      <p className="font-display text-lg font-bold text-slate-700">Votre équipe commence ici</p>
                      <p className="mt-1 text-sm text-slate-400">Ajoutez un premier utilisateur pour configurer ses accès.</p>
                      <button type="button" onClick={() => setIsAddUserOpen(true)} className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100">
                        <UserPlus size={16} /> Ajouter un utilisateur
                      </button>
                    </td>
                  </tr>
                )}
                {users.map(user => {
                  const isVisible = showAllPins || revealedPins[user.id];
                  // PINs are stored hashed; a PIN is only known here right after a reset & reveal.
                  const displayPin = user.pinCode || user.pin || '';

                  return (
                    <tr key={user.id} className="transition-colors hover:bg-rose-50/30">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-100 bg-gradient-to-br from-purple-100 to-rose-100 text-xs font-bold text-purple-600">
                            {getInitials(user.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">{user.name}</p>
                            <p className="max-w-[140px] truncate font-mono text-[11px] text-slate-400">{user.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getRoleClasses(user.role)}`}>
                          {getRoleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {user.color_group ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${getColorGroupClasses(user.color_group)}`}>
                            <span className={`h-2 w-2 rounded-full ${getColorGroupDot(user.color_group)}`} />
                            {getColorGroupLabel(user.color_group)}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">Global</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 px-2 py-1">
                          <span className="min-w-[48px] text-center font-mono text-sm font-bold tracking-[0.16em] text-slate-700">{isVisible && displayPin ? displayPin : '••••'}</span>
                          {displayPin && (
                          <button
                            type="button"
                            onClick={() => togglePinVisibility(user.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            aria-label={isVisible ? `Masquer le PIN de ${user.name}` : `Afficher le PIN de ${user.name}`}
                          >
                            {isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          )}
                        </div>
                      </td>
                      <td className="max-w-[220px] px-5 py-4 text-xs font-medium leading-5 text-slate-500">
                        {user.role === 'Dev' ? 'Système complet & maintenance BDD' :
                         user.role === 'Admin' ? 'Accès global aux 4 groupes' :
                         `Assigné au groupe ${getColorGroupLabel(user.color_group)}`}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isDev ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPinModal(user)}
                              className="min-h-[40px] rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                            >
                              Éditer le PIN
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserToDelete(user)}
                              disabled={user.id === currentUser.id}
                              title={user.id === currentUser.id ? "Impossible de supprimer votre propre compte actif" : "Supprimer cet utilisateur"}
                              aria-label={`Supprimer ${user.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards View */}
          <div className="space-y-4 md:hidden">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-lg font-bold text-slate-800">Annuaire des comptes</h3>
              <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-600">{users.length}</span>
            </div>
            {users.length === 0 && (
              <div className="rounded-3xl border border-rose-100 bg-white px-6 py-12 text-center card-shadow-lg">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-400">
                  <UsersRound size={26} />
                </div>
                <p className="font-display text-lg font-bold text-slate-700">Votre équipe commence ici</p>
                <p className="mt-1 text-sm leading-6 text-slate-400">Ajoutez un premier utilisateur pour configurer ses accès.</p>
                <button type="button" onClick={() => setIsAddUserOpen(true)} className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100">
                  <UserPlus size={16} /> Ajouter un utilisateur
                </button>
              </div>
            )}
            {users.map(user => {
              const isVisible = showAllPins || revealedPins[user.id];
              // PINs are stored hashed; a PIN is only known here right after a reset & reveal.
                  const displayPin = user.pinCode || user.pin || '';

              return (
                <article key={user.id} className="space-y-4 rounded-3xl border border-rose-100/80 bg-white p-5 card-shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-100 to-rose-100 text-sm font-bold text-purple-600">
                        {getInitials(user.name)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="truncate font-display text-base font-bold text-slate-800">{user.name}</h4>
                        <span className="block truncate font-mono text-[11px] text-slate-400">{user.id}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getRoleClasses(user.role)}`}>
                        {getRoleLabel(user.role)}
                      </span>
                      {user.color_group ? (
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getColorGroupClasses(user.color_group)}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${getColorGroupDot(user.color_group)}`} />
                          {getColorGroupLabel(user.color_group)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Global</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-rose-100/70 bg-rose-50/35 p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">Périmètre</span>
                      <span className="text-right text-xs font-semibold text-slate-700">
                        {user.role === 'Dev' ? 'Système complet & maintenance' :
                         user.role === 'Admin' ? 'Accès global (4 groupes)' :
                         `Groupe ${getColorGroupLabel(user.color_group)}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-rose-100/80 pt-3">
                      <span className="text-xs text-slate-500">Code PIN</span>
                      <div className="inline-flex items-center gap-2 rounded-xl border border-rose-100 bg-white px-3 py-1.5 card-shadow">
                        <span className="min-w-[44px] text-center font-mono text-sm font-bold tracking-[0.18em] text-slate-700">
                          {isVisible && displayPin ? displayPin : '••••'}
                        </span>
                        {displayPin && (
                        <button
                          type="button"
                          onClick={() => togglePinVisibility(user.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                          aria-label={isVisible ? `Masquer le PIN de ${user.name}` : `Afficher le PIN de ${user.name}`}
                        >
                          {isVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {isDev && (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenPinModal(user)}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                      >
                        <KeyRound size={16} />
                        <span>Éditer le PIN</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserToDelete(user)}
                        disabled={user.id === currentUser.id}
                        title={user.id === currentUser.id ? "Impossible de supprimer votre propre compte actif" : "Supprimer cet utilisateur"}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-500 transition-colors hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Supprimer ${user.name}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {renderEditPinModal()}
        {renderRevealPinDialog()}
        {renderDeleteUserModal()}

        {/* Add User Modal */}
        {isAddUserOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="add-user-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] border border-rose-100 bg-white p-6 card-shadow-xl animate-in slide-in-from-bottom duration-200 sm:rounded-[2rem] sm:p-8">
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

              <div className="mb-6 flex items-center gap-4 border-b border-rose-100 pb-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-500">
                  <UserPlus size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-500">Nouveau membre</span>
                  <h3 id="add-user-title" className="font-display text-xl font-bold tracking-tight text-slate-900">Créer un utilisateur</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Définissez son identité, son rôle et son accès sécurisé.</p>
                </div>
              </div>

              <form onSubmit={handleCreateUser} className="space-y-5">
                <div>
                  <label htmlFor="new-user-name" className="mb-2 block text-sm font-semibold text-slate-700">Nom complet</label>
                  <input
                    id="new-user-name"
                    type="text"
                    autoComplete="off"
                    required
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    placeholder="Ex. Marc Tremblay"
                    autoFocus
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-100"
                  />
                </div>

                <div className={`grid gap-5 ${newRole !== 'Dev' && newRole !== 'Admin' ? 'sm:grid-cols-2' : ''}`}>
                  <div>
                    <label htmlFor="new-user-role" className="mb-2 block text-sm font-semibold text-slate-700">Rôle</label>
                    <select
                      id="new-user-role"
                      value={newRole}
                      onChange={e => setNewRole(e.target.value as Role)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700 outline-none transition-all focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-100"
                    >
                      <option value="Dev">Développeur (Maintenance & Journaux)</option>
                      <option value="Admin">Admin / Grand Leader (Supervision globale)</option>
                      <option value="Pilote">Pilote (Chef de Groupe)</option>
                      <option value="Co-Pilote">Co-Pilote (Adjoint de Groupe)</option>
                      <option value="Helper">Assistant (Soutien de Groupe)</option>
                    </select>
                  </div>

                  {newRole !== 'Dev' && newRole !== 'Admin' && (
                    <div>
                      <label htmlFor="new-user-group" className="mb-2 block text-sm font-semibold text-slate-700">Groupe de couleur</label>
                      <select
                        id="new-user-group"
                        value={newGroup}
                        onChange={e => setNewGroup(e.target.value as ColorGroup)}
                        className={`w-full rounded-2xl border px-4 py-3 text-sm font-semibold outline-none transition-all focus:bg-white focus:ring-4 focus:ring-rose-100 ${getColorGroupClasses(newGroup)}`}
                      >
                        <option value="Red">Rouge</option>
                        <option value="Green">Vert</option>
                        <option value="Yellow">Jaune</option>
                        <option value="Blue">Bleu</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-orange-100 bg-orange-50/40 p-4">
                  <label htmlFor="new-user-pin" className="mb-2 block text-sm font-semibold text-slate-700">
                    Code PIN de connexion <span className="font-normal text-slate-400">(4 chiffres)</span>
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="new-user-pin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      pattern="[0-9]{4}"
                      value={newPin}
                      onChange={e => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Automatique"
                      className="min-w-0 flex-1 rounded-2xl border border-orange-200 bg-white px-4 py-3 font-mono text-sm font-bold tracking-[0.18em] text-slate-700 outline-none transition-all placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-100"
                    />
                    <button
                      type="button"
                      onClick={() => setNewPin(generateRandomPin())}
                      className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl border border-orange-200 bg-white px-4 py-3 text-sm font-bold text-orange-600 transition-colors hover:bg-orange-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    >
                      <Shuffle size={16} />
                      Générer
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">Laissez vide pour créer automatiquement un code sécurisé.</p>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setIsAddUserOpen(false)}
                    className="min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white card-shadow transition-colors hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
                  >
                    <UserPlus size={16} />
                    Créer le compte
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. Logs & Telemetry View
  if (activeTab === 'Logs' || activeTab === 'Journaux & Télémétrie' || activeTab === 'Journaux') {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 animate-in fade-in duration-300 sm:p-6 sm:space-y-8 lg:p-8 md:pb-10">
        {renderDevSubTabs()}

        <section className="relative overflow-hidden rounded-[28px] border border-blue-100 bg-white p-6 card-shadow sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-blue-100/70 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-purple-100/60 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-3xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                <Database size={14} />
                Opérations & télémétrie
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Les coulisses de votre mission
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Suivez les évaluations quotidiennes, les événements système et la santé de la base de données depuis un espace clair et centralisé.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl border border-emerald-100 bg-emerald-50/80 px-4 py-3 sm:self-center">
              <span className="relative flex h-3 w-3" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
              </span>
              <div>
                <p className="text-xs font-bold text-emerald-800">Système synchronisé</p>
                <p className="mt-0.5 text-[11px] text-emerald-700">Données prêtes à consulter</p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="group rounded-[24px] border border-purple-100 bg-white p-5 card-shadow transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl accent-purple text-purple-600">
                <Shield size={23} />
              </div>
              <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-600">Sécurité</span>
            </div>
            <p className="mt-5 font-display text-3xl font-bold text-slate-900">{users.length}</p>
            <h3 className="mt-1 text-sm font-bold text-slate-800">Comptes protégés par PIN</h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">Moteur RBAC actif avec codes personnels à 4 chiffres.</p>
          </div>

          <div className="group rounded-[24px] border border-emerald-100 bg-white p-5 card-shadow transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl accent-emerald text-emerald-600">
                <Award size={23} />
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600">Progression</span>
            </div>
            <p className="mt-5 font-display text-3xl font-bold text-slate-900">{gradings.length}</p>
            <h3 className="mt-1 text-sm font-bold text-slate-800">Feuilles d'évaluation</h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">Soumissions de notation enregistrées dans la base.</p>
          </div>

          <div className="group rounded-[24px] border border-blue-100 bg-white p-5 card-shadow transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl accent-blue text-blue-600">
                <Database size={23} />
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">Structure</span>
            </div>
            <p className="mt-5 font-display text-3xl font-bold text-slate-900">18 <span className="text-lg text-slate-400">rangs</span></p>
            <h3 className="mt-1 text-sm font-bold text-slate-800">Schéma de données</h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">8 critères et 4 groupes de couleur synchronisés.</p>
          </div>
        </div>

        {/* AI Assistant Settings */}
        <section className="overflow-hidden rounded-[28px] border border-purple-100 bg-white card-shadow" aria-labelledby="ai-settings-title">
          <div className="accent-purple border-b border-purple-100 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-white text-purple-500 card-shadow">
                  <Sparkles size={23} />
                </div>
                <div>
                  <h3 id="ai-settings-title" className="font-display text-lg font-bold text-slate-900">Assistant IA</h3>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-purple-800/80 sm:text-sm">
                    Un copilote pour expliquer les règles, éclairer les versets et vous aider à rédiger vos rapports. Choisissez le fournisseur IA et sa clé API.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAiAssistantOpen(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-purple-500 px-4 py-2.5 text-sm font-bold text-white card-shadow transition-all hover:-translate-y-0.5 hover:bg-purple-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-200 lg:self-auto"
              >
                <Bot size={17} />
                Ouvrir le chatbot
              </button>
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
              <div className="flex-1 lg:w-[220px]">
                <label htmlFor="ai-provider-select" className="mb-2 block text-xs font-bold text-slate-700">Fournisseur IA</label>
                <select
                  id="ai-provider-select"
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value as AIProvider)}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-4 pr-4 text-sm text-slate-900 outline-none transition-all focus:border-purple-400 focus:bg-white focus:ring-4 focus:ring-purple-100"
                >
                  <option value="nemotron">NVIDIA Nemotron</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="local">Moteur de règles local</option>
                </select>
              </div>
              <form onSubmit={handleSaveApiKey} className="flex-1 lg:w-auto flex flex-col gap-3 lg:flex-row lg:items-end">
                <div className="flex-1">
                  <label htmlFor="ai-api-key" className="mb-2 block text-xs font-bold text-slate-700">Clé API {getProviderLabel(aiProvider)}</label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                      <Key size={17} />
                    </div>
                    <input
                      id="ai-api-key"
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={aiProvider === 'local' ? 'non requis (mode local)' : 'facultatif — clé serveur utilisée par défaut'}
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-purple-400 focus:bg-white focus:ring-4 focus:ring-purple-100"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-rose-500 px-5 py-3 text-sm font-bold text-white card-shadow transition-all hover:-translate-y-0.5 hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
                >
                  {isSaved ? <CheckCircle2 size={17} /> : <Shield size={17} />}
                  <span aria-live="polite">{isSaved ? 'Clé enregistrée !' : 'Mettre à jour la clé'}</span>
                </button>
              </form>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center">
              <span className="flex items-start gap-2.5 leading-5">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${aiStatusOk ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden="true" />
                <span><strong className="font-bold text-slate-700">Statut :</strong> {aiStatusText}</span>
              </span>
              <span className="shrink-0 pl-5 text-[11px] text-slate-500 sm:pl-0">
                {aiProvider === 'nemotron' && 'Modèle : nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'}
                {aiProvider === 'gemini' && 'Modèle : gemini-2.5-flash'}
              </span>
            </div>
          </div>
        </section>

        {/* Real-time event log */}
        <section className="overflow-hidden rounded-[28px] border border-blue-100 bg-white card-shadow" aria-labelledby="event-log-title">
          <div className="flex flex-col justify-between gap-3 border-b border-blue-50 bg-blue-50/50 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl accent-blue text-blue-600">
                <Database size={19} />
              </div>
              <div>
                <h3 id="event-log-title" className="font-display text-lg font-bold text-slate-900">Journal des événements</h3>
                <p className="mt-0.5 text-xs text-slate-500">Initialisation, synchronisation et dernières notations.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 self-start rounded-full border border-blue-100 bg-white px-3 py-1.5 text-[11px] font-bold text-blue-700 sm:self-auto">
              <span className="h-2 w-2 rounded-full bg-blue-500" aria-hidden="true" />
              Flux système
            </span>
          </div>

          <div role="log" aria-label="Événements système et évaluations" className="max-h-[30rem] space-y-2.5 overflow-y-auto p-4 font-mono text-xs leading-5 sm:p-6">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-emerald-800">
              <span className="font-bold text-emerald-600">[ENGINE_INIT]</span> Algorithme de notation Astronautes et table des 18 rangs initialisés.
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-amber-900">
              <span className="font-bold text-amber-600">[AUTH_INIT]</span> Contrôle d'accès PIN activé (PIN hachés côté serveur).
            </div>
            <div className="rounded-xl border border-cyan-100 bg-cyan-50/60 px-4 py-3 text-cyan-900">
              <span className="font-bold text-cyan-600">[RBAC]</span> Cloisonnement des rôles actif : Développeur & Admin (global), Responsables (Rouge, Vert, Jaune, Bleu).
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-slate-700">
              <span className="font-bold text-blue-600">[CHILD_SYNC]</span> {pluralize(children.length, 'profil de candidat actif', 'profils de candidats actifs')} en base.
            </div>

            {gradings.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-5 py-8 text-center font-sans">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 card-shadow">
                  <Inbox size={21} />
                </div>
                <p className="text-sm font-bold text-slate-700">Aucune évaluation à afficher</p>
                <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">Les prochaines feuilles de notation apparaîtront ici avec leur date, leurs points et leur auteur.</p>
              </div>
            ) : gradings.map(g => {
              const kid = children.find(k => k.id === g.child_id);
              return (
                <div key={g.id} className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-4 py-3 text-slate-700">
                  <span className="text-slate-400">[{g.date}]</span>{' '}
                  <span className="font-bold text-indigo-600">[ÉVÉNEMENT_NOTATION]</span> :{' '}
                  <span className="inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 font-bold text-amber-700">{g.total_day_points} pts</span>{' '}
                  pour <span className="font-sans font-bold text-slate-800">{kid ? `${kid.first_name} ${kid.last_name}` : g.child_id}</span>{' '}
                  <span className="text-slate-500">(par : {users.find(user => user.id === g.recorded_by)?.name ?? g.recorded_by})</span>
                </div>
              );
            })}

            <div className="rounded-xl border border-teal-100 bg-teal-50/60 px-4 py-3 text-teal-900">
              <span className="font-bold text-teal-600">[READY_CHECK]</span> Tous les seuils de rang ont été évalués par rapport aux points accumulés.
            </div>
          </div>
        </section>

        <section className="rounded-[24px] border border-rose-200 bg-rose-50/70 p-5 sm:p-6" aria-labelledby="database-danger-title">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-white text-rose-500">
                <AlertTriangle size={21} />
              </div>
              <div>
                <h3 id="database-danger-title" className="text-sm font-bold text-rose-900">Zone de réinitialisation</h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-rose-700">
                  Supprime définitivement tous les enfants, évaluations, présences, rapports et les autres comptes. Votre compte Développeur est conservé. Une confirmation (taper RESET) est demandée.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetDatabase}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-600 card-shadow transition-all hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-100 hover:text-rose-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
            >
              <RotateCcw size={16} />
              Réinitialiser la BDD
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

