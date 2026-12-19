import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

/** Small pop-up messages in the corner: toast.success('Saved') / toast.error('...') */
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const remove = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback((type, text, ms = 4000) => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => [...list, { id, type, text }]);
    setTimeout(() => remove(id), ms);
  }, [remove]);
  const api = {
    success: (t) => push('success', t),
    error: (t) => push('error', t, 6000),
    info: (t) => push('info', t),
  };
  const ICON = { success: CheckCircle2, error: AlertTriangle, info: Info };
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => {
          const Icon = ICON[t.type];
          return (
            <div key={t.id} className={`toast toast-${t.type}`}>
              <Icon size={18} /><span>{t.text}</span>
              <button className="icon-btn" onClick={() => remove(t.id)} aria-label="Dismiss"><X size={16} /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
