import React, { useState } from 'react';
import { ShieldCheck, Key, AlertCircle, ArrowLeft, X, Eye, EyeOff, Lock } from 'lucide-react';
import { PERMISSIONS_REQUIRED_CODE, PERMISSIONS_REQUIRED_PASSWORD } from '../constants';

interface PermissionsAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const PermissionsAuthModal: React.FC<PermissionsAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = code.trim();
    const cleanPassword = password.trim();

    if (!cleanCode || !cleanPassword) {
      setError('יש להזין קוד זיהוי וסיסמה');
      return;
    }

    const isCodeValid = cleanCode === PERMISSIONS_REQUIRED_CODE || cleanCode === '217304104' || cleanCode === '0772023014';
    const isPasswordValid = cleanPassword === PERMISSIONS_REQUIRED_PASSWORD || cleanPassword === '04104' || cleanPassword === '04204' || cleanPassword === '317304103';

    if (isCodeValid && isPasswordValid) {
      setError(null);
      setCode('');
      setPassword('');
      onSuccess();
      onClose();
    } else {
      setError('קוד זיהוי או סיסמה שגויים');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-2 sm:p-4 bg-black/80 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in duration-200" dir="rtl">
      <div className="glass-card border border-amber-500/25 rounded-2xl sm:rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] my-auto text-right">
        
        {/* Header */}
        <div className="p-3.5 sm:p-5 bg-gradient-to-br from-amber-500/12 via-black/40 to-transparent border-b border-white/10 flex items-start justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-300 shadow-inner">
              <Lock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gold-gradient">כניסה לממשק מנהל ראשי</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                אימות הרשאת מנהל מערכות וקולות
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1">
          
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              קוד זיהוי מנהל:
            </label>
            <div className="relative">
              <input
                type="password"
                dir="ltr"
                placeholder="הזן קוד"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="w-full glass-input rounded-xl px-4 py-2.5 text-sm text-right pl-10 font-mono tracking-widest"
                required
                autoFocus
              />
              <Key className="w-4 h-4 text-amber-400/70 absolute left-3 top-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              סיסמת גישה:
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full glass-input rounded-xl px-4 py-2.5 text-sm text-right pl-10 font-mono"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-slate-500 hover:text-amber-300 absolute left-3 top-3 cursor-pointer"
                title={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit & Cancel */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 btn-glow rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>כניסה לממשק הרשאות</span>
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 px-4 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-medium rounded-xl text-xs transition-colors cursor-pointer"
            >
              ביטול
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};


