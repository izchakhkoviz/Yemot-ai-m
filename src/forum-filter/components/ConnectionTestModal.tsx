import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, XCircle, AlertTriangle, RefreshCw, Server, X, Lock, Key, Eye, EyeOff } from 'lucide-react';
import { SystemData } from '../types';

interface ConnectionTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  system: SystemData;
}

export const ConnectionTestModal: React.FC<ConnectionTestModalProps> = ({
  isOpen,
  onClose,
  system,
}) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [testMode, setTestMode] = useState<'password' | 'apiKey'>(system.apiKey ? 'apiKey' : 'password');
  const [testSecret, setTestSecret] = useState(system.pw || '');
  const [testApiKey, setTestApiKey] = useState(system.apiKey || '');
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const runConnectionTest = async (overrideMode?: 'password' | 'apiKey') => {
    const activeMode = overrideMode || testMode;
    setTesting(true);
    setTestResult(null);

    const payload: { sys: string; secret: string; apiKey?: string } = {
      sys: system.sys,
      secret: testSecret.trim() || system.pw || 'demo',
      apiKey: activeMode === 'apiKey' ? (testApiKey.trim() || undefined) : undefined,
    };

    try {
      const res = await fetch('/api/yemot/test-connection', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err: any) {
      setTestResult({
        ok: false,
        error: err?.message || 'שגיאת רשת',
        checks: [
          { name: 'תקשורת עם השרת', ok: false, details: err?.message || 'לא ניתן לתקשר עם השרת' }
        ]
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in" dir="rtl">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-lg shadow-2xl text-right flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] my-auto overflow-hidden">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-4 sm:p-5 shrink-0 bg-slate-900/95">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">בדיקת חיבור מול ימות המשיח</h3>
              <p className="text-xs text-slate-400">
                מערכת מספר: <span className="font-mono text-indigo-300 font-bold">{system.sys}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1">

        {/* Mode Selector Buttons */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-300">
            בחר אופן חיבור לבדיקה:
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTestMode('password');
                setTestResult(null);
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                testMode === 'password'
                  ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200 shadow-sm'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>חיבור באמצעות סיסמה</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTestMode('apiKey');
                setTestResult(null);
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                testMode === 'apiKey'
                  ? 'bg-amber-600/25 border-amber-500 text-amber-200 shadow-sm'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>חיבור באמצעות מפתח API</span>
            </button>
          </div>
        </div>

        {/* Inputs based on selected mode */}
        {testMode === 'password' ? (
          <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <label className="block text-[11px] font-semibold text-slate-300">
              סיסמת המערכת בימות המשיח:
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                value={testSecret}
                onChange={(e) => setTestSecret(e.target.value)}
                placeholder="הזן את סיסמת הניהול של המערכת"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-right pr-9 pl-9"
              />
              <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 top-2.5 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <span className="text-[10px] text-slate-500 block">
              מאמת את הסיסמה ישירות מול שרתי Login ו-GetSession של ימות המשיח.
            </span>
          </div>
        ) : (
          <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <label className="block text-[11px] font-semibold text-slate-300">
              מפתח API של המערכת:
            </label>
            <div className="relative">
              <input
                type="text"
                dir="ltr"
                value={testApiKey}
                onChange={(e) => setTestApiKey(e.target.value.trim())}
                placeholder="WU1BUElL.apik_..."
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-left pl-8"
              />
              <Key className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => runConnectionTest()}
            disabled={testing}
            className="w-full py-3 px-5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${testing ? 'animate-spin' : ''}`} />
            <span>
              {testing
                ? 'מבצע בדיקת חיבור...'
                : testMode === 'password'
                ? 'בדוק חיבור באמצעות סיסמה עכשיו'
                : 'בדוק חיבור באמצעות מפתח API עכשיו'}
            </span>
          </button>
        </div>

        {/* Test Results Output */}
        {testResult && (
          <div className="space-y-3 pt-2">
            <div className={`p-4 rounded-2xl border flex items-center justify-between ${
              testResult.ok
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
            }`}>
              <div className="flex items-center gap-2.5">
                {testResult.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <span className="text-xs font-bold">
                  {testResult.message || (testResult.ok ? 'החיבור תקין!' : 'החיבור נכשל')}
                </span>
              </div>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                testResult.ok ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/20 border-rose-500/30 text-rose-300'
              }`}>
                {testResult.ok ? 'תקין' : 'שגיאה'}
              </span>
            </div>

            {/* Checklist items */}
            {Array.isArray(testResult.checks) && (
              <div className="space-y-2 bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                {testResult.checks.map((item: any, i: number) => (
                  <div key={i} className="flex items-start justify-between gap-2 text-xs py-1 border-b border-slate-800/60 last:border-0">
                    <div className="flex items-start gap-2">
                      {item.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold text-slate-200 block">{item.name}</span>
                        <span className="text-[11px] text-slate-400 block">{item.details}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        </div>

        {/* Fixed Footer */}
        <div className="p-3 sm:p-4 border-t border-slate-800 flex justify-end shrink-0 bg-slate-900/95">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold cursor-pointer transition-colors"
          >
            סגור
          </button>
        </div>

      </div>
    </div>
  );
};


