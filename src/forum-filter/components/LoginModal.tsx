import React, { useState, useEffect } from 'react';
import { Phone, Lock, Key, AlertCircle, ArrowLeft, Globe, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import { DEFAULT_WORKER_URL } from '../constants';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (sys: string, secret: string, apiKey?: string, workerUrl?: string) => Promise<boolean>;
  isLoading: boolean;
  error: string | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  isLoading,
  error,
}) => {
  const [sys, setSys] = useState('');
  const [secret, setSecret] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [workerUrl, setWorkerUrl] = useState(DEFAULT_WORKER_URL);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hasSavedYemotKey, setHasSavedYemotKey] = useState<boolean | null>(null);

  // Auto-detect if system already has a saved Yemot API key
  useEffect(() => {
    const cleanSys = sys.replace(/\D/g, '');
    if (cleanSys.length >= 6) {
      fetch(`/api/system/has-yemot-key?sys=${cleanSys}`)
        .then(res => res.json())
        .then(data => {
          if (data && data.ok) {
            setHasSavedYemotKey(Boolean(data.hasKey));
          }
        })
        .catch(() => {});
    } else {
      setHasSavedYemotKey(null);
    }
  }, [sys]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sys.trim() || !secret.trim()) return;

    const success = await onLogin(sys.trim(), secret.trim(), apiKey.trim() || undefined, workerUrl.trim() || DEFAULT_WORKER_URL);
    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in duration-200" dir="rtl">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] my-auto">
        
        {/* Header */}
        <div className="p-3.5 sm:p-5 bg-gradient-to-br from-indigo-950/80 to-slate-900 border-b border-slate-800 text-right shrink-0">
          <h2 className="text-lg sm:text-xl font-bold text-white">התחברות לשלוחת ניהול פורומים</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            הזן את מספר המערכת והסיסמה בימות המשיח. מפתח API יישמר אוטומטית לכניסות הבאות.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} autoComplete="off" className="p-4 sm:p-6 space-y-3.5 text-right overflow-y-auto overscroll-contain flex-1">
          
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="space-y-1">
                <span className="font-semibold block">{error}</span>
                <p className="text-[11px] text-rose-300/80 leading-relaxed">
                  * שים לב: באפליקציה זו אין צורך בשום רישום מוקדם – כל מערכת מורשית אוטומטית. אם מוגדר אימות דו-שלבי (MFA), פתח את "אפשרויות נוספות" והזן את מפתח ה-API פעם אחת בלבד.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              מספר מערכת ימות המשיח:
            </label>
            <div className="relative">
              <input
                type="text"
                dir="ltr"
                placeholder="הזן מספר מערכת"
                value={sys}
                autoComplete="off"
                onChange={(e) => setSys(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors text-right pl-10 font-mono"
                required
              />
              <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
            </div>

            {hasSavedYemotKey && (
              <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1.5 rounded-lg animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>מפתח API של ימות שמור עבור מערכת זו ✓ (הזן סיסמה בלבד להתחברות)</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              סיסמת ניהול המערכת:
            </label>
            <div className="relative">
              <input
                type="password"
                dir="ltr"
                placeholder="הזן סיסמה"
                value={secret}
                autoComplete="new-password"
                onChange={(e) => setSecret(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors text-right pl-10"
                required
              />
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              {hasSavedYemotKey 
                ? 'המערכת תשתמש במפתח השמור אוטומטית מול ימות המשיח' 
                : 'סיסמת המערכת (לא חייבים מפתח API, סיסמה רגילה מספיקה)'}
            </span>
          </div>

          {/* Toggle Advanced (API Key & Worker URL) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition-colors cursor-pointer"
            >
              <span>{showAdvanced ? 'הסתר הגדרות מפתח ושרת' : 'אפשרויות נוספות (הגדרת מפתח API קבוע לכל הכניסות, שרת)'}</span>
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showAdvanced && (
            <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3 animate-in fade-in">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                  <span>מפתח API של ימות המשיח (יישמר אוטומטית לכניסות הבאות):</span>
                  {hasSavedYemotKey && (
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">קיים מפתח שמור</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={hasSavedYemotKey ? "•••••••••••••••• (מפתח כבר שמור במערכת)" : "WU1BUElL.apik_..."}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value.trim())}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-left pl-8"
                  />
                  <Key className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block leading-relaxed">
                  הזן פעם אחת והמפתח יישמר לצמיתות עבור מערכת זו! בכניסות הבאות לא תצטרך להזינו שוב, אלא רק מספר מערכת וסיסמה.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  כתובת שרת השלוחה החכמה (Worker URL):
                </label>
                <div className="relative">
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="https://yemot-smart2.pages.dev"
                    value={workerUrl}
                    onChange={(e) => setWorkerUrl(e.target.value.trim())}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-left pl-8"
                  />
                  <Globe className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  ברירת המחדל: https://yemot-smart2.pages.dev
                </span>
              </div>
            </div>
          )}

          {/* Buttons */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              disabled={isLoading || !sys || !secret}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:opacity-50 text-white font-semibold rounded-xl text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isLoading ? (
                <span>בודק חיבור מול ימות המשיח...</span>
              ) : (
                <>
                  <span>התחבר באמצעות סיסמה וטען הגדרות</span>
                  <ArrowLeft className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};


