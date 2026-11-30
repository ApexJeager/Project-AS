import React from 'react';
import { useAppContext } from '../AppContext';
import { CheckCircle, Info, AlertTriangle, X } from 'lucide-react';

export default function ToastContainer() {
  const { toasts, removeToast } = useAppContext();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-[70] flex flex-col gap-3 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto p-4 rounded-2xl card-shadow-xl border flex items-start gap-3 transition-all duration-300 animate-in slide-in-from-bottom-5 ${
            toast.type === 'success'
              ? 'bg-white text-slate-800 border-emerald-200'
              : toast.type === 'warning'
              ? 'bg-white text-slate-800 border-amber-200'
              : 'bg-white text-slate-800 border-sky-200'
          }`}
        >
          <div className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${
            toast.type === 'success' ? 'bg-emerald-100' : toast.type === 'warning' ? 'bg-amber-100' : 'bg-sky-100'
          }`}>
            {toast.type === 'success' && <CheckCircle className="text-emerald-600" size={18} />}
            {toast.type === 'warning' && <AlertTriangle className="text-amber-600" size={18} />}
            {toast.type === 'info' && <Info className="text-sky-600" size={18} />}
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <h5 className="font-display font-bold text-sm tracking-tight text-slate-900">{toast.title}</h5>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            aria-label="Fermer la notification"
            className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
