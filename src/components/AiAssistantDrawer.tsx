import React, { useState, useRef, useEffect } from 'react';
import { useAppContext } from '../AppContext';
import { sendChatMessage, ChatMessage, AIProvider, getProviderLabel, describeFallback } from '../services/aiService';
import { 
  Sparkles, 
  X, 
  Send, 
  RotateCcw, 
  Bot, 
  User as UserIcon, 
  Copy, 
  Check, 
  Key, 
  ChevronRight, 
  HelpCircle, 
  ShieldCheck, 
  MessageSquare
} from 'lucide-react';

const SUGGESTED_PROMPTS = [
  "Combien de points vaut la Bible ?",
  "Quel est le verset du rang Commandant ?",
  "Aide-moi à rédiger le rapport mensuel",
  "Critères de qualification recrue",
  "Barème complet des 8 critères",
  "Verset de l'Amiral Suprême"
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-init',
    role: 'model',
    text: `Bonjour ! 🚀 Je suis l'**Assistant Virtuel Officiel des Astronautes** pour le ministère des enfants.\n\nJe suis à votre disposition pour vous aider dans :\n- 📊 **Le barème de points** et les 8 critères d'évaluation quotidienne\n- 🎖️ **Les 18 rangs et versets bibliques de promotion**\n- 🎯 **Les 4 étapes de qualification des nouvelles recrues**\n- 📝 **La rédaction de vos rapports mensuels de groupe**\n\n*Cliquez sur une suggestion ci-dessous ou posez-moi directement votre question !*`,
    timestamp: 'À l\'instant'
  }
];

export default function AiAssistantDrawer() {
  const { 
    isAiAssistantOpen, 
    setIsAiAssistantOpen, 
    aiApiKey, 
    setAiApiKey,
    aiProvider,
    setAiProvider,
    addToast
  } = useAppContext();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [tempKeyInput, setTempKeyInput] = useState(aiApiKey || '');
  // True after the chosen provider failed, so the header stops claiming it is answering.
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    setUsingFallback(false);
  }, [aiProvider, aiApiKey]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (isAiAssistantOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isAiAssistantOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isAiAssistantOpen && !showKeyConfig) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isAiAssistantOpen, showKeyConfig]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setIsLoading(true);

    try {
      const reply = await sendChatMessage(newHistory, { provider: aiProvider, apiKey: aiApiKey });
      setUsingFallback(Boolean(reply.fallbackReason));
      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: reply.text,
        notice: describeFallback(aiProvider, reply.fallbackReason),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, modelMsg]);
    } catch (err) {
      console.error('Chat error:', err);
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        text: "Désolé, une erreur est survenue lors de la communication avec l'assistant. Veuillez réessayer.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    addToast('info', 'Texte Copié', 'Le message a été copié dans le presse-papier.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => {
    setMessages(INITIAL_MESSAGES);
    addToast('info', 'Discussion Réinitialisée', 'La conversation a été remise à zéro.');
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setAiApiKey(tempKeyInput);
    setShowKeyConfig(false);
    addToast('success', 'Clé API Enregistrée', tempKeyInput ? `Clé ${getProviderLabel(aiProvider)} configurée avec succès.` : 'Clé réinitialisée (mode local par défaut).');
  };

  // Helper to format text with bold, bullet points and paragraphs
  const renderFormattedMessage = (text: string) => {
    const lines = text.split('\n');
    return (
      <div className="space-y-1.5 leading-relaxed text-[13px]">
        {lines.map((line, idx) => {
          if (!line.trim()) {
            return <div key={idx} className="h-1.5" />;
          }

          if (line.startsWith('---')) {
            return <hr key={idx} className="my-2 border-rose-100" />;
          }

          // Bullet points
          const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('• ');
          const isNumbered = /^\d+\.\s/.test(line.trim());

          let content = line;
          if (isBullet) {
            content = line.trim().replace(/^[-•]\s*/, '');
          }

          // Simple parser for bold **text** and italic *text*
          const parts = [];
          const regex = /(\*\*.*?\*\*|\*.*?\*)/g;
          let lastIndex = 0;
          let match;

          while ((match = regex.exec(content)) !== null) {
            if (match.index > lastIndex) {
              parts.push(content.substring(lastIndex, match.index));
            }
            const matchText = match[0];
            if (matchText.startsWith('**') && matchText.endsWith('**')) {
              parts.push(
                <strong key={match.index} className="font-semibold text-slate-800">
                  {matchText.slice(2, -2)}
                </strong>
              );
            } else if (matchText.startsWith('*') && matchText.endsWith('*')) {
              parts.push(
                <em key={match.index} className="italic text-slate-500">
                  {matchText.slice(1, -1)}
                </em>
              );
            }
            lastIndex = match.index + matchText.length;
          }
          if (lastIndex < content.length) {
            parts.push(content.substring(lastIndex));
          }

          if (isBullet) {
            return (
              <div key={idx} className="flex items-start gap-1.5 pl-1.5">
                <span className="text-rose-400 select-none mt-0.5">•</span>
                <div className="flex-1">{parts.length > 0 ? parts : content}</div>
              </div>
            );
          }

          if (isNumbered) {
            return (
              <div key={idx} className="pl-1 text-slate-700">
                {parts.length > 0 ? parts : content}
              </div>
            );
          }

          return (
            <p key={idx} className="text-slate-700">
              {parts.length > 0 ? parts : content}
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {/* 1. FLOATING CHAT BUTTON */}
      <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-40">
        <button
          id="btn-open-ai-assistant"
          type="button"
          onClick={() => setIsAiAssistantOpen(!isAiAssistantOpen)}
          className={`group flex items-center gap-2.5 px-4 py-3 rounded-full border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
            isAiAssistantOpen
              ? 'bg-white text-rose-600 border-rose-200 card-shadow-lg hover:bg-rose-50'
              : 'solid-coral text-white border-rose-300 card-shadow-lg hover:scale-[1.02] active:scale-[0.98]'
          }`}
          aria-label="Ouvrir l'Assistant Astronautes"
        >
          <div className={`relative flex items-center justify-center w-8 h-8 rounded-full border ${isAiAssistantOpen ? 'bg-rose-50 text-rose-500 border-rose-100' : 'bg-white/20 text-white border-white/30'}`}>
            <Sparkles size={16} className="animate-pulse" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
          </div>
          <span className="text-xs font-bold tracking-tight pr-1 hidden xs:inline">Assistant Astronautes</span>
        </button>
      </div>

      {/* 2. CHAT DRAWER / SLIDE-OVER MODAL */}
      {isAiAssistantOpen && (
        <div 
          id="ai-assistant-drawer-container"
          className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-32px)] sm:w-[460px] h-[600px] max-h-[82vh] bg-white rounded-[28px] card-shadow-xl border border-rose-100 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header */}
          <div className="bg-white text-slate-800 px-4 sm:px-5 py-4 border-b border-rose-100 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl accent-purple border border-purple-200 card-shadow flex items-center justify-center text-purple-600 shrink-0">
                <Bot size={19} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-xs sm:text-sm text-slate-800 truncate">Assistant Astronautes</h3>
                  <span
                    title={usingFallback ? `${getProviderLabel(aiProvider)} indisponible : réponses du moteur local` : undefined}
                    className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border shrink-0 ${
                      usingFallback ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-purple-50 text-purple-700 border-purple-200'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${usingFallback ? 'bg-amber-500' : 'bg-purple-500 animate-pulse'}`} />
                    {usingFallback ? `${getProviderLabel(aiProvider)} → local` : getProviderLabel(aiProvider)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium truncate max-w-[130px] sm:max-w-none">Guide officiel des règles & versets du ministère</p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowKeyConfig(!showKeyConfig)}
                title="Paramètres Clé API Gemini"
                aria-label="Paramètres Clé API Gemini"
                className={`p-2 rounded-xl text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300 ${
                  showKeyConfig ? 'bg-purple-50 text-purple-600 border border-purple-100 shadow-sm' : 'text-slate-400 border border-transparent hover:text-purple-600 hover:bg-purple-50'
                }`}
              >
                <Key size={14} />
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                title="Effacer la discussion"
                aria-label="Effacer la discussion"
                className="p-2 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-xl text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={() => setIsAiAssistantOpen(false)}
                title="Fermer"
                aria-label="Fermer"
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Optional API Key inline config panel */}
          {showKeyConfig && (
            <div className="bg-purple-50/70 text-slate-700 p-4 border-b border-purple-100 text-xs animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-[11px] text-purple-700 flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  Configuration Clé API {getProviderLabel(aiProvider)}
                </span>
                <button 
                  type="button"
                  onClick={() => setShowKeyConfig(false)}
                  className="text-slate-500 hover:text-purple-700 text-[10px] font-semibold"
                >
                  Fermer
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mb-2.5 leading-relaxed">
                Facultatif : la clé configurée sur le serveur est utilisée par défaut. Une clé personnelle {getProviderLabel(aiProvider)} saisie ici reste sur cet appareil et transite uniquement par le serveur de l'application. Sans clé disponible, l'assistant utilise le moteur de règles embarqué.
              </p>
              <form onSubmit={handleSaveApiKey} className="flex gap-2">
                <input
                  type="password"
                  value={tempKeyInput}
                  onChange={(e) => setTempKeyInput(e.target.value)}
                  placeholder={`Collez votre clé API ${getProviderLabel(aiProvider)}...`}
                  className="flex-1 min-w-0 px-3 py-2.5 bg-white border border-purple-200 rounded-xl text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 font-mono"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-[11px] transition-all cursor-pointer active:scale-95 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                >
                  Valider
                </button>
              </form>
            </div>
          )}

          {/* Quick Prompt Pills Bar */}
          <div className="bg-[#fffaf7] px-4 py-3 border-b border-orange-100 overflow-x-auto no-scrollbar shrink-0 flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap pl-0.5">
              Suggestions :
            </span>
            {SUGGESTED_PROMPTS.map((prompt, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                disabled={isLoading}
                className="whitespace-nowrap px-3 py-1.5 rounded-full text-[10px] font-semibold bg-white text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 shadow-sm transition-all cursor-pointer disabled:opacity-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Message History */}
          <div className="flex-1 p-4 sm:p-5 space-y-5 overflow-y-auto bg-[#fffaf8]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-[10px] font-bold shadow-sm ${
                      isUser
                        ? 'bg-rose-500 text-white border border-rose-400'
                        : 'accent-purple text-purple-600 border border-purple-200'
                    }`}
                  >
                    {isUser ? <UserIcon size={14} /> : <Sparkles size={14} />}
                  </div>

                  <div className={`relative max-w-[86%] group`}>
                    <div
                      className={`p-3.5 rounded-2xl card-shadow ${
                        isUser
                          ? 'bg-rose-500 text-white rounded-tr-md border border-rose-400'
                          : 'bg-white border border-rose-100/80 text-slate-700 rounded-tl-md'
                      }`}
                    >
                      {isUser ? (
                        <p className="text-[13px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      ) : (
                        renderFormattedMessage(msg.text)
                      )}
                    </div>

                    {msg.notice && (
                      <p role="note" className="mt-1.5 px-1.5 text-[10px] font-semibold leading-snug text-amber-700">
                        ⚠️ {msg.notice}
                      </p>
                    )}

                    <div className={`flex items-center gap-2 mt-1.5 px-1.5 text-[9px] text-slate-400 font-medium ${isUser ? 'justify-end' : 'justify-between'}`}>
                      <span>{msg.timestamp}</span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.text)}
                          className="opacity-70 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 text-slate-400 hover:text-purple-600 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                          title="Copier le texte"
                        >
                          {copiedId === msg.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isLoading && (
              <div className="flex items-start gap-2.5 animate-in fade-in duration-150">
                <div className="w-8 h-8 rounded-xl accent-purple text-purple-600 border border-purple-200 flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles size={14} className="animate-spin" />
                </div>
                <div className="bg-white border border-purple-100 px-4 py-3 rounded-2xl rounded-tl-md card-shadow flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  <span className="text-[10px] text-slate-500 font-medium pl-1">Consultation des règles...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="bg-white p-4 border-t border-rose-100 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Posez une question sur les règles, versets, rapports..."
                disabled={isLoading}
                className="flex-1 min-w-0 px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-[13px] text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100 focus:border-rose-400 disabled:opacity-60 transition-all font-medium"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading}
                className="px-4 py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-slate-200 disabled:hover:bg-slate-200 text-white disabled:text-slate-400 rounded-2xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                title="Envoyer"
              >
                <Send size={15} />
              </button>
            </form>
            <div className="mt-2 flex items-center justify-between gap-2 text-[9px] text-slate-400 px-1 font-medium">
              <span>Barème 250 pts • 18 Rangs • 4 Groupes</span>
              <span className="whitespace-nowrap">Entrée pour envoyer</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
