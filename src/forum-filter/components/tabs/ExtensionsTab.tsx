import React, { useState, useEffect } from 'react';
import { 
  FolderTree, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Sparkles, 
  Copy, 
  Check, 
  RefreshCw,
  FolderPlus,
  Play,
  FileCode,
  ShieldCheck,
  Server,
  Zap,
  Key,
  Globe,
  Settings,
  ChevronDown,
  ChevronUp,
  Info,
  X,
  Trash2,
  Lock,
  Eye,
  EyeOff,
  Download
} from 'lucide-react';
import { ExtensionSettings, SystemData, ExtensionStatusItem } from '../../types';
import { SETTING_DEFINITIONS, DEFAULT_WORKER_URL } from '../../constants';

interface ExtensionsTabProps {
  system: SystemData;
  settings: ExtensionSettings;
  onChangeSetting: (key: keyof ExtensionSettings, value: any) => void;
  onUpdateSystemAuth: (apiKey?: string, workerUrl?: string, password?: string) => void;
  onSave: () => void;
  isSaving: boolean;
  onOpenConnectionTest: () => void;
}

export const ExtensionsTab: React.FC<ExtensionsTabProps> = ({
  system,
  settings,
  onChangeSetting,
  onUpdateSystemAuth,
  onSave,
  isSaving,
  onOpenConnectionTest,
}) => {
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, ExtensionStatusItem>>({});
  const [installReport, setInstallReport] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCodeModal, setShowCodeModal] = useState<string | null>(null);
  const [installOnExisting, setInstallOnExisting] = useState(true);

  // Per-system Connection mode, Password, API Key & Worker URL state
  const [showConnectionConfig, setShowConnectionConfig] = useState(false);
  const [connectionType, setConnectionType] = useState<'password' | 'apiKey'>(system.apiKey ? 'apiKey' : 'password');
  const [currentPassword, setCurrentPassword] = useState(system.pw || '');
  const [currentApiKey, setCurrentApiKey] = useState(system.apiKey || '');
  const [currentWorkerUrl, setCurrentWorkerUrl] = useState(system.workerUrl || DEFAULT_WORKER_URL);
  const [showPassword, setShowPassword] = useState(false);
  const [authSavedFeedback, setAuthSavedFeedback] = useState(false);
  const [testingPassword, setTestingPassword] = useState(false);
  const [passwordTestResult, setPasswordTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Keep state strictly isolated and updated when switching between different systems
  useEffect(() => {
    setConnectionType(system.apiKey ? 'apiKey' : 'password');
    setCurrentPassword(system.pw || '');
    setCurrentApiKey(system.apiKey || '');
    setCurrentWorkerUrl(system.workerUrl || DEFAULT_WORKER_URL);
    setStatuses({});
    setInstallReport(null);
    setPasswordTestResult(null);
  }, [system.sys, system.pw, system.apiKey, system.workerUrl]);

  // Check extensions status in Yemot
  const handleCheckExtensions = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/extensions/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: currentPassword.trim() || system.pw || 'demo',
          apiKey: connectionType === 'password' ? undefined : (currentApiKey.trim() || system.apiKey),
          paths: settings,
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.statuses)) {
        const map: Record<string, ExtensionStatusItem> = {};
        data.statuses.forEach((st: ExtensionStatusItem) => {
          map[st.key] = st;
        });
        setStatuses(map);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setChecking(false);
    }
  };

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [installSuccessMsg, setInstallSuccessMsg] = useState<string | null>(null);
  const [isFixingUnapproved, setIsFixingUnapproved] = useState(false);
  const [fixSuccessMsg, setFixSuccessMsg] = useState<string | null>(null);

  const handleFixUnapprovedExtension = async () => {
    setIsFixingUnapproved(true);
    setInstallError(null);
    setFixSuccessMsg(null);
    try {
      const res = await fetch('/api/extensions/fix-unapproved', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: currentPassword.trim() || system.pw || 'demo',
          apiKey: connectionType === 'password' ? undefined : (currentApiKey.trim() || undefined),
          settings,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFixSuccessMsg(data.message || 'השלוחה הוגדרה בהצלחה במודול הקלטה מובנה (type=record)!');
        handleCheckExtensions();
      } else {
        setInstallError(data.error || 'הגדרת מודול ההקלטה נכשלה');
      }
    } catch (e: any) {
      setInstallError('שגיאת תקשורת: ' + (e?.message || 'שגיאה כללית'));
    } finally {
      setIsFixingUnapproved(false);
    }
  };

  // Active extensions to install (any non-empty path)
  const getActiveExtensions = () => {
    return SETTING_DEFINITIONS.filter(def => {
      const val = String(settings[def.key] || '').trim();
      return val !== '';
    });
  };

  // Open confirmation modal or show inline notification if empty
  const handleOpenInstallModal = () => {
    setInstallError(null);
    setInstallSuccessMsg(null);
    const active = getActiveExtensions();
    if (active.length === 0) {
      setInstallError(`כל השלוחות במערכת ${system.sys} ריקות. עליך להגדיר מספרי שלוחות (או ללחוץ על "מלא נתיבים מומלצים") כדי להתקין אותן בימות המשיח.`);
      return;
    }
    setShowConfirmModal(true);
  };

  // 1-Click Install extensions in Yemot without native browser blocking
  const executeInstallExtensions = async () => {
    const active = getActiveExtensions();
    if (active.length === 0) {
      setInstallError(`לא הוגדרו שלוחות להתקנה במערכת ${system.sys}.`);
      setShowConfirmModal(false);
      return;
    }

    setInstalling(true);
    setInstallError(null);
    setInstallReport(null);
    setInstallSuccessMsg(null);

    try {
      const res = await fetch('/api/extensions/install', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: currentPassword.trim() || system.pw || 'demo',
          apiKey: connectionType === 'password' ? undefined : (currentApiKey.trim() || undefined),
          workerUrl: system.workerUrl || currentWorkerUrl.trim() || DEFAULT_WORKER_URL,
          s: settings,
          originUrl: system.workerUrl || currentWorkerUrl.trim() || DEFAULT_WORKER_URL,
          overwriteExisting: installOnExisting,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setShowConfirmModal(false);
        setInstallReport(data.report);
        setInstallSuccessMsg(data.message || `ההתקנה במערכת ${system.sys} הושלמה בהצלחה! השלוחות נוצרו ועודכנו.`);
        handleCheckExtensions();
      } else {
        setInstallError(data.error || 'ההתקנה נכשלה בימות המשיח');
        if (data.report) setInstallReport(data.report);
      }
    } catch (e: any) {
      setInstallError('שגיאת תקשורת מול השרת: ' + (e?.message || 'שגיאה כללית'));
    } finally {
      setInstalling(false);
    }
  };

  const handleSaveAuthDetails = (targetMode?: 'password' | 'apiKey') => {
    const mode = targetMode || connectionType;
    const finalKey = mode === 'password' ? undefined : (currentApiKey.trim() || undefined);
    if (mode === 'password') {
      setCurrentApiKey('');
      setConnectionType('password');
    } else {
      setConnectionType('apiKey');
      if (finalKey) {
        // Save permanently to server for all future logins
        fetch('/api/system/save-yemot-key', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            sys: system.sys,
            secret: currentPassword.trim() || system.pw,
            yemotApiKey: finalKey,
          }),
        }).catch(() => {});
      }
    }
    onUpdateSystemAuth(
      finalKey,
      currentWorkerUrl.trim() || DEFAULT_WORKER_URL,
      currentPassword.trim() || system.pw
    );
    setAuthSavedFeedback(true);
    setTimeout(() => setAuthSavedFeedback(false), 3000);
  };

  const handleTestPasswordConnection = async () => {
    setTestingPassword(true);
    setPasswordTestResult(null);
    try {
      const res = await fetch('/api/yemot/test-connection', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: currentPassword.trim() || system.pw || 'demo',
        }),
      });
      const data = await res.json();
      setPasswordTestResult({
        ok: !!data.ok,
        message: data.message || (data.ok ? 'החיבור באמצעות סיסמה תקין ומאומת בהצלחה מול ימות המשיח!' : (data.error || 'החיבור באמצעות סיסמה נכשל')),
      });
    } catch (e: any) {
      setPasswordTestResult({
        ok: false,
        message: 'שגיאת תקשורת: ' + (e?.message || 'לא ניתן לתקשר עם השרת'),
      });
    } finally {
      setTestingPassword(false);
    }
  };

  // Quick populate recommended paths
  const handlePopulateRecommended = () => {
    onChangeSetting('rec', '1');
    onChangeSetting('adm', '8');
    onChangeSetting('tgtOk', '2');
    onChangeSetting('tgtPend', '3');
    onChangeSetting('arcOk', '9/1');
    onChangeSetting('arcNo', '9/2');
  };

  // Clear all extension inputs
  const handleClearAll = () => {
    onChangeSetting('rec', '');
    onChangeSetting('adm', '');
    onChangeSetting('tgtOk', '');
    onChangeSetting('tgtPend', '');
    onChangeSetting('arcOk', '');
    onChangeSetting('arcNo', '');
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Generate exact ext.ini content for manual copy-paste
  const getExtIniCode = (type: 'rec' | 'adm') => {
    const cleanBase = (system.workerUrl || currentWorkerUrl || DEFAULT_WORKER_URL).replace(/\/+$/, '');
    const sys = system.sys;
    const pw = currentPassword.trim() || system.pw || 'סיסמה';
    const key = connectionType === 'password' ? '' : (currentApiKey.trim() || system.apiKey || '');
    const apiLink = key
      ? `${cleanBase}/${type}/${sys}/${pw}/${key}`
      : `${cleanBase}/${type}/${sys}/${pw}`;

    return `type=api
api_link=${apiLink}
api_wait_answer_music_on_hold_different=165367_1
api_wait_answer_music_on_hold_continue_all_sends=yes
api_wait_answer_music_on_hold=yes
`;
  };

  return (
    <div className="space-y-6 text-right">
      
      {/* Top Banner / Actions */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FolderTree className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xl font-bold text-white">
              הגדרת מיקומי השלוחות והתקנה במערכת {system.sys}
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            באפשרותך להגדיר כל שלוחה שתרצה במערכת זו (לדוגמה: 1, 8, 2, 9/1).
            הגדרות שלוחה שיישארו ריקות תדולגנה ולא תותקנה. כל מערכת מנוהלת באופן נפרד ועצמאי לחלוטין.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => {
              setConnectionType('password');
              setShowConnectionConfig(true);
            }}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs font-semibold border border-indigo-500/30 transition-all cursor-pointer"
            title="הגדר ובדוק חיבור באמצעות סיסמה למערכת זו"
          >
            <Lock className="w-3.5 h-3.5 text-indigo-400" />
            <span>חיבור באמצעות סיסמה</span>
          </button>

          <button
            onClick={onOpenConnectionTest}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-cyan-500/20 transition-all cursor-pointer"
          >
            <Server className="w-3.5 h-3.5 text-cyan-400" />
            <span>בדיקת חיבור מול ימות</span>
          </button>

          <button
            onClick={handleCheckExtensions}
            disabled={checking}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin text-indigo-400' : ''}`} />
            <span>{checking ? 'בודק...' : 'בדוק שלוחות קיימות'}</span>
          </button>

          <button
            onClick={handleOpenInstallModal}
            disabled={installing}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
          >
            {installing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>מתקין בימות המשיח...</span>
              </>
            ) : (
              <>
                <FolderPlus className="w-4 h-4" />
                <span>התקן שלוחות בימות</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Feedback Alerts */}
      {installError && (
        <div className="bg-rose-950/70 border border-rose-500/60 rounded-2xl p-4 text-xs text-rose-200 flex items-start justify-between gap-3 animate-in fade-in shadow-lg">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white text-sm mb-1">הודעה אודות התקנת השלוחות:</p>
              <p className="text-rose-200 leading-relaxed">{installError}</p>
            </div>
          </div>
          <button
            onClick={() => setInstallError(null)}
            className="text-rose-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
            title="סגור"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {installSuccessMsg && (
        <div className="bg-emerald-950/70 border border-emerald-500/60 rounded-2xl p-4 text-xs text-emerald-200 flex items-start justify-between gap-3 animate-in fade-in shadow-lg">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white text-sm mb-1">ההתקנה הצליחה:</p>
              <p className="text-emerald-200 leading-relaxed">{installSuccessMsg}</p>
            </div>
          </div>
          <button
            onClick={() => setInstallSuccessMsg(null)}
            className="text-emerald-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
            title="סגור"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {fixSuccessMsg && (
        <div className="bg-emerald-950/70 border border-emerald-500/60 rounded-2xl p-4 text-xs text-emerald-200 flex items-start justify-between gap-3 animate-in fade-in shadow-lg">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white text-sm mb-1">השלוחה הוגדרה בהצלחה:</p>
              <p className="text-emerald-200 leading-relaxed">{fixSuccessMsg}</p>
            </div>
          </div>
          <button
            onClick={() => setFixSuccessMsg(null)}
            className="text-emerald-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
            title="סגור"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Per-System Connection Config Card */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 text-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Key className="w-4 h-4 text-amber-400" />
              <span>אופן חיבור למערכת {system.sys}:</span>
            </span>

            {/* Clickable Password Connection Button */}
            <button
              type="button"
              onClick={() => {
                setConnectionType('password');
                setShowConnectionConfig(true);
              }}
              title="לחץ למעבר ובדיקת חיבור באמצעות סיסמה"
              className={`text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-medium transition-all cursor-pointer border ${
                connectionType === 'password' && !system.apiKey
                  ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500/50 shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-white border-slate-700/60'
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>חיבור באמצעות סיסמה (ללא מפתח)</span>
              {connectionType === 'password' && !system.apiKey && (
                <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
              )}
            </button>

            {/* Clickable API Key Connection Button */}
            <button
              type="button"
              onClick={() => {
                setConnectionType('apiKey');
                setShowConnectionConfig(true);
              }}
              title="לחץ למעבר והגדרת מפתח API"
              className={`text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-medium transition-all cursor-pointer border ${
                connectionType === 'apiKey' || !!system.apiKey
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm font-mono'
                  : 'bg-slate-800 text-slate-400 hover:text-white border-slate-700/60'
              }`}
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span>חיבור באמצעות מפתח API</span>
              {(connectionType === 'apiKey' || !!system.apiKey) && (
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowConnectionConfig(!showConnectionConfig)}
            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition-colors cursor-pointer self-end sm:self-auto"
          >
            <span>{showConnectionConfig ? 'הסתר הגדרות חיבור' : 'ערוך פרטי חיבור וסיסמה'}</span>
            {showConnectionConfig ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showConnectionConfig && (
          <div className="pt-3 border-t border-slate-800/80 space-y-4 animate-in fade-in">
            {/* Mode Specific Inputs */}
            {connectionType === 'password' ? (
              <div className="bg-slate-950/70 p-4 rounded-xl border border-indigo-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
                    <Lock className="w-4 h-4 text-indigo-400" />
                    <span>הגדרות חיבור באמצעות סיסמה רגילה למערכת {system.sys}</span>
                  </div>
                  <span className="text-[10px] bg-indigo-500/10 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/20">
                    פעיל במערכת זו
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      סיסמת ניהול המערכת בימות המשיח:
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="סיסמת המערכת בימות המשיח"
                        className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-right pr-9 pl-9"
                      />
                      <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute left-3 top-2.5 text-slate-500 hover:text-slate-300 cursor-pointer"
                        title={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      הסיסמה המשמשת לניהול המערכת. אין צורך במפתח API.
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      כתובת שרת ה-Worker:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={currentWorkerUrl}
                      onChange={(e) => setCurrentWorkerUrl(e.target.value.trim())}
                      placeholder="https://yemot-smart2.pages.dev"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono text-left focus:outline-none focus:border-indigo-500"
                    />
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      ברירת מחדל: https://yemot-smart2.pages.dev
                    </span>
                  </div>
                </div>

                {/* Password Test Result Feedback */}
                {passwordTestResult && (
                  <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    passwordTestResult.ok
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                  }`}>
                    {passwordTestResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span className="font-medium">{passwordTestResult.message}</span>
                  </div>
                )}

                {/* Password Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={handleTestPasswordConnection}
                    disabled={testingPassword}
                    className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingPassword ? 'animate-spin' : ''}`} />
                    <span>{testingPassword ? 'בודק סיסמה מול ימות...' : 'בדוק חיבור באמצעות סיסמה עכשיו'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {authSavedFeedback && (
                      <span className="text-xs text-emerald-400 font-medium animate-in fade-in">
                        ✓ פרטי החיבור באמצעות סיסמה נשמרו!
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveAuthDetails('password')}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow transition-colors cursor-pointer"
                    >
                      שמור והפעל חיבור באמצעות סיסמה
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-950/70 p-4 rounded-xl border border-amber-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                    <Key className="w-4 h-4 text-amber-400" />
                    <span>הגדרות מפתח API ייעודי למערכת {system.sys}</span>
                  </div>
                  <span className="text-[10px] bg-amber-500/10 text-amber-300 px-2 py-0.5 rounded border border-amber-500/20 font-mono">
                    מצב מפתח API
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      מפתח API ייחודי למערכת {system.sys}:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={currentApiKey}
                      onChange={(e) => setCurrentApiKey(e.target.value.trim())}
                      placeholder="WU1BUElL.apik_Ae9a2aPgaB-iGpdB8OVigQ..."
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono text-left focus:outline-none focus:border-indigo-500"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      לכל מערכת יש מפתח נפרד. אם הוזן, הוא ישולב בקישור השלוחה במקום הסיסמה.
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      כתובת שרת ה-Worker:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={currentWorkerUrl}
                      onChange={(e) => setCurrentWorkerUrl(e.target.value.trim())}
                      placeholder="https://yemot-smart2.pages.dev"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono text-left focus:outline-none focus:border-indigo-500"
                    />
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      ברירת מחדל: https://yemot-smart2.pages.dev
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      setConnectionType('password');
                      handleSaveAuthDetails('password');
                    }}
                    className="text-xs text-slate-400 hover:text-indigo-300 underline cursor-pointer"
                  >
                    עבור חזרה לחיבור באמצעות סיסמה רגילה (ללא מפתח)
                  </button>

                  <div className="flex items-center gap-2">
                    {authSavedFeedback && (
                      <span className="text-xs text-emerald-400 font-medium animate-in fade-in">
                        ✓ מפתח API נשמר לצמיתות! בכניסות הבאות יש להזין מספר מערכת וסיסמה בלבד.
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveAuthDetails('apiKey')}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow transition-colors cursor-pointer"
                    >
                      שמור מפתח API לכל הכניסות הבאות
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Fixed Cloudflare Worker Package Download Card */}
            <div className="bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-slate-900 border border-purple-500/40 rounded-xl p-4 mt-3 space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <h4 className="text-xs font-bold text-white">
                      קובץ מודל Cloudflare מעודכן (גרסה v25) - סנכרון מלא של חוקים, קולות ושלוחות יעד
                    </h4>
                    <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2 py-0.5 rounded-full font-mono font-bold">
                      Fixed v25
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    כולל את התיקון שמאפשר לקו הטלפוני לקרוא ישירות ובזמן אמת את כללי הסינון שהוגדרו באתר, את שלוחת היעד להודעות מאושרות (tgtOk), ואת כל שלוחות ההקלטה והארכיון.
                  </p>
                </div>
                <a
                  href="/assets/aistudio/yemot-smart-v24-fixed4_bdc6d6aa.zip"
                  download="yemot-smart-worker-v25-fixed.zip"
                  className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-purple-600/30 shrink-0 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>הורד קובץ zip מעודכן ל-Cloudflare</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Setup Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-slate-400">
            <Info className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>הזן כל מספר שלוחה שתרצה במערכת. שלוחה ריקה תדולג בהתקנה.</span>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-emerald-300 bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-700/40 cursor-pointer">
            <input
              type="checkbox"
              checked={installOnExisting}
              onChange={(e) => setInstallOnExisting(e.target.checked)}
              className="w-3.5 h-3.5 rounded bg-slate-950 border-emerald-500 text-emerald-600 focus:ring-0"
            />
            <span>מאפשר התקנה ועדכון גם על שלוחות קיימות</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePopulateRecommended}
            className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Zap className="w-3 h-3 text-amber-300" />
            <span>מלא נתיבים מומלצים (1, 8, 2, 3...)</span>
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-300 text-[11px] transition-colors cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            <span>נקה את כל השלוחות</span>
          </button>
        </div>
      </div>

      {/* Installation Report Banner */}
      {installReport && (
        <div className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 text-xs text-slate-200 animate-in fade-in space-y-3">
          <div className="flex items-center gap-2 font-bold text-white text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>דו&quot;ח התקנת שלוחות במערכת ימות המשיח {system.sys}:</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
            <div className="bg-emerald-950/40 p-3 rounded-xl border border-emerald-700/40">
              <span className="block text-slate-400">נוצרו/עודכנו בהצלחה:</span>
              <span className="font-bold text-emerald-300 text-sm">{(installReport.made?.length || 0) + (installReport.had?.length || 0)}</span>
              <div className="text-[10px] text-emerald-200/80 mt-1 max-h-16 overflow-y-auto">
                {[...(installReport.made || []), ...(installReport.had || [])].map((s: string, i: number) => <div key={i}>✓ {s}</div>)}
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
              <span className="block text-slate-400">דולגו (לא הוגדרו):</span>
              <span className="font-bold text-slate-300 text-sm">{installReport.skipped?.length || 0}</span>
              <div className="text-[10px] text-slate-400 mt-1 max-h-16 overflow-y-auto">
                {installReport.skipped?.map((s: string, i: number) => <div key={i}>- {s}</div>) || 'אין'}
              </div>
            </div>

            <div className="bg-rose-950/40 p-3 rounded-xl border border-rose-700/40">
              <span className="block text-slate-400">שגיאות:</span>
              <span className="font-bold text-rose-300 text-sm">{installReport.bad?.length || 0}</span>
              <div className="text-[10px] text-rose-300 mt-1 max-h-16 overflow-y-auto">
                {installReport.bad?.map((s: string, i: number) => <div key={i}>✕ {s}</div>) || 'אין'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smart Rec Success Feedback */}
      {fixSuccessMsg && (
        <div className="bg-emerald-950/60 border border-emerald-500/50 rounded-2xl p-4 text-xs text-emerald-200 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-bold">{fixSuccessMsg}</span>
        </div>
      )}

      {/* Grid of the 6 Extensions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SETTING_DEFINITIONS.map((def) => {
          const rawVal = settings[def.key] ?? '';
          // Display empty string if unset or '0', so user can freely type or backspace
          const currentVal = rawVal === '0' ? '' : rawVal;
          const isUnset = !currentVal || currentVal.trim() === '';
          const status = statuses[def.key];

          return (
            <div
              key={def.key}
              className={`border rounded-2xl p-5 transition-all shadow-sm flex flex-col justify-between ${
                isUnset 
                  ? 'bg-slate-900/40 border-slate-800/80 opacity-90' 
                  : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{def.label}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      def.type === 'api' 
                        ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30' 
                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    }`}>
                      {def.badge}
                    </span>
                  </div>

                  {/* Status Indicator */}
                  {isUnset ? (
                    <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded">
                      לא הוגדרה (תדולג)
                    </span>
                  ) : status ? (
                    <div className="flex items-center gap-1.5 text-[11px]">
                      {status.exists ? (
                        <span className="flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>קיימת בימות</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-amber-400 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>טרם הותקנה</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-mono font-bold">
                      שלוחה {currentVal}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-slate-400 leading-relaxed mb-4 min-h-[36px]">
                  {def.description}
                </p>

                {/* Extension Path Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      מספר שלוחה במערכת (השאר ריק כדי לדלג):
                    </label>
                    {isUnset ? (
                      <button
                        type="button"
                        onClick={() => onChangeSetting(def.key, def.defaultPath)}
                        className="text-[10px] text-indigo-400 hover:text-indigo-300 font-medium transition-colors cursor-pointer"
                      >
                        הגדר לפי המלצה: {def.defaultPath}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onChangeSetting(def.key, '')}
                        className="text-[10px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        נקה שלוחה זו
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="relative">
                      <input
                        type="text"
                        dir="ltr"
                        value={currentVal}
                        placeholder={`הזן מספר שלוחה (למשל: ${def.defaultPath})`}
                        onChange={(e) => {
                          const sanitized = e.target.value.replace(/[^0-9/*]/g, '');
                          onChangeSetting(def.key, sanitized);
                        }}
                        className="w-full bg-slate-950 border border-slate-700 hover:border-slate-600 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-100 font-mono placeholder:text-slate-600 focus:outline-none transition-colors text-right"
                      />
                    </div>

                    {/* Helper action links below input */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      {def.type === 'api' ? (
                        <button
                          type="button"
                          onClick={() => setShowCodeModal(def.key as 'rec' | 'adm')}
                          title="הצג קובץ ext.ini להעתקה ידנית"
                          className="text-indigo-400 hover:text-indigo-300 font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <FileCode className="w-3.5 h-3.5" />
                          <span>הצג קובץ ext.ini</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500">השמעת קבצים (playfile)</span>
                      )}

                      {def.key === 'rec' && (
                        <span className="text-emerald-400 font-bold text-[11px] flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>מודל AI חכם בלבד</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Path Preview */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                <span>נתיב בימות המשיח {system.sys}:</span>
                <span className="font-mono text-indigo-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                  {isUnset ? 'לא מוגדרת (תדולג)' : `ivr2:/${currentVal.replace(/\*/g, '/')}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Manual ext.ini Modal */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-lg p-4 sm:p-6 space-y-4 shadow-2xl text-right my-auto max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white text-sm sm:text-base">
                  קובץ הגדרות ext.ini עבור {showCodeModal === 'rec' ? 'שלוחת הקלטת הודעות פורום' : 'שלוחת ניהול סינון פורום'}
                </h3>
              </div>
              <button
                onClick={() => setShowCodeModal(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 flex-1">
              <p className="text-xs text-slate-400 leading-relaxed">
                תוכן קובץ <code className="text-indigo-300 font-mono">ext.ini</code> עבור מערכת <strong className="text-white font-mono">{system.sys}</strong>:
              </p>

              <div className="relative bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono text-xs text-emerald-400 text-left whitespace-pre overflow-x-auto" dir="ltr">
                {getExtIniCode(showCodeModal as 'rec' | 'adm')}
                <button
                  onClick={() => copyToClipboard(getExtIniCode(showCodeModal as 'rec' | 'adm'), 'modal-ini')}
                  className="absolute right-2 top-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-sans flex items-center gap-1 transition-colors border border-slate-700 cursor-pointer"
                >
                  {copiedKey === 'modal-ini' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'modal-ini' ? 'הועתק!' : 'העתק תוכן'}</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800 shrink-0">
              <button
                onClick={() => setShowCodeModal(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                סגור
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-lg p-4 sm:p-6 space-y-4 shadow-2xl text-right my-auto max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-white text-sm sm:text-base">
                  אישור התקנת שלוחות במערכת ימות המשיח {system.sys}
                </h3>
              </div>
              <button
                onClick={() => !installing && setShowConfirmModal(false)}
                disabled={installing}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1 overscroll-contain">
              <p className="text-xs text-slate-300 leading-relaxed">
                פעולה זו תתקין ותגדיר אוטומטית בימות המשיח <strong className="text-emerald-400">{getActiveExtensions().length}</strong> שלוחות שהוגדרו עבור מערכת <strong className="text-indigo-400 font-mono">{system.sys}</strong>:
              </p>

              {/* List of active extensions to install */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 sm:p-3 max-h-40 overflow-y-auto space-y-2">
                {getActiveExtensions().map((def) => {
                  const val = String(settings[def.key] || '').trim();
                  return (
                    <div key={def.key} className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-slate-900/80 border border-slate-800/80">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${def.type === 'api' ? 'bg-indigo-400' : 'bg-emerald-400'}`} />
                        <span className="text-slate-200 font-medium">{def.label}</span>
                        <span className="text-[10px] text-slate-500 font-mono">({def.type === 'api' ? 'API' : 'השמעת קבצים'})</span>
                      </div>
                      <span className="font-mono text-emerald-400 font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800" dir="ltr">
                        ivr2:/{val}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={installOnExisting}
                    onChange={(e) => setInstallOnExisting(e.target.checked)}
                    disabled={installing}
                    className="w-4 h-4 rounded bg-slate-950 border-emerald-500 text-emerald-600 focus:ring-0"
                  />
                  <span className="text-slate-200 font-medium text-[11px] sm:text-xs">
                    התקן ועדכן גם אם השלוחה כבר קיימת בימות המשיח (מומלץ)
                  </span>
                </label>

                <div className="p-2.5 rounded-xl bg-indigo-950/30 border border-indigo-500/20 text-[11px] text-slate-400 flex items-start gap-2">
                  <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <span>
                      ההתקנה תעדכן את קבצי <code className="text-indigo-300 font-mono">ext.ini</code> בשלוחות ה-API עם כתובת השרת
                      {system.apiKey ? ' ומפתח ה-API המוגדר.' : ' ואימות הסיסמה הרגילה.'}
                    </span>
                  </div>
                </div>

                {installError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{installError}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={installing}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={executeInstallExtensions}
                disabled={installing}
                className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {installing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>מתקין בימות המשיח...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>אישור והתקנה עכשיו</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};


