import { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

let idCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++idCounter;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
  }, []);

  const remove = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onClose={() => remove(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose }) {
  const styles = {
    success: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800', Icon: CheckCircle, iconClass: 'text-emerald-500' },
    error: { bg: 'bg-red-50 border-red-200', text: 'text-red-800', Icon: XCircle, iconClass: 'text-red-500' },
    warning: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', Icon: AlertCircle, iconClass: 'text-amber-500' },
    info: { bg: 'bg-primary-50 border-primary-200', text: 'text-primary-800', Icon: AlertCircle, iconClass: 'text-primary-500' },
  };
  const { bg, text, Icon, iconClass } = styles[toast.type] || styles.info;

  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-lg border shadow-lg ${bg} animate-in`}>
      <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconClass}`} />
      <p className={`text-sm font-medium flex-1 ${text}`}>{toast.message}</p>
      <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
