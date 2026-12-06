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
  initialData?: {
    s?: Partial<ExtensionSettings>;
    v?: Partial<SystemVoices>;
    rules?: FilterRule[];
    rej?: RejectedItem[];
    hasAiAccess?: boolean;
    creditsExempt?: boolean;
  } | null;
  initialUnifiedCredits?: {
    retailCreditsBalance?: number;
    creditsExempt?: boolean;
    hasActiveAiKey?: boolean;
    totalRequests?: number;
    userCustomBalanceIls?: number;
    hasUserSetBalance?: boolean;
  } | null;
  onNavigateCredits?: () => void;
  onNotify?: (type: 'success' | 'error', text: string) => void;
  onSyncStatus?: () => Promise<void>;
}

export default function App({
  embedded = false,
  initialSys = '',
  initialSecret = '',
  initialAdminExt = '',
  initialData = null,
  initialUnifiedCredits = null,
  onNavigateCredits,
  onNotify,
  onSyncStatus,
}: ForumFilterAppProps = {}) {
  const cleanInitialSys = String(initialSys || '').trim().replace(/\D/g, '');
  const cleanInitialSec = String(initialSecret || '').trim();
  const canBootstrapSync = Boolean(embedded && cleanInitialSys && cleanInitialSec);

  const [system, setSystem] = useState<SystemData | null>(() => {
    if (!canBootstrapSync) return null;
    const mergedS: ExtensionSettings = {
      ...DEFAULT_EXTENSION_SETTINGS,
      ...(initialData?.s || {}),
      adm: initialData?.s?.adm || initialAdminExt || DEFAULT_EXTENSION_SETTINGS.adm,
    };
    const mergedV: SystemVoices = {
      ...DEFAULT_SYSTEM_VOICES,
      ...(initialData?.v || {}),
    } as SystemVoices;
    return {
      sys: cleanInitialSys,
      pw: cleanInitialSec,
      workerUrl: DEFAULT_WORKER_URL,
      s: mergedS,
      v: mergedV,
      isDemo: false,
    };
  });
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
  const [settings, setSettings] = useState<ExtensionSettings>(() => ({
    ...DEFAULT_EXTENSION_SETTINGS,
    ...(initialData?.s || {}),
    adm: initialData?.s?.adm || initialAdminExt || DEFAULT_EXTENSION_SETTINGS.adm,
  }));
  const [voices, setVoices] = useState<SystemVoices>(
    () =>
      ({
        ...DEFAULT_SYSTEM_VOICES,
        ...(initialData?.v || {}),
      } as SystemVoices)
  );
  const [rules, setRules] = useState<FilterRule[]>(() =>
    Array.isArray(initialData?.rules) && initialData.rules.length > 0
      ? initialData.rules
      : INITIAL_FILTER_RULES
  );
  const [rejectedItems, setRejectedItems] = useState<RejectedItem[]>(() =>
    Array.isArray(initialData?.rej) ? initialData.rej : []
  );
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

  // System authorization & unified credits status
  const [systemStatus, setSystemStatus] = useState<{
    isAuthorized: boolean;
    validity: string;
    daysRemaining?: number;
    isOwner?: boolean;
    hasApiKey?: boolean;
    creditsRequired?: boolean;
    creditsExempt?: boolean;
    hasSufficientCredits?: boolean;
    retailCreditsBalance?: number;
    unifiedCredits?: {
      totalRequests?: number;
      chatRequests?: number;
      forumRequests?: number;
      ttsSttRequests?: number;
      retailCreditsBalance?: number;
      creditsExempt?: boolean;
      estimatedCostIls?: number;
      userCustomBalanceIls?: number;
      hasUserSetBalance?: boolean;
    };
  } | null>(() => {
    if (!canBootstrapSync) return null;
    const exempt = Boolean(initialData?.creditsExempt || initialUnifiedCredits?.creditsExempt);
    const bal = initialUnifiedCredits?.retailCreditsBalance ?? 0;
    const hasCreds = exempt || bal >= 1;
    return {
      isAuthorized: true,
      creditsRequired: !exempt,
      creditsExempt: exempt,
      hasSufficientCredits: hasCreds,
      retailCreditsBalance: bal,
      hasApiKey: Boolean(initialUnifiedCredits?.hasActiveAiKey),
      validity: exempt
        ? 'פטור מקרדיטים (מערכת בדיקה חופשית)'
        : hasCreds
        ? `פעיל על בסיס קרדיטים (${Math.round(bal)} קרדיטים)`
        : 'אזלו הקרדיטים — יש לטעון קרדיטים',
      unifiedCredits: initialUnifiedCredits || undefined,
    };
  });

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

  // When embedded inside the unified Yemot AI portal, populate instantly with zero wait and sync silently in background
  useEffect(() => {
    const cleanSys = String(initialSys || '').trim().replace(/\D/g, '');
    const cleanSec = String(initialSecret || '').trim();
    if (embedded && cleanSys && cleanSec) {
      let cancelled = false;
      const mergedS: ExtensionSettings = {
        ...DEFAULT_EXTENSION_SETTINGS,
        ...(initialData?.s || {}),
        adm: initialData?.s?.adm || initialAdminExt || DEFAULT_EXTENSION_SETTINGS.adm,
      };
      const mergedV: SystemVoices = {
        ...DEFAULT_SYSTEM_VOICES,
        ...(initialData?.v || {}),
      } as SystemVoices;
      setSystem((prev) =>
        prev && prev.sys === cleanSys
          ? prev
          : {
              sys: cleanSys,
              pw: cleanSec,
              workerUrl: DEFAULT_WORKER_URL,
              s: mergedS,
              v: mergedV,
              isDemo: false,
            }
      );
      if (initialData?.s) setSettings(mergedS);
      if (initialData?.v) setVoices(mergedV);
      if (Array.isArray(initialData?.rules) && initialData.rules.length > 0) setRules(initialData.rules);
      if (Array.isArray(initialData?.rej)) setRejectedItems(initialData.rej);

      // Background silent refresh (does NOT block UI or show loading spinner)
      Promise.all([
        fetch(`/api/config?sys=${encodeURIComponent(cleanSys)}&secret=${encodeURIComponent(cleanSec)}`)
          .then((r) => r.json())
          .catch(() => null),
        fetchSystemStatus(cleanSys),
      ]).then(([cfgRes]) => {
        if (cancelled || !cfgRes?.ok || !cfgRes?.data) return;
        const d = cfgRes.data;
        if (d.s) {
          setSettings((prev) => ({
            ...DEFAULT_EXTENSION_SETTINGS,
            ...(d.s || {}),
            adm: d.s.adm || prev.adm || initialAdminExt,
          }));
        }
        if (d.v) setVoices((prev) => ({ ...prev, ...d.v }));
        if (Array.isArray(d.rules) && d.rules.length > 0) setRules(d.rules);
        if (Array.isArray(d.rej)) setRejectedItems(d.rej);
        setSystem((prev) =>
          prev
            ? {
                ...prev,
                apiKey: d.apiKey || prev.apiKey,
                s: d.s ? { ...DEFAULT_EXTENSION_SETTINGS, ...d.s } : prev.s,
                v: d.v ? { ...prev.v, ...d.v } : prev.v,
              }
            : prev
        );
      });

      return () => {
        cancelled = true;
      };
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
    if (embedded && onNotify) {
      onNotify(type, message);
      return;
    }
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
        onSyncStatus?.().catch(() => {});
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
    if (embedded) {
      return (
        <div className="glass-card rounded-3xl p-8 text-center space-y-3" dir="rtl">
          <RefreshCw className="w-6 h-6 text-amber-400 animate-spin mx-auto" />
          <p className="text-sm font-bold text-white">טוען את מודל סינון וניהול הפורומים AI...</p>
          <p className="text-xs text-slate-400">מסתנכרן עם החיבור המאוחד של טלבוט · השלוחה החכמה.</p>
        </div>
      );
    }

    return (
      <div className="min-h-screen ambient-canvas flex flex-col items-center justify-center p-4 relative overflow-hidden" dir="rtl">
        <div className="w-full max-w-md glass-card rounded-3xl p-8 relative z-10 text-right space-y-6">
          
          {/* Forum Logo Emblem & Title */}
          <div className="flex flex-col items-center text-center space-y-3">
            <ForumLogo size="xl" showText={false} />
            <div>
              <h1 className="text-2xl font-black text-gold-gradient tracking-wide">
                מודל סינון וניהול פורומים AI
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                פורטל ניהול שלוחות, קולות וכללי סינון בימות המשיח
              </p>
            </div>

            {/* Multi-System Isolation & Fresh Connection Assurance Badge */}
            <div className="p-3 glass-subcard rounded-2xl text-[11px] text-slate-300 leading-relaxed text-center space-y-1 w-full">
              <span className="font-bold text-amber-300 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>בידוד מוחלט בין קווים ומערכות שונות</span>
              </span>
              <p className="text-slate-400 text-[10.5px]">
                כל מערכת מנוהלת בנפרד מול שרתי ימות המשיח, תוך סנכרון מלא עם מפתחות ויתרת הקרדיטים המאוחדת.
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
                  className="w-full glass-input rounded-xl px-4 py-3 text-sm text-right pl-10 font-mono"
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
                  className="w-full glass-input rounded-xl px-4 py-3 text-sm text-right pl-10"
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
                className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium transition-colors cursor-pointer"
              >
                <span>{showLoginAdvanced ? 'הסתר מפתח API ושרת' : 'אפשרויות נוספות (מפתח API ייעודי למערכת / שרת)'}</span>
                {showLoginAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showLoginAdvanced && (
              <div className="p-3.5 glass-subcard rounded-2xl space-y-3 animate-in fade-in">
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
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-left pl-8"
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
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-left pl-8"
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
                className="w-full py-3 px-4 btn-glow disabled:opacity-50 rounded-xl text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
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

          <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              מאובטח ישירות מול שרתי ימות המשיח (call2all).
            </p>
            <button
              type="button"
              onClick={handleShareLink}
              className="text-xs text-amber-300 hover:text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer transition-colors px-3 py-1.5 glass-subcard rounded-xl"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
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

  const embeddedTabs = [
    { id: 'extensions', label: 'שלוחות והתקנה', icon: FolderTree },
    { id: 'voices', label: 'קולות והקראה', icon: Volume2 },
    { id: 'filter', label: 'כללי סינון ו-AI', icon: Sliders },
    { id: 'info', label: 'קוד חיבור והנחיות', icon: Info },
    ...(isPermissionsUnlocked
      ? [{ id: 'permissions', label: 'ניהול ראשי ומפתחות', icon: Lock }]
      : []),
  ];

  // Authenticated Dashboard Layout (Unified Embedded or Standalone Obsidian Gold)
  return (
    <div className={embedded ? 'space-y-5 text-slate-100' : 'min-h-screen ambient-canvas text-slate-100 flex flex-col'} dir="rtl">
      
      {/* Top Header */}
      {!embedded ? (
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
      ) : (
        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-extrabold text-gold-gradient">
                    מודל סינון תוכן וניהול פורומים AI
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums px-2.5 py-0.5 rounded-lg bg-white/[0.04] border border-white/10 text-amber-300">
                    קו {system.sys}
                  </span>
                  {systemStatus?.hasApiKey && (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                      מפתח AI מאוחד פעיל
                    </span>
                  )}
                  {(systemStatus?.creditsExempt || systemStatus?.unifiedCredits?.creditsExempt) ? (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-bold">
                      מערכת בדיקה חופשית — פטורה מקרדיטים
                    </span>
                  ) : (
                    <span className={`text-[11px] font-mono tabular-nums px-2.5 py-0.5 rounded-lg border font-bold ${
                      (systemStatus?.retailCreditsBalance ?? systemStatus?.unifiedCredits?.retailCreditsBalance ?? 0) >= 1
                        ? 'bg-amber-500/10 border-amber-400/25 text-amber-200'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                    }`}>
                      יתרת קרדיטים: {Math.round(systemStatus?.retailCreditsBalance ?? systemStatus?.unifiedCredits?.retailCreditsBalance ?? 0)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  ניהול שלוחות סינון (1/8/2/3), קולות הקראה וכללי בינה מלאכותית — מסונכרן על אותו שרת ועם יתרת הקרדיטים המאוחדת
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="px-3 py-2 rounded-xl glass-subcard text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>רענן</span>
              </button>

              <button
                type="button"
                onClick={() => setIsConnectionTestOpen(true)}
                className="px-3 py-2 rounded-xl glass-subcard text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Server className="w-3.5 h-3.5 text-emerald-400" />
                <span>בדיקת חיבור</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAll}
                disabled={isSaving}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                  hasUnsavedChanges
                    ? 'btn-glow'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                <span>{isSaving ? 'שומר...' : hasUnsavedChanges ? 'שמור שינויים בימות *' : 'שמור בימות'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenPermissions}
                title="כניסה לניהול ראשי ומפתחות"
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isPermissionsUnlocked
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : 'glass-subcard text-slate-400 hover:text-amber-300'
                }`}
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-white/10">
            {embeddedTabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => changeTab(t.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'btn-glow'
                      : 'glass-subcard text-slate-300 hover:text-white font-semibold'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Toast Notification (standalone only; embedded forwards to main app toast) */}
      {!embedded && statusNotification && (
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
      <main className={embedded ? 'w-full space-y-5' : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6'}>
        
        {/* Unified Retail Credits Alert Banner (Zero free-mode for regular users; shows exempt badge ONLY for Admin-exempted test systems) */}
        {system && systemStatus && (systemStatus.creditsExempt || systemStatus.unifiedCredits?.creditsExempt) && (
          <div className="mb-5 p-3.5 rounded-2xl glass-card border-emerald-500/35 text-emerald-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs">
                <strong>מערכת בדיקה חופשית פעילה:</strong> המנהל הראשי הגדיר מערכת זו כפטורה מתשלום קרדיטים (שימוש חופשי לבדיקות בשני המודלים).
              </span>
            </div>
            <span className="text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 rounded-lg text-emerald-200 shrink-0">
              פטור מקרדיטים
            </span>
          </div>
        )}

        {system && systemStatus && !(systemStatus.creditsExempt || systemStatus.unifiedCredits?.creditsExempt) && systemStatus.hasSufficientCredits === false && (
          <div className="mb-6 p-4 rounded-2xl glass-card border-rose-500/40 text-rose-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>יתרת הקרדיטים במערכת {system.sys} הסתיימה</span>
                  <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-lg font-bold">
                    נדרשת טעינת קרדיטים
                  </span>
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  מודל סינון וניהול הפורומים פועל על בסיס יתרת הקרדיטים המאוחדת (&quot;קרדיטים שלי&quot;). כדי להפעיל סינון הקלטות בטלפון וניתוח AI באתר יש לרכוש קרדיטים.
                </p>
              </div>
            </div>

            {onNavigateCredits && (
              <button
                type="button"
                onClick={onNavigateCredits}
                className="px-4 py-2.5 btn-glow text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
              >
                <CreditCard className="w-4 h-4" />
                <span>טען קרדיטים עכשיו</span>
              </button>
            )}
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

      {/* Bottom Footer (standalone only) */}
      {!embedded && (
        <footer className="border-t border-white/10 bg-[#07090f]/90 py-4 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>טלבוט · השלוחה החכמה (מודל סינון וניהול פורומים)</span>
            <div className="flex items-center gap-3">
              <span>מערכת פעילה: <strong className="text-amber-300 font-mono">{system.sys}</strong></span>
              <span className="text-slate-700">•</span>
              <button
                onClick={handleOpenPermissions}
                className="text-[11px] text-slate-500 hover:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer"
                title="כניסת מנהל ראשי"
              >
                <Lock className="w-3 h-3 text-amber-400/70" />
                <span>מנהל ראשי</span>
              </button>
            </div>
          </div>
        </footer>
      )}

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


