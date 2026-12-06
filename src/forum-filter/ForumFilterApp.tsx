import React, { useState, useEffect } from 'react';
import { 
  Phone, 
  Lock, 
  Key,
  Globe,
  ChevronDown,
  ChevronUp,
  Sparkles, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  RefreshCw, 
  Layers, 
  Sliders, 
  Volume2, 
  FileCode, 
  FolderTree, 
  Info,
  LogOut,
  Save,
  ArrowLeft,
  Server,
  Trash2,
  Share2,
  ShieldAlert,
  CreditCard
} from 'lucide-react';
import { 
  SystemData, 
  ExtensionSettings, 
  SystemVoices, 
  FilterRule, 
  RejectedItem,
  PhonePermission,
  ExtensionPermissionConfig,
  VoiceRole,
  VoiceConfig
} from './types';
import { 
  DEFAULT_EXTENSION_SETTINGS, 
  DEFAULT_SYSTEM_VOICES, 
  INITIAL_FILTER_RULES,
  DEFAULT_WORKER_URL,
  INITIAL_PHONE_PERMISSIONS,
  DEFAULT_EXTENSION_PERMISSION_CONFIG
} from './constants';
import { ForumLogo } from './components/ForumLogo';
import { Header } from './components/Header';
import { LoginModal } from './components/LoginModal';
import { ConnectionTestModal } from './components/ConnectionTestModal';
import { PermissionsAuthModal } from './components/PermissionsAuthModal';
import { PaymentModal } from './components/PaymentModal';
import { ExtensionsTab } from './components/tabs/ExtensionsTab';
import { VoicesTab } from './components/tabs/VoicesTab';
import { FilterRulesTab } from './components/tabs/FilterRulesTab';
import { SmartExtensionInfoTab } from './components/tabs/SmartExtensionInfoTab';
import { PermissionsTab } from './components/tabs/PermissionsTab';

export interface ForumFilterAppProps {
  embedded?: boolean;
  initialSys?: string;
  initialSecret?: string;
  initialAdminExt?: string;
}

export default function App({
  embedded = false,
  initialSys = '',
  initialSecret = '',
  initialAdminExt = '',
}: ForumFilterAppProps = {}) {
  const [system, setSystem] = useState<SystemData | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isConnectionTestOpen, setIsConnectionTestOpen] = useState(false);
  const [isPermissionsAuthOpen, setIsPermissionsAuthOpen] = useState(false);
  const [isPermissionsUnlocked, setIsPermissionsUnlocked] = useState(false);
  const [shareToast, setShareToast] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Active Navigation Tab with persistence
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      return localStorage.getItem('yemot_active_tab') || 'extensions';
    } catch {
      return 'extensions';
    }
  });

  const changeTab = (tab: string) => {
    setActiveTab(tab);
    try {
      localStorage.setItem('yemot_active_tab', tab);
    } catch {}
  };

  // Application Data States
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_EXTENSION_SETTINGS);
  const [voices, setVoices] = useState<SystemVoices>(DEFAULT_SYSTEM_VOICES);
  const [rules, setRules] = useState<FilterRule[]>(INITIAL_FILTER_RULES);
  const [rejectedItems, setRejectedItems] = useState<RejectedItem[]>([]);
  const [permissions, setPermissions] = useState<PhonePermission[]>(INITIAL_PHONE_PERMISSIONS);
  const [permissionConfig, setPermissionConfig] = useState<ExtensionPermissionConfig>(DEFAULT_EXTENSION_PERMISSION_CONFIG);

  // Changes & Save tracking
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusNotification, setStatusNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Login form state for the full-screen gate
  const [loginSys, setLoginSys] = useState('');
  const [loginSecret, setLoginSecret] = useState('');
  const [loginApiKey, setLoginApiKey] = useState('');
  const [loginWorkerUrl, setLoginWorkerUrl] = useState(DEFAULT_WORKER_URL);
  const [showLoginAdvanced, setShowLoginAdvanced] = useState(false);

  // System authorization & trial status
  const [systemStatus, setSystemStatus] = useState<{
    isAuthorized: boolean;
    validity: string;
    daysRemaining?: number;
    isTrial?: boolean;
    trialClaimed?: boolean;
    trialExpiresAt?: number;
    isOwner?: boolean;
    hasApiKey?: boolean;
  } | null>(null);
  const [isClaimingTrial, setIsClaimingTrial] = useState(false);

  const fetchSystemStatus = async (sysToCheck?: string) => {
    const targetSys = sysToCheck || system?.sys;
    if (!targetSys) return;
    try {
      const res = await fetch(`/api/system/status?sys=${encodeURIComponent(targetSys)}`);
      const data = await res.json();
      if (data.ok) {
        setSystemStatus(data);
      }
    } catch (e) {
      console.warn('Could not fetch system status:', e);
    }
  };

  const handleClaimTrial = async () => {
    if (!system) return;
    setIsClaimingTrial(true);
    try {
      const res = await fetch('/api/system/claim-trial', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: system.sys, secret: system.pw }),
      });
      const data = await res.json();
      if (data.ok) {
        showNotification(data.message || 'יום ניסיון חינם (24 שעות) הופעל בהצלחה!');
        await fetchSystemStatus(system.sys);
      } else {
        showNotification(data.error || 'שגיאה בהפעלת יום ניסיון', 'error');
      }
    } catch (err: any) {
      showNotification('שגיאת תקשורת: ' + err.message, 'error');
    } finally {
      setIsClaimingTrial(false);
    }
  };

  // When embedded inside the unified Yemot AI portal, automatically authenticate using the active session
  useEffect(() => {
    const cleanSys = String(initialSys || '').trim().replace(/\D/g, '');
    const cleanSec = String(initialSecret || '').trim();
    if (cleanSys && cleanSec && (!system || system.sys !== cleanSys)) {
      loginWithCredentials(cleanSys, cleanSec);
      return;
    }
    if (!embedded) {
      try {
        localStorage.removeItem('yemot_active_session');
      } catch {}
      setSystem(null);
    }
  }, [embedded, initialSys, initialSecret]);

  useEffect(() => {
    if (initialAdminExt && system && !settings.adm) {
      setSettings((prev) => ({ ...prev, adm: initialAdminExt }));
    }
  }, [initialAdminExt, system]);


  const handleShareLink = () => {
    const url = window.location.origin.includes('localhost')
      ? 'https://ais-pre-hsifrefx4pjc6z7f5t6bhd-86322311923.europe-west2.run.app'
      : window.location.origin;

    if (navigator.share) {
      navigator.share({
        title: 'שלוחה חכמה - ימות המשיח',
        text: 'מערכת ניהול שלוחות וסינון AI לימות המשיח',
        url,
      }).catch(() => {
        navigator.clipboard.writeText(url);
        setShareToast(true);
        setTimeout(() => setShareToast(false), 3000);
      });
    } else {
      navigator.clipboard.writeText(url);
      setShareToast(true);
      setTimeout(() => setShareToast(false), 3000);
    }
  };

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setStatusNotification({ message, type });
    setTimeout(() => setStatusNotification(null), 4000);
  };

  // Perform login and fetch data from Yemot
  const loginWithCredentials = async (
    sys: string, 
    secret: string, 
    apiKey?: string, 
    workerUrl?: string, 
    saveSession = true
  ): Promise<boolean> => {
    setIsLoggingIn(true);
    setLoginError(null);

    try {
      const authRes = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys, secret, apiKey: apiKey || undefined }),
      });

      const authData = await authRes.json();

      if (!authRes.ok || !authData.ok) {
        setLoginError(authData.error || 'פרטי ההתחברות שגויים בימות המשיח');
        setIsLoggingIn(false);
        return false;
      }

      // Fetch system configuration
      const configRes = await fetch(
        `/api/config?sys=${encodeURIComponent(sys)}&secret=${encodeURIComponent(secret)}&apiKey=${encodeURIComponent(apiKey || '')}`
      );
      const configData = await configRes.json();

      // Ensure each system's settings and data are strictly isolated
      let sysSettings = configData?.data?.s || DEFAULT_EXTENSION_SETTINGS;
      let sysVoices = configData?.data?.v || DEFAULT_SYSTEM_VOICES;
      let sysRules = configData?.data?.rules || INITIAL_FILTER_RULES;

      const hasRemoteSettings = configData?.data?.s && Object.values(configData.data.s).some((v: any) => v && v !== '0');
      if (!hasRemoteSettings) {
        try {
          const cached = localStorage.getItem(`yemot_sys_data_${sys}`);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed.s) sysSettings = parsed.s;
            if (parsed.v) sysVoices = parsed.v;
            if (parsed.rules) sysRules = parsed.rules;
          }
        } catch {}
      }

      const newSystemData: SystemData = {
        sys,
        pw: secret,
        apiKey: configData?.data?.apiKey || apiKey?.trim() || undefined,
        workerUrl: workerUrl?.trim() || DEFAULT_WORKER_URL,
        s: sysSettings,
        v: sysVoices,
        isDemo: authData.isDemo,
      };

      setSystem(newSystemData);
      setSettings(newSystemData.s);
      setVoices(newSystemData.v);
      setRules(sysRules);
      setRejectedItems(configData?.data?.rej || []);
      setHasUnsavedChanges(false);

      // Load isolated permissions for this system
      try {
        const cachedPerms = localStorage.getItem(`yemot_perms_${sys}`);
        if (cachedPerms) {
          const parsedPerms = JSON.parse(cachedPerms);
          if (Array.isArray(parsedPerms.permissions)) setPermissions(parsedPerms.permissions);
          if (parsedPerms.permissionConfig) setPermissionConfig(parsedPerms.permissionConfig);
        } else {
          setPermissions(INITIAL_PHONE_PERMISSIONS);
          setPermissionConfig(DEFAULT_EXTENSION_PERMISSION_CONFIG);
        }
      } catch {
        setPermissions(INITIAL_PHONE_PERMISSIONS);
        setPermissionConfig(DEFAULT_EXTENSION_PERMISSION_CONFIG);
      }

      // We do NOT save persistent session to localStorage so that every page refresh/link visit starts fresh
      try {
        localStorage.removeItem('yemot_active_session');
      } catch {}

      showNotification(`התחברת בהצלחה למערכת ${sys}`);
      fetchSystemStatus(sys);
      setIsLoggingIn(false);
      return true;
    } catch (err: any) {
      setLoginError('שגיאת תקשורת עם השרת: ' + err.message);
      setIsLoggingIn(false);
      return false;
    }
  };

  const handleUpdateSystemAuth = (apiKey?: string, workerUrl?: string, password?: string) => {
    if (!system) return;
    const updatedSystem: SystemData = {
      ...system,
      pw: password !== undefined ? password.trim() : system.pw,
      apiKey: apiKey !== undefined ? (apiKey.trim() || undefined) : system.apiKey,
      workerUrl: workerUrl?.trim() || DEFAULT_WORKER_URL,
    };
    setSystem(updatedSystem);
    showNotification('הגדרות החיבור והסיסמה של המערכת עודכנו בהצלחה');
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('yemot_active_session');
      localStorage.removeItem('yemot_active_tab');
    } catch {}
    
    // Complete reset of state to ensure 100% isolation between lines
    setSystem(null);
    setSettings(DEFAULT_EXTENSION_SETTINGS);
    setVoices(DEFAULT_SYSTEM_VOICES);
    setRules(INITIAL_FILTER_RULES);
    setRejectedItems([]);
    setPermissions(INITIAL_PHONE_PERMISSIONS);
    setPermissionConfig(DEFAULT_EXTENSION_PERMISSION_CONFIG);
    setHasUnsavedChanges(false);
    setIsPermissionsUnlocked(false);
    setSystemStatus(null);
    setLoginSys('');
    setLoginSecret('');
    setLoginApiKey('');
    setLoginError(null);
    setActiveTab('extensions');
    showNotification('התנתקת בהצלחה! כעת ניתן להזין מספר מערכת וסיסמה להתחברות לקו אחר.');
  };

  // Open Permissions with Authentication Gate
  const handleOpenPermissions = () => {
    if (isPermissionsUnlocked) {
      changeTab('permissions');
    } else {
      setIsPermissionsAuthOpen(true);
    }
  };

  const handlePermissionsAuthSuccess = () => {
    setIsPermissionsUnlocked(true);
    changeTab('permissions');
    showNotification('הגישה לממשק מנהל ראשי אומתה בהצלחה!');
  };

  const handlePermissionsLock = () => {
    setIsPermissionsUnlocked(false);
    changeTab('extensions');
    showNotification('מסך ניהול ההרשאות ננעל בהצלחה');
  };

  // Refresh data from Yemot
  const handleRefresh = async () => {
    if (!system) return;
    setIsRefreshing(true);
    try {
      const res = await fetch(
        `/api/config?sys=${encodeURIComponent(system.sys)}&secret=${encodeURIComponent(system.pw || 'demo')}&apiKey=${encodeURIComponent(system.apiKey || '')}`
      );
      const data = await res.json();
      if (data.ok && data.data) {
        setSettings(data.data.s || DEFAULT_EXTENSION_SETTINGS);
        setVoices(data.data.v || DEFAULT_SYSTEM_VOICES);
        setRules(data.data.rules || []);
        setRejectedItems(data.data.rej || []);
        setHasUnsavedChanges(false);

        // Also refresh permissions if available
        try {
          const permRes = await fetch(`/api/permissions?sys=${encodeURIComponent(system.sys)}`);
          const permData = await permRes.json();
          if (permData.ok && Array.isArray(permData.permissions)) {
            setPermissions(permData.permissions);
            if (permData.config) setPermissionConfig(permData.config);
          }
        } catch {}

        fetchSystemStatus(system.sys);
        showNotification('הנתונים רועננו בהצלחה מימות המשיח');
      }
    } catch {
      showNotification('שגיאה ברענון הנתונים', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Save all changes to Yemot
  const handleSaveAll = async () => {
    if (!system) return;
    setIsSaving(true);

    try {
      const saveSetupRes = await fetch('/api/config/save-setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          s: settings,
          v: voices,
        }),
      });

      const saveRulesRes = await fetch('/api/config/save-rules', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          rules,
        }),
      });

      // Save permissions as well
      fetch('/api/permissions/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          permissions,
          config: permissionConfig,
        }),
      }).catch(() => {});

      const setupData = await saveSetupRes.json();
      const rulesData = await saveRulesRes.json();

      if (setupData.ok && rulesData.ok) {
        setHasUnsavedChanges(false);
        try {
          localStorage.setItem(`yemot_sys_data_${system.sys}`, JSON.stringify({
            s: settings,
            v: voices,
            rules: rules,
          }));
          localStorage.setItem(`yemot_perms_${system.sys}`, JSON.stringify({
            permissions,
            permissionConfig,
          }));
        } catch {}
        showNotification(`כל ההגדרות וההרשאות נשמרו בהצלחה במערכת ${system.sys}!`);
      } else {
        showNotification(setupData.error || rulesData.error || 'חלק מההגדרות לא נשמרו', 'error');
      }
    } catch (err: any) {
      showNotification('שגיאה בשמירת ההגדרות: ' + err.message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangeSetting = (key: keyof ExtensionSettings, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setHasUnsavedChanges(true);
  };

  const handleChangeVoice = (role: VoiceRole, config: VoiceConfig) => {
    setVoices((prev) => ({ ...prev, [role]: config }));
    setHasUnsavedChanges(true);
  };

  const handleAddRule = (rule: FilterRule) => {
    setRules((prev) => [...prev, rule]);
    setHasUnsavedChanges(true);
  };

  const handleUpdateRule = (index: number, rule: FilterRule) => {
    setRules((prev) => {
      const next = [...prev];
      next[index] = rule;
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleDeleteRule = (index: number) => {
    const target = rules[index];
    if (target?.id && system) {
      fetch('/api/config/delete-rule', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          ruleId: target.id,
        }),
      }).catch(() => {});
    }
    setRules((prev) => prev.filter((_, i) => i !== index));
    setHasUnsavedChanges(true);
  };

  const handleResetRules = () => {
    setRules([]);
    setHasUnsavedChanges(true);
  };

  const handleApproveRejected = async (item: RejectedItem): Promise<boolean> => {
    if (!system) return false;
    try {
      const res = await fetch('/api/rejected/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          id: item.id,
          filePath: item.f,
          transcript: item.x,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setRejectedItems((prev) => prev.filter((r) => r.id !== item.id));
        showNotification(data.message || 'ההודעה אושרה בהצלחה');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteRejected = async (item: RejectedItem): Promise<boolean> => {
    if (!system) return false;
    try {
      const res = await fetch('/api/rejected/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          id: item.id,
          filePath: item.f,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setRejectedItems((prev) => prev.filter((r) => r.id !== item.id));
        showNotification('ההודעה נמחקה');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Full Screen Login Gate (When not logged in)
  if (!system) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden" dir="rtl">
        
        {/* Glow ambient backgrounds */}
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-3xl p-8 shadow-2xl backdrop-blur-xl relative z-10 text-right space-y-6">
          
          {/* Forum Logo Emblem & Title */}
          <div className="flex flex-col items-center text-center space-y-3">
            <ForumLogo size="xl" showText={false} />
            <div>
              <h1 className="text-2xl font-black text-white tracking-wide">
                שלוחת ניהול פורומים
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                פורטל ניהול שלוחות, קולות והגדרות סינון בימות המשיח
              </p>
            </div>

            {/* Multi-System Isolation & Fresh Connection Assurance Badge */}
            <div className="p-3 bg-indigo-950/40 border border-indigo-500/30 rounded-2xl text-[11px] text-slate-300 leading-relaxed text-center space-y-1 w-full">
              <span className="font-bold text-indigo-300 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>בידוד מוחלט בין קווים ומערכות שונות</span>
              </span>
              <p className="text-slate-400 text-[10.5px]">
                כל כניסה לקישור פותחת חיבור מאובטח חדש לקו המבוקש. כל מערכת מנוהלת בנפרד לחלוטין מול שרתי ימות המשיח ללא כל התנגשות.
              </p>
            </div>
          </div>

          {/* Login Error Notification */}
          {loginError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{loginError}</span>
            </div>
          )}

          {/* Mandatory Login Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (loginSys.trim()) {
                loginWithCredentials(
                  loginSys.trim(), 
                  loginSecret.trim(), 
                  loginApiKey.trim() || undefined, 
                  loginWorkerUrl.trim() || DEFAULT_WORKER_URL
                );
              }
            }}
            className="space-y-4"
            autoComplete="off"
          >
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                מספר מערכת ימות המשיח:
              </label>
              <div className="relative">
                <input
                  type="text"
                  dir="ltr"
                  placeholder="הזן מספר מערכת"
                  required
                  autoComplete="off"
                  value={loginSys}
                  onChange={(e) => setLoginSys(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors text-right pl-10 font-mono"
                />
                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                מספר הטלפון של מערכת ימות המשיח שלך
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                סיסמת ניהול המערכת:
              </label>
              <div className="relative">
                <input
                  type="password"
                  dir="ltr"
                  placeholder="הזן סיסמה"
                  required
                  autoComplete="new-password"
                  value={loginSecret}
                  onChange={(e) => setLoginSecret(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors text-right pl-10"
                />
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                הסיסמה המשמשת לניהול המערכת באתר ימות המשיח (לא חייבים מפתח API)
              </span>
            </div>

            {/* Toggle Advanced Option: API Key & Worker URL */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowLoginAdvanced(!showLoginAdvanced)}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition-colors"
              >
                <span>{showLoginAdvanced ? 'הסתר מפתח API ושרת' : 'אפשרויות נוספות (מפתח API ייעודי למערכת / שרת)'}</span>
                {showLoginAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showLoginAdvanced && (
              <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3 animate-in fade-in">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    מפתח API של המערכת בימות (אופציונלי):
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="WU1BUElL.apik_..."
                      value={loginApiKey}
                      onChange={(e) => setLoginApiKey(e.target.value.trim())}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-left pl-8"
                    />
                    <Key className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    לכל מערכת יש מפתח אחר. אם ריק - המערכת תתחבר ישירות עם הסיסמה הרגילה.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    כתובת שרת ה-Worker:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      dir="ltr"
                      value={loginWorkerUrl}
                      onChange={(e) => setLoginWorkerUrl(e.target.value.trim())}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 text-left pl-8"
                    />
                    <Globe className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
                  </div>
                </div>
              </div>
            )}

            <div className="pt-3">
              <button
                type="submit"
                disabled={isLoggingIn || !loginSys}
                className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:opacity-50 text-white font-bold rounded-xl text-sm shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>מתחבר ומאמת מול ימות המשיח...</span>
                  </>
                ) : (
                  <>
                    <span>כניסה וחיבור באמצעות סיסמה</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              מאובטח ישירות מול שרתי ימות המשיח (call2all).
            </p>
            <button
              type="button"
              onClick={handleShareLink}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1.5 cursor-pointer transition-colors px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 rounded-xl"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>שיתוף קישור לדפדפן</span>
            </button>
          </div>

        </div>

        {/* Floating Share Link Toast */}
        {shareToast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-2xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>הקישור הועתק בהצלחה! ניתן לפתוח ולהשתמש בכל דפדפן (בטלפון או במחשב)</span>
          </div>
        )}
      </div>
    );
  }

  // Authenticated Dashboard Layout
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col" dir="rtl">
      
      {/* Top Header */}
      <Header
        system={system}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        onSave={handleSaveAll}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        activeTab={activeTab}
        setActiveTab={changeTab}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        onOpenConnectionTest={() => setIsConnectionTestOpen(true)}
        onOpenPermissions={handleOpenPermissions}
        isPermissionsUnlocked={isPermissionsUnlocked}
        onShareLink={handleShareLink}
      />

      {/* Toast Notification */}
      {statusNotification && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-2 ${
            statusNotification.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          {statusNotification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusNotification.message}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* System Authorization & 1-Day Trial Banner (For lines without an active trial or subscription) */}
        {system && systemStatus && !systemStatus.isOwner && !systemStatus.isAuthorized && !systemStatus.hasApiKey && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>מערכת {system.sys} אינה מורשית עדיין במודל ה-AI</span>
                  <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-full font-bold">
                    נדרש מנוי או אישור
                  </span>
                </h4>
                <p className="text-xs text-amber-300/80 mt-0.5">
                  {systemStatus.trialClaimed 
                    ? 'תקופת הניסיון החינם נוצלה או הסתיימה. ניתן להפעיל מנוי מיידי באפליקציה (הפעלה אוטומטית) או לפנות למנהל המערכת.' 
                    : 'כל מערכת מתחברת ללא הרשאה עד להפעלת מנוי או אישור. ניתן להתחיל עם יום ניסיון חינם (24 שעות) או להפעיל מנוי מלא.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
              {!systemStatus.trialClaimed && (
                <button
                  type="button"
                  onClick={handleClaimTrial}
                  disabled={isClaimingTrial}
                  className="flex-1 md:flex-none px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isClaimingTrial ? 'מפעיל יום ניסיון...' : 'קבל יום ניסיון חינם (24 שעות)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(true)}
                className="flex-1 md:flex-none px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
              >
                <CreditCard className="w-4 h-4 text-emerald-200" />
                <span>הפעל מנוי (פייבוקס / תשלום)</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Free Trial Notice */}
        {system && systemStatus && !systemStatus.isOwner && !systemStatus.hasApiKey && systemStatus.isTrial && systemStatus.isAuthorized && (
          <div className="mb-6 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 to-indigo-500/15 border border-amber-500/30 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs">
                <strong>מצב יום ניסיון חינם פעיל:</strong> {systemStatus.validity} (מורשה לשלוחות ולסינון).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono bg-slate-900/80 px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300">
                ניסיון 24 שעות
              </span>
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(true)}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>הסדר מנוי חודשי/שנתי</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 1: Extension Paths & 1-Click Installation */}
        {activeTab === 'extensions' && (
          <ExtensionsTab
            key={system.sys}
            system={system}
            settings={settings}
            onChangeSetting={handleChangeSetting}
            onUpdateSystemAuth={handleUpdateSystemAuth}
            onSave={handleSaveAll}
            isSaving={isSaving}
            onOpenConnectionTest={() => setIsConnectionTestOpen(true)}
          />
        )}

        {/* Tab 2: Voices, TTS & System Messages */}
        {activeTab === 'voices' && (
          <VoicesTab
            key={system.sys}
            voices={voices}
            sysMsg={settings.sysMsg}
            onChangeVoice={handleChangeVoice}
            onChangeSysMsg={(num) => handleChangeSetting('sysMsg', num)}
            onChangeAllowedEngineMode={(mode) => {
              setVoices(prev => ({ ...prev, allowedEngineMode: mode }));
              setHasUnsavedChanges(true);
            }}
            onSave={handleSaveAll}
            isSaving={isSaving}
          />
        )}

        {/* Tab 3: Filter Rules & AI Moderator */}
        {activeTab === 'filter' && (
          <FilterRulesTab
            key={system.sys}
            system={system}
            rules={rules}
            rejectedItems={rejectedItems}
            onAddRule={handleAddRule}
            onUpdateRule={handleUpdateRule}
            onDeleteRule={handleDeleteRule}
            onResetRules={handleResetRules}
            onApproveRejected={handleApproveRejected}
            onDeleteRejected={handleDeleteRejected}
            onSave={handleSaveAll}
            isSaving={isSaving}
          />
        )}

        {/* Tab 4: Smart Extension Quick Overview & ext.ini Templates */}
        {activeTab === 'info' && (
          <SmartExtensionInfoTab
            key={system.sys}
            system={system}
          />
        )}

        {/* Tab 5: Phone Permissions & Extension Security */}
        {activeTab === 'permissions' && (
          <PermissionsTab
            key={system.sys}
            system={system}
            settings={settings}
            permissions={permissions}
            permissionConfig={permissionConfig}
            onChangePermissions={(newPerms) => {
              setPermissions(newPerms);
              setHasUnsavedChanges(true);
            }}
            onChangePermissionConfig={(newCfg) => {
              setPermissionConfig(newCfg);
              setHasUnsavedChanges(true);
            }}
            onLock={handlePermissionsLock}
            onSave={handleSaveAll}
            isSaving={isSaving}
            onUpdateSystemApiKey={(newKey) => {
              setSystem(prev => prev ? { ...prev, apiKey: newKey } : null);
              try {
                const sessionRaw = localStorage.getItem('yemot_active_session');
                if (sessionRaw) {
                  const sess = JSON.parse(sessionRaw);
                  sess.apiKey = newKey;
                  localStorage.setItem('yemot_active_session', JSON.stringify(sess));
                }
              } catch {}
            }}
          />
        )}

      </main>

      {/* Login Switcher Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLogin={loginWithCredentials}
        isLoading={isLoggingIn}
        error={loginError}
      />

      {/* Connection Test Modal */}
      <ConnectionTestModal
        isOpen={isConnectionTestOpen}
        onClose={() => setIsConnectionTestOpen(false)}
        system={system}
      />

      {/* Permissions Auth Security Modal */}
      <PermissionsAuthModal
        isOpen={isPermissionsAuthOpen}
        onClose={() => setIsPermissionsAuthOpen(false)}
        onSuccess={handlePermissionsAuthSuccess}
      />

      {/* Customer Payment & Auto Authorization Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        sys={system.sys}
        secret={system.pw || ''}
        onPaymentSuccess={({ daysAdded, validity }) => {
          setStatusNotification({
            type: 'success',
            message: `התשלום בוצע בהצלחה! מערכת ${system.sys} הופעלה ואושרה אוטומטית ל-${daysAdded} ימים (${validity})!`,
          });
          setTimeout(() => setStatusNotification(null), 8000);
          fetchSystemStatus();
        }}
      />

      {/* Bottom Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>שלוחת ניהול פורומים בימות המשיח</span>
          <div className="flex items-center gap-3">
            <span>מערכת פעילה: <strong className="text-slate-300 font-mono">{system.sys}</strong></span>
            <span className="text-slate-800">•</span>
            <button
              onClick={handleOpenPermissions}
              className="text-[11px] text-slate-600 hover:text-slate-400 flex items-center gap-1 transition-colors cursor-pointer"
              title="כניסת מנהל ראשי"
            >
              <Lock className="w-3 h-3 text-slate-600" />
              <span>מנהל ראשי</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Share Link Toast */}
      {shareToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-2xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>הקישור הועתק בהצלחה! ניתן לפתוח ולהשתמש בכל דפדפן (בטלפון או במחשב)</span>
        </div>
      )}

    </div>
  );
}


