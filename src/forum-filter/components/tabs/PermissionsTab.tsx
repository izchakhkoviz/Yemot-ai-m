import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Key, 
  UserCheck, 
  UserX, 
  Users, 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Check, 
  Copy, 
  Download, 
  FileText, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  Sliders, 
  Sparkles,
  ShieldAlert,
  Radio,
  Volume2,
  Mic2,
  Phone,
  Unlock,
  Layers,
  Crown,
  Zap,
  AlertCircle,
  Calendar,
  Clock,
  KeyRound,
  CreditCard,
  Building2,
  DollarSign,
  Wallet,
  Banknote,
  Smartphone,
  Save
} from 'lucide-react';
import { 
  SystemData, 
  ExtensionSettings, 
  PhonePermission, 
  ExtensionPermissionConfig, 
  PermissionRole,
  SystemVoicePermission
} from '../../types';

interface PermissionsTabProps {
  system: SystemData;
  settings: ExtensionSettings;
  permissions: PhonePermission[];
  permissionConfig: ExtensionPermissionConfig;
  onChangePermissions: (newPermissions: PhonePermission[]) => void;
  onChangePermissionConfig: (newConfig: ExtensionPermissionConfig) => void;
  onLock: () => void;
  onSave: () => void;
  isSaving: boolean;
  onUpdateSystemApiKey?: (newKey: string) => void;
  onManageSystemAsAdmin?: (sys: string, password?: string) => void;
}

export const PermissionsTab: React.FC<PermissionsTabProps> = ({
  system,
  settings,
  permissions,
  permissionConfig,
  onChangePermissions,
  onChangePermissionConfig,
  onLock,
  onSave,
  isSaving,
  onUpdateSystemApiKey,
  onManageSystemAsAdmin,
}) => {
  // Navigation inside master admin tab: 'voices-systems' | 'unlock-line' | 'caller-whitelist' | 'payment-settings'
  const [subTab, setSubTab] = useState<'voices-systems' | 'unlock-line' | 'caller-whitelist' | 'payment-settings'>('voices-systems');

  // Search & Filter for callers
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | PermissionRole>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);
  
  // Feedback states
  const [isInstalling, setIsInstalling] = useState(false);
  const [installSuccess, setInstallSuccess] = useState<string | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 1-Click Unlock All state
  const [isUnlockingAll, setIsUnlockingAll] = useState(false);
  const [unlockReport, setUnlockReport] = useState<{ message: string; actions?: string[] } | null>(null);
  const [isFixingUnapproved, setIsFixingUnapproved] = useState(false);
  const [fixSuccessMsg, setFixSuccessMsg] = useState<string | null>(null);

  const handleFixUnapproved = async () => {
    setIsFixingUnapproved(true);
    setInstallError(null);
    setFixSuccessMsg(null);
    try {
      const res = await fetch('/api/extensions/fix-unapproved', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          settings,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFixSuccessMsg(data.message || 'השלוחה הוגדרה בהצלחה במודול הקלטה מובנה (type=record)!');
      } else {
        setInstallError(data.error || 'שגיאה בהגדרת השלוחה');
      }
    } catch (e: any) {
      setInstallError('שגיאה: ' + (e?.message || 'שגיאה כללית'));
    } finally {
      setIsFixingUnapproved(false);
    }
  };

  // System Voices management state
  const [systemsList, setSystemsList] = useState<SystemVoicePermission[]>([]);
  const [trialStats, setTrialStats] = useState<{ totalClaimed: number; activeCount: number; expiredCount: number } | null>(null);

  // Interactive Modals instead of blocked window.prompt / window.confirm / window.alert
  const [confirmActionDialog, setConfirmActionDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  }>({ isOpen: false, title: '', message: '', confirmLabel: 'אישור', danger: false, onConfirm: () => {} });
  const [singleKeyDialog, setSingleKeyDialog] = useState<{ isOpen: boolean; sys: string; apiKey: string; isSaving: boolean }>({
    isOpen: false,
    sys: '',
    apiKey: '',
    isSaving: false,
  });
  const [callerFormError, setCallerFormError] = useState<string | null>(null);
  const [validityDialog, setValidityDialog] = useState<{ isOpen: boolean; sys: string; days: number }>({ isOpen: false, sys: '', days: 0 });
  const [deleteDialog, setDeleteDialog] = useState<{ isOpen: boolean; sys: string }>({ isOpen: false, sys: '' });
  const [passwordDialog, setPasswordDialog] = useState<{ isOpen: boolean; sys: string; password: string }>({ isOpen: false, sys: '', password: '' });
  const [setupDialog, setSetupDialog] = useState<{
    isOpen: boolean;
    sys: string;
    password: string;
    rec: string;
    adm: string;
    tgtOk: string;
    tgtPend: string;
    arcOk: string;
    arcNo: string;
    sysMsg: boolean;
    menuVoice: string;
    msgVoice: string;
    rsnVoice: string;
    rules: Array<{ id?: string; k: 'topic' | 'allow' | 'block' | 'notify'; t: string; d?: string; l?: string; w?: string }>;
    newRuleKind: 'topic' | 'allow' | 'block' | 'notify';
    newRuleText: string;
    newRuleList: string;
    newRuleWhen: string;
    installExtensions: boolean;
    isSaving: boolean;
  }>({
    isOpen: false,
    sys: '',
    password: '',
    rec: '1',
    adm: '2',
    tgtOk: '3',
    tgtPend: '4',
    arcOk: '5',
    arcNo: '6',
    sysMsg: false,
    menuVoice: 'Gilad',
    msgVoice: 'Gilad',
    rsnVoice: 'Gilad',
    rules: [],
    newRuleKind: 'block',
    newRuleText: '',
    newRuleList: '1',
    newRuleWhen: '',
    installExtensions: false,
    isSaving: false,
  });
  const [systemsSearchQuery, setSystemsSearchQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'owners'>('all');
  const [onlyTrialsFilter, setOnlyTrialsFilter] = useState<boolean>(false);
  const [isLoadingSystems, setIsLoadingSystems] = useState(false);
  const [isSavingSystems, setIsSavingSystems] = useState(false);
  const [systemsMessage, setSystemsMessage] = useState<string | null>(null);
  const [newSystemNumber, setNewSystemNumber] = useState('');
  const [newSystemName, setNewSystemName] = useState('');
  const [newSystemDays, setNewSystemDays] = useState<number>(0);
  const [newSystemAllowGoogle, setNewSystemAllowGoogle] = useState<boolean>(true);
  const [newSystemRecExt, setNewSystemRecExt] = useState<string>('1');
  const [newSystemAdmExt, setNewSystemAdmExt] = useState<string>('2');
  const [isAuthorizingModel, setIsAuthorizingModel] = useState<boolean>(false);
  const [modelAuthSuccessMsg, setModelAuthSuccessMsg] = useState<string | null>(null);
  const [modelAuthErrorMsg, setModelAuthErrorMsg] = useState<string | null>(null);

  // Master Google AI Key bulk management & balance check
  const [masterKeyInfo, setMasterKeyInfo] = useState<{
    hasKey: boolean;
    hasEnvKey: boolean;
    isCustomStored: boolean;
    maskedKey: string;
    effectiveKey: string;
    pingStatus?: 'active' | 'quota_exhausted' | 'invalid' | 'unknown';
    pingMs?: number;
    statusMessage?: string;
    systemsUsingKey?: number;
    totalSystems?: number;
    billingType?: string;
    stats?: {
      totalRequests: number;
      webAppRequests?: number;
      phoneTotalMessages?: number;
      phoneApproved?: number;
      phoneRejected?: number;
      phoneRawRecordings?: number;
      checkedSystem?: string;
      estimatedTokens: number;
      estimatedCostIls: number;
      userCustomBalanceIls: number;
      hasUserSetBalance: boolean;
      lastUpdated: string;
    };
    billingUrl?: string;
    quotaUrl?: string;
  } | null>(null);
  const [masterKeyInput, setMasterKeyInput] = useState('');
  const [isApplyingBulkKey, setIsApplyingBulkKey] = useState(false);
  const [isRefreshingKey, setIsRefreshingKey] = useState(false);
  const [bulkKeySuccessMsg, setBulkKeySuccessMsg] = useState<string | null>(null);
  const [bulkKeyErrorMsg, setBulkKeyErrorMsg] = useState<string | null>(null);
  const [customBalanceInput, setCustomBalanceInput] = useState('');
  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [showPricingGuide, setShowPricingGuide] = useState(false);

  // Payment, Credit Card & Bank Account Configuration State
  const [paymentConfig, setPaymentConfig] = useState<{
    enabled: boolean;
    allowCreditCard: boolean;
    allowPaybox: boolean;
    allowBit: boolean;
    allowBankTransfer: boolean;
    provider: string;
    monthlyPriceIls: number | string;
    yearlyPriceIls: number | string;
    payboxLink: string;
    payboxVerificationMode?: 'pending_approval' | 'pre_approved_only';
    terminalId: string;
    apiSecret: string;
    bankDetails: {
      bankName: string;
      branchNumber: string;
      accountNumber: string;
      accountHolder: string;
      phoneForBit: string;
      payoutNotes: string;
    };
  }>({
    enabled: false,
    allowCreditCard: true,
    allowPaybox: true,
    allowBit: false,
    allowBankTransfer: false,
    provider: 'yemot_pay',
    monthlyPriceIls: 60,
    yearlyPriceIls: 600,
    payboxLink: '',
    payboxVerificationMode: 'pending_approval',
    terminalId: '',
    apiSecret: '',
    bankDetails: {
      bankName: 'בנק הפועלים (12)',
      branchNumber: '',
      accountNumber: '',
      accountHolder: '',
      phoneForBit: '',
      payoutNotes: '',
    },
  });
  const [isLoadingPaymentSettings, setIsLoadingPaymentSettings] = useState(false);
  const [isSavingPaymentSettings, setIsSavingPaymentSettings] = useState(false);
  const [paymentSettingsMessage, setPaymentSettingsMessage] = useState<string | null>(null);
  const [paymentSettingsError, setPaymentSettingsError] = useState<string | null>(null);
  const [paymentLogs, setPaymentLogs] = useState<any[]>([]);

  // PayBox Verification and Approved Codes State
  const [approvedCodes, setApprovedCodes] = useState<Array<{
    code: string;
    addedAt: string;
    notes?: string;
    isUsed?: boolean;
    usedBySystem?: string;
    usedAt?: string;
  }>>([]);
  const [pendingRequests, setPendingRequests] = useState<Array<{
    id: string;
    sys: string;
    secret?: string;
    systemName: string;
    plan: string;
    payboxCode: string;
    payerName?: string;
    payerPhone?: string;
    requestedAt: string;
    status: 'pending' | 'approved' | 'rejected';
  }>>([]);
  const [isLoadingPayboxData, setIsLoadingPayboxData] = useState(false);
  const [newPayboxCodeInput, setNewPayboxCodeInput] = useState('');
  const [newPayboxCodeNotes, setNewPayboxCodeNotes] = useState('');
  const [isAddingCode, setIsAddingCode] = useState(false);
  const [processingPendingId, setProcessingPendingId] = useState<string | null>(null);
  const [payboxActionMsg, setPayboxActionMsg] = useState<string | null>(null);
  const [payboxActionError, setPayboxActionError] = useState<string | null>(null);

  // Dedicated Paybox Link Instant Persistence
  const [isSavingPayboxLink, setIsSavingPayboxLink] = useState(false);
  const [payboxLinkSavedFeedback, setPayboxLinkSavedFeedback] = useState<string | null>(null);
  const [toggleFeedback, setToggleFeedback] = useState<string | null>(null);

  const handleTogglePaymentMethod = async (method: 'allowCreditCard' | 'allowPaybox' | 'allowBit' | 'allowBankTransfer' | 'enabled', value: boolean) => {
    setPaymentConfig((prev) => ({ ...prev, [method]: value }));
    try {
      localStorage.setItem(`payment_setting_${method}`, String(value));
    } catch {}

    try {
      const res = await fetch('/api/admin/payment/toggle-method', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ method, value }),
      });
      const data = await res.json();
      if (data.ok) {
        const labels: Record<string, string> = {
          allowCreditCard: value ? 'סליקת כרטיסי אשראי הופעלה ✓' : 'סליקת כרטיסי אשראי כובתה בהצלחה ✓',
          allowPaybox: value ? 'תשלום פייבוקס הופעל ✓' : 'תשלום פייבוקס כובה ✓',
          allowBit: value ? 'תשלום ביט הופעל ✓' : 'תשלום ביט כובה ✓',
          allowBankTransfer: value ? 'העברה בנקאית הופעלה ✓' : 'העברה בנקאית כובתה ✓',
          enabled: value ? 'אפשרות תשלום באפליקציה הופעלה ✓' : 'אפשרות תשלום באפליקציה כובתה ✓',
        };
        setToggleFeedback(labels[method] || 'ההגדרה נשמרה בהצלחה');
        setTimeout(() => setToggleFeedback(null), 4000);
      }
    } catch (e: any) {
      console.warn('Could not toggle payment method:', e);
    }
  };

  const handleSavePayboxLink = async (customLink?: string) => {
    const linkVal = customLink !== undefined ? customLink : paymentConfig.payboxLink;
    setIsSavingPayboxLink(true);
    setPayboxLinkSavedFeedback(null);
    try {
      const res = await fetch('/api/admin/payment/save-paybox-link', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payboxLink: linkVal ? linkVal.trim() : '' }),
      });
      const data = await res.json();
      if (data.ok) {
        setPayboxLinkSavedFeedback('קישור הפייבוקס נשמר בהצלחה לצמיתות!');
        try {
          localStorage.setItem('yemot_cached_paybox_link', (linkVal || '').trim());
        } catch {}
        setTimeout(() => setPayboxLinkSavedFeedback(null), 5000);
      }
    } catch (e: any) {
      console.warn('Could not save paybox link:', e);
    } finally {
      setIsSavingPayboxLink(false);
    }
  };

  const fetchPayboxData = async () => {
    setIsLoadingPayboxData(true);
    try {
      const res = await fetch('/api/admin/payment/paybox-data');
      const data = await res.json();
      if (data.ok) {
        if (Array.isArray(data.approvedCodes)) setApprovedCodes(data.approvedCodes);
        if (Array.isArray(data.pendingRequests)) setPendingRequests(data.pendingRequests);
      }
    } catch (e: any) {
      console.warn('Could not fetch paybox verification data:', e);
    } finally {
      setIsLoadingPayboxData(false);
    }
  };

  const handleAddPayboxCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newPayboxCodeInput.trim().toUpperCase();
    if (!cleanCode) return;
    setIsAddingCode(true);
    setPayboxActionMsg(null);
    setPayboxActionError(null);
    try {
      const res = await fetch('/api/admin/payment/add-paybox-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: cleanCode, notes: newPayboxCodeNotes.trim() }),
      });
      const data = await res.json();
      if (data.ok) {
        setPayboxActionMsg(data.message || `קוד ${cleanCode} נוסף בהצלחה למאגר`);
        setNewPayboxCodeInput('');
        setNewPayboxCodeNotes('');
        fetchPayboxData();
      } else {
        setPayboxActionError(data.error || 'שגיאה בהוספת קוד אישור');
      }
    } catch (e: any) {
      setPayboxActionError('שגיאה: ' + (e?.message || 'שגיאת תקשורת'));
    } finally {
      setIsAddingCode(false);
      setTimeout(() => setPayboxActionMsg(null), 5000);
    }
  };

  const handleDeletePayboxCode = (code: string) => {
    setConfirmActionDialog({
      isOpen: true,
      title: 'מחיקת קוד אישור',
      message: `האם אתה בטוח שברצונך למחוק את קוד האישור ${code}?`,
      confirmLabel: 'מחק קוד',
      danger: true,
      onConfirm: async () => {
        try {
          const res = await fetch('/api/admin/payment/delete-paybox-code', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ code }),
          });
          const data = await res.json();
          if (data.ok) {
            setPayboxActionMsg(`קוד ${code} נמחק בהצלחה`);
            fetchPayboxData();
          } else {
            setPayboxActionError(data.error || 'שגיאה במחיקת קוד');
          }
        } catch (e: any) {
          setPayboxActionError('שגיאה במחיקת קוד: ' + (e?.message || ''));
        }
      },
    });
  };

  const handleApprovePending = (requestId: string, sysNum: string, sysName: string) => {
    setConfirmActionDialog({
      isOpen: true,
      title: `אישור תשלום למערכת ${sysNum}`,
      message: `האם לאשר את התשלום ולהפעיל את הקו של מערכת ${sysNum} (${sysName}) מיידית?`,
      confirmLabel: 'אשר והפעל קו',
      danger: false,
      onConfirm: async () => {
        setProcessingPendingId(requestId);
        setPayboxActionMsg(null);
        setPayboxActionError(null);
        try {
          const res = await fetch('/api/admin/payment/approve-pending', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ requestId }),
          });
          const data = await res.json();
          if (data.ok) {
            setPayboxActionMsg(data.message || `מערכת ${sysNum} אושרה בהצלחה והקו הופעל!`);
            fetchPayboxData();
            fetchPaymentSettings();
            fetchSystemVoices();
          } else {
            setPayboxActionError(data.error || 'שגיאה באישור הבקשה');
          }
        } catch (e: any) {
          setPayboxActionError('שגיאה: ' + (e?.message || ''));
        } finally {
          setProcessingPendingId(null);
          setTimeout(() => setPayboxActionMsg(null), 6000);
        }
      },
    });
  };

  const handleRejectPending = (requestId: string, sysNum: string) => {
    setConfirmActionDialog({
      isOpen: true,
      title: `דחיית בקשת מערכת ${sysNum}`,
      message: `האם לדחות את בקשת התשלום של מערכת ${sysNum}? הקו יישאר חסום.`,
      confirmLabel: 'דחה בקשה',
      danger: true,
      onConfirm: async () => {
        setProcessingPendingId(requestId);
        setPayboxActionError(null);
        try {
          const res = await fetch('/api/admin/payment/reject-pending', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ requestId }),
          });
          const data = await res.json();
          if (data.ok) {
            setPayboxActionMsg(`בקשת מערכת ${sysNum} נדחתה`);
            fetchPayboxData();
          } else {
            setPayboxActionError(data.error || 'שגיאה בדחיית הבקשה');
          }
        } catch (e: any) {
          setPayboxActionError('שגיאה: ' + (e?.message || ''));
        } finally {
          setProcessingPendingId(null);
          setTimeout(() => setPayboxActionMsg(null), 5000);
        }
      },
    });
  };

  const fetchPaymentSettings = async () => {
    setIsLoadingPaymentSettings(true);
    try {
      const res = await fetch('/api/admin/payment/settings');
      const data = await res.json();
      if (data.ok && data.settings) {
        setPaymentConfig({
          enabled: data.settings.enabled !== false,
          allowCreditCard: Boolean(data.settings.allowCreditCard),
          allowPaybox: data.settings.allowPaybox !== false,
          allowBit: Boolean(data.settings.allowBit),
          allowBankTransfer: Boolean(data.settings.allowBankTransfer),
          provider: data.settings.provider || 'yemot_pay',
          monthlyPriceIls: Number(data.settings.monthlyPriceIls) || 60,
          yearlyPriceIls: Number(data.settings.yearlyPriceIls) || 600,
          payboxLink: typeof data.settings.payboxLink === 'string' ? data.settings.payboxLink : '',
          payboxVerificationMode: data.settings.payboxVerificationMode === 'pre_approved_only' ? 'pre_approved_only' : 'pending_approval',
          terminalId: data.settings.terminalId || '',
          apiSecret: data.settings.apiSecret || '',
          bankDetails: {
            bankName: data.settings.bankDetails?.bankName || 'בנק הפועלים (12)',
            branchNumber: data.settings.bankDetails?.branchNumber || '',
            accountNumber: data.settings.bankDetails?.accountNumber || '',
            accountHolder: data.settings.bankDetails?.accountHolder || '',
            phoneForBit: data.settings.bankDetails?.phoneForBit || '',
            payoutNotes: data.settings.bankDetails?.payoutNotes || '',
          },
        });
      }

      // Fetch payment logs with registered system names
      fetch('/api/admin/payment/logs')
        .then((r) => r.json())
        .then((d) => {
          if (d.ok && Array.isArray(d.payments)) {
            setPaymentLogs(d.payments);
          }
        })
        .catch(() => {});

      // Also fetch paybox verification data
      fetchPayboxData();
    } catch (e: any) {
      console.warn('Could not fetch payment settings:', e);
    } finally {
      setIsLoadingPaymentSettings(false);
    }
  };

  const handleSavePaymentSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingPaymentSettings(true);
    setPaymentSettingsMessage(null);
    setPaymentSettingsError(null);
    try {
      const settingsToSave = {
        ...paymentConfig,
        monthlyPriceIls: Number(paymentConfig.monthlyPriceIls) || 0,
        yearlyPriceIls: Number(paymentConfig.yearlyPriceIls) || 0,
      };
      const res = await fetch('/api/admin/payment/save-settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settings: settingsToSave }),
      });
      const data = await res.json();
      if (data.ok) {
        setPaymentSettingsMessage(data.message || 'הגדרות סליקת האשראי ופרטי חשבון הבנק נשמרו בהצלחה!');
      } else {
        setPaymentSettingsError(data.error || 'שגיאה בשמירת הגדרות תשלום');
      }
    } catch (e: any) {
      setPaymentSettingsError('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsSavingPaymentSettings(false);
      setTimeout(() => setPaymentSettingsMessage(null), 6000);
    }
  };

  // New Phone Form
  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<PermissionRole>('recorder');
  const [newNotes, setNewNotes] = useState('');

  // Bulk input text
  const [bulkText, setBulkText] = useState('');
  const [bulkRole, setBulkRole] = useState<PermissionRole>('recorder');

  const fetchMasterKeyInfo = async () => {
    setIsRefreshingKey(true);
    try {
      const qs = new URLSearchParams({
        sys: system.sys || '',
        secret: system.pw || '',
      }).toString();
      const res = await fetch(`/api/admin/master-key?${qs}`);
      const data = await res.json();
      if (data.ok) {
        setMasterKeyInfo(data);
        if (data.effectiveKey && !masterKeyInput) {
          setMasterKeyInput(data.effectiveKey);
        }
        if (data.stats?.hasUserSetBalance) {
          setCustomBalanceInput(String(data.stats.userCustomBalanceIls));
        }
      }
    } catch {} finally {
      setIsRefreshingKey(false);
    }
  };

  const handleSaveBudget = async () => {
    const val = parseFloat(customBalanceInput);
    if (isNaN(val) || val < 0) {
      setBulkKeyErrorMsg('נא להזין סכום תקין בשקלים (לדוגמה: 50)');
      return;
    }
    setIsSavingBudget(true);
    setBulkKeyErrorMsg(null);
    try {
      const res = await fetch('/api/admin/set-budget', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ balanceIls: val }),
      });
      const data = await res.json();
      if (data.ok) {
        setIsEditingBalance(false);
        setBulkKeySuccessMsg('יתרת המעקב עודכנה בהצלחה!');
        fetchMasterKeyInfo();
        setTimeout(() => setBulkKeySuccessMsg(null), 4000);
      } else {
        setBulkKeyErrorMsg(data.error || 'שגיאה בעדכון יתרה');
      }
    } catch (e: any) {
      setBulkKeyErrorMsg('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleBulkApplyMasterKey = async (overrideKey?: string) => {
    const keyToApply = overrideKey !== undefined ? overrideKey : masterKeyInput.trim();
    if (!keyToApply && (!masterKeyInfo || !masterKeyInfo.hasKey)) {
      setBulkKeyErrorMsg('יש להזין מפתח Google AI תקין');
      return;
    }

    setIsApplyingBulkKey(true);
    setBulkKeySuccessMsg(null);
    setBulkKeyErrorMsg(null);

    try {
      const res = await fetch('/api/admin/system/bulk-apply-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ 
          apiKey: keyToApply,
          currentSys: system.sys,
          currentSecret: system.pw,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setBulkKeySuccessMsg(data.message || 'מפתח ה-AI הוחל בהצלחה על כלל המערכות!');
        onUpdateSystemApiKey?.(keyToApply);
        fetchMasterKeyInfo();
        fetchSystemVoices();
        setTimeout(() => setBulkKeySuccessMsg(null), 6000);
      } else {
        setBulkKeyErrorMsg(data.error || 'שגיאה בהחלת המפתח על המערכות');
      }
    } catch (e: any) {
      setBulkKeyErrorMsg('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsApplyingBulkKey(false);
    }
  };

  const [activeBulkVoiceMode, setActiveBulkVoiceMode] = useState<'all' | 'gemini_only' | 'edge_only' | 'yemot_only'>('all');
  const [isApplyingBulkVoice, setIsApplyingBulkVoice] = useState(false);

  const handleBulkSetVoiceProvider = async (providerMode: 'all' | 'gemini_only' | 'edge_only' | 'yemot_only') => {
    setActiveBulkVoiceMode(providerMode);
    setIsApplyingBulkVoice(true);
    setSystemsMessage(null);
    setModelAuthErrorMsg(null);
    try {
      const res = await fetch('/api/admin/system-voices/bulk-set-provider', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ providerMode }),
      });
      const data = await res.json();
      if (data.ok) {
        setSystemsMessage(data.message || 'הגדרת מנועי הקול עודכנה בהצלחה לכלל המערכות!');
        await fetchSystemVoices();
        setTimeout(() => setSystemsMessage(null), 5000);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון מנועי קול גורף');
      }
    } catch (err: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + (err?.message || 'שגיאה'));
    } finally {
      setIsApplyingBulkVoice(false);
    }
  };

  const handleSetSingleSystemApiKey = (sysNum: string, currentKey?: string) => {
    setSingleKeyDialog({ isOpen: true, sys: sysNum, apiKey: currentKey || '', isSaving: false });
  };

  const handleConfirmSingleSystemApiKey = async () => {
    if (!singleKeyDialog.sys) return;
    setSingleKeyDialog((prev) => ({ ...prev, isSaving: true }));
    try {
      const res = await fetch('/api/admin/system/set-api-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: singleKeyDialog.sys, apiKey: singleKeyDialog.apiKey.trim() }),
      });
      const data = await res.json();
      if (data.ok) {
        setSystemsMessage(data.message || `מפתח המערכת ${singleKeyDialog.sys} עודכן בהצלחה`);
        setSingleKeyDialog({ isOpen: false, sys: '', apiKey: '', isSaving: false });
        fetchSystemVoices();
        fetchMasterKeyInfo();
        setTimeout(() => setSystemsMessage(null), 4000);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון מפתח המערכת');
        setSingleKeyDialog((prev) => ({ ...prev, isSaving: false }));
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
      setSingleKeyDialog((prev) => ({ ...prev, isSaving: false }));
    }
  };

  // Fetch systems voice permissions & payment settings on mount
  useEffect(() => {
    fetchSystemVoices();
    fetchMasterKeyInfo();
    fetchPaymentSettings();
  }, [system.sys]);

  const fetchSystemVoices = async (force = false) => {
    setIsLoadingSystems(true);
    try {
      const res = await fetch(`/api/admin/system-voices?sys=${encodeURIComponent(system.sys)}${force ? '&force=1' : ''}`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.list)) {
        setSystemsList(data.list);
        if (force) {
          setSystemsMessage(`סונכרנו בהצלחה ${data.list.length} מערכות, מערכות בעלים, שלוחות והרשאות קוליות מהממשק הטלפוני!`);
          setTimeout(() => setSystemsMessage(null), 5000);
        }
        if (data.trialStats) {
          setTrialStats(data.trialStats);
        } else {
          const trials = data.list.filter((s: any) => s.isTrial || s.trialClaimed);
          setTrialStats({
            totalClaimed: trials.length,
            activeCount: trials.filter((s: any) => s.isAuthorized).length,
            expiredCount: trials.filter((s: any) => !s.isAuthorized).length,
          });
        }
      }
    } catch {
      // Fallback local system
      setSystemsList([{
        sys: system.sys,
        name: `מערכת ${system.sys}`,
        isAuthorized: true,
        openToAllCallers: true,
        allowedVoiceProviders: ['gemini', 'edge', 'yemot'],
        updatedAt: new Date().toLocaleDateString('he-IL'),
      }]);
    } finally {
      setIsLoadingSystems(false);
    }
  };

  const handleToggleOwnerSystem = async (sysNum: string, isOwner: boolean) => {
    try {
      const res = await fetch('/api/admin/system/toggle-owner', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: sysNum, isOwner }),
      });
      const data = await res.json();
      if (data.ok) {
        setModelAuthSuccessMsg(data.message || `סטטוס מערכת בעלים עבור ${sysNum} עודכן בטלפון ובאתר!`);
        fetchSystemVoices(true);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון מערכת בעלים');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
    } finally {
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  const formatVoiceDisplay = (v: any): string => {
    if (!v) return 'גלעד (ימות)';
    if (typeof v === 'string') return v;
    if (v.mode === 'yemot') return 'ימות המשיח';
    if (v.mode === 'gemini') return `גוגל ${v.gv || 'Orus'}`;
    if (v.mode === 'edge') return v.ev?.includes('Hila') ? 'חינמי הילה' : 'חינמי אברי';
    return 'רגיל';
  };

  const extractVoiceSelectVal = (v: any): string => {
    if (!v) return 'Gilad';
    if (typeof v === 'string') return v;
    if (v.mode === 'yemot') return 'Gilad';
    if (v.mode === 'gemini') return v.gv || 'Orus';
    if (v.mode === 'edge') return v.ev?.includes('Hila') ? 'Hila' : 'Avri';
    return 'Gilad';
  };

  const handleOpenSetupDialog = async (item: SystemVoicePermission) => {
    setSetupDialog({
      isOpen: true,
      sys: item.sys,
      password: item.password || '',
      rec: item.extensions?.rec || '',
      adm: item.extensions?.adm || '',
      tgtOk: item.extensions?.tgtOk || '',
      tgtPend: item.extensions?.tgtPend || '',
      arcOk: item.extensions?.arcOk || '',
      arcNo: item.extensions?.arcNo || '',
      sysMsg: Boolean(item.extensions?.sysMsg),
      menuVoice: extractVoiceSelectVal(item.voices?.menu),
      msgVoice: extractVoiceSelectVal(item.voices?.msg),
      rsnVoice: extractVoiceSelectVal(item.voices?.rsn),
      rules: Array.isArray(item.rules) ? item.rules : [],
      newRuleKind: 'block',
      newRuleText: '',
      newRuleList: '1',
      newRuleWhen: '',
      installExtensions: false,
      isSaving: false,
    });

    // Also fetch latest live config & rules for this system from backend
    try {
      const res = await fetch(`/api/config?sys=${encodeURIComponent(item.sys)}&secret=${encodeURIComponent(item.password || 'admin_master')}&adminBypass=1`);
      const data = await res.json();
      if (data.ok && data.data) {
        setSetupDialog(prev => ({
          ...prev,
          rec: data.data.s?.rec || prev.rec,
          adm: data.data.s?.adm || prev.adm,
          tgtOk: data.data.s?.tgtOk || prev.tgtOk,
          tgtPend: data.data.s?.tgtPend || prev.tgtPend,
          arcOk: data.data.s?.arcOk || prev.arcOk,
          arcNo: data.data.s?.arcNo || prev.arcNo,
          sysMsg: Boolean(data.data.s?.sysMsg),
          menuVoice: extractVoiceSelectVal(data.data.v?.menu || prev.menuVoice),
          msgVoice: extractVoiceSelectVal(data.data.v?.msg || prev.msgVoice),
          rsnVoice: extractVoiceSelectVal(data.data.v?.rsn || prev.rsnVoice),
          rules: Array.isArray(data.data.rules) ? data.data.rules : prev.rules,
        }));
      }
    } catch {}
  };

  const handleConfirmSaveSetup = async () => {
    if (!setupDialog.sys) return;
    setSetupDialog(prev => ({ ...prev, isSaving: true }));
    try {
      const res = await fetch('/api/admin/system/update-setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: setupDialog.sys,
          password: setupDialog.password.trim() || undefined,
          extensions: {
            rec: setupDialog.rec.trim(),
            adm: setupDialog.adm.trim(),
            tgtOk: setupDialog.tgtOk.trim(),
            tgtPend: setupDialog.tgtPend.trim(),
            arcOk: setupDialog.arcOk.trim(),
            arcNo: setupDialog.arcNo.trim(),
            sysMsg: setupDialog.sysMsg ? 1012 : 0,
          },
          voices: {
            menu: setupDialog.menuVoice,
            msg: setupDialog.msgVoice,
            rsn: setupDialog.rsnVoice,
          },
          rules: setupDialog.rules,
          installExtensions: setupDialog.installExtensions,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setModelAuthSuccessMsg(data.message || `כל הגדרות המערכת ${setupDialog.sys} (שלוחות, קולות, סיסמה וסינון) עודכנו בהצלחה בטלפון ובאתר!`);
        setSetupDialog(prev => ({ ...prev, isOpen: false, isSaving: false }));
        fetchSystemVoices(true);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון הגדרות המערכת');
        setSetupDialog(prev => ({ ...prev, isSaving: false }));
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
      setSetupDialog(prev => ({ ...prev, isSaving: false }));
    } finally {
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  const handleSaveSystemVoices = async (updatedList = systemsList) => {
    setIsSavingSystems(true);
    setSystemsMessage(null);
    try {
      const res = await fetch('/api/admin/system-voices/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ systems: updatedList }),
      });
      const data = await res.json();
      if (data.ok) {
        setSystemsMessage('הגדרות הרשאות הקולות והמערכות נשמרו בהצלחה!');
        setSystemsList(updatedList);
      } else {
        setSystemsMessage('שגיאה בשמירת הרשאות קולות');
      }
    } catch (e: any) {
      setSystemsMessage('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsSavingSystems(false);
      setTimeout(() => setSystemsMessage(null), 4000);
    }
  };

  const handleToggleVoiceProvider = (sysNum: string, provider: 'gemini' | 'edge' | 'yemot') => {
    const nextList = systemsList.map((item) => {
      if (item.sys !== sysNum) return item;
      const current = new Set(item.allowedVoiceProviders || []);
      if (current.has(provider)) {
        current.delete(provider);
      } else {
        current.add(provider);
      }
      return {
        ...item,
        allowedVoiceProviders: Array.from(current) as ('gemini' | 'edge' | 'yemot')[],
        updatedAt: new Date().toLocaleDateString('he-IL'),
      };
    });
    setSystemsList(nextList);
    handleSaveSystemVoices(nextList);
  };

  const handleToggleSystemAuthorized = (sysNum: string) => {
    const nextList = systemsList.map((item) => {
      if (item.sys !== sysNum) return item;
      return {
        ...item,
        isAuthorized: !item.isAuthorized,
        updatedAt: new Date().toLocaleDateString('he-IL'),
      };
    });
    setSystemsList(nextList);
    handleSaveSystemVoices(nextList);
  };

  const handleToggleSystemOpenCallers = (sysNum: string) => {
    const nextList = systemsList.map((item) => {
      if (item.sys !== sysNum) return item;
      return {
        ...item,
        openToAllCallers: !item.openToAllCallers,
        updatedAt: new Date().toLocaleDateString('he-IL'),
      };
    });
    setSystemsList(nextList);
    handleSaveSystemVoices(nextList);
  };

  const handleSetSystemValidity = (sysNum: string, currentDays?: number) => {
    setValidityDialog({ isOpen: true, sys: sysNum, days: currentDays ?? 0 });
  };

  const handleConfirmSetValidity = async () => {
    if (!validityDialog.sys) return;
    try {
      const res = await fetch('/api/admin/system/set-validity', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: validityDialog.sys, days: validityDialog.days }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchSystemVoices();
        setModelAuthSuccessMsg(data.message || `תוקף מערכת ${validityDialog.sys} עודכן בהצלחה!`);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון תוקף');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
    } finally {
      setValidityDialog({ isOpen: false, sys: '', days: 0 });
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  const handleToggleSystemActive = async (sysNum: string, active: boolean) => {
    try {
      const res = await fetch('/api/admin/system/toggle-active', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: sysNum, active }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchSystemVoices();
        setModelAuthSuccessMsg(data.message || `סטטוס מערכת ${sysNum} עודכן!`);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון סטטוס');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
    }
  };

  const handleSetSystemPassword = (sysNum: string) => {
    setPasswordDialog({ isOpen: true, sys: sysNum, password: '' });
  };

  const handleConfirmSetPassword = async () => {
    if (!passwordDialog.sys) return;
    try {
      const res = await fetch('/api/admin/system/set-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: passwordDialog.sys, password: passwordDialog.password.trim() }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchSystemVoices();
        setModelAuthSuccessMsg(data.message || `הסיסמה עודכנה בהצלחה!`);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה בעדכון סיסמה');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
    } finally {
      setPasswordDialog({ isOpen: false, sys: '', password: '' });
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  const handleAuthorizeExistingSystem = async (sysNum: string) => {
    setIsAuthorizingModel(true);
    setModelAuthSuccessMsg(null);
    setModelAuthErrorMsg(null);
    try {
      const res = await fetch('/api/admin/authorize-model', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: sysNum,
          settings: sysNum === system.sys ? settings : { rec: '1', adm: '2', tgtOk: '3' },
          allowGoogleVoices: true,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setModelAuthSuccessMsg(`מערכת ${sysNum} אושרה בהצלחה לשימוש במודל! שגיאת "שלוחה איננה מאושרת" בוטלה.`);
        fetchSystemVoices();
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה באישור המערכת במודל');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsAuthorizingModel(false);
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  const handleAddSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSys = newSystemNumber.replace(/\D/g, '');
    if (!cleanSys || cleanSys.length < 5) {
      setModelAuthErrorMsg('נא להזין מספר מערכת תקין');
      return;
    }

    if (!newSystemName.trim()) {
      setModelAuthErrorMsg('חובה לציין שם מערכת בעת ההרשמה וההוספה');
      return;
    }

    setIsAuthorizingModel(true);
    setModelAuthSuccessMsg(null);
    setModelAuthErrorMsg(null);

    try {
      // Direct call to authorize in Worker & Central Storage (exact equivalent of telephone extension licFlow)
      const res = await fetch('/api/admin/authorize-model', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: cleanSys,
          settings: {
            rec: newSystemRecExt.trim() || '1',
            adm: newSystemAdmExt.trim() || '2',
            tgtOk: '3',
          },
          allowGoogleVoices: newSystemAllowGoogle,
          days: Number(newSystemDays) || 0,
        }),
      });
      const data = await res.json();

      const newEntry: SystemVoicePermission = {
        sys: cleanSys,
        name: newSystemName.trim() || `מערכת ${cleanSys}`,
        isAuthorized: true,
        openToAllCallers: true,
        allowedVoiceProviders: newSystemAllowGoogle ? ['gemini', 'edge', 'yemot'] : ['edge', 'yemot'],
        updatedAt: new Date().toLocaleDateString('he-IL'),
      };
      const next = [...systemsList.filter((s) => s.sys !== cleanSys), newEntry];
      setSystemsList(next);
      handleSaveSystemVoices(next);

      setNewSystemNumber('');
      setNewSystemName('');
      setModelAuthSuccessMsg(
        `הרשאה למערכת ${cleanSys} נוצרה והופעלה בהצלחה במודל! תוקף: ${
          Number(newSystemDays) === 0 ? 'ללא הגבלת זמן' : `${newSystemDays} ימים`
        }, ${newSystemAllowGoogle ? 'כולל קולות גוגל' : 'קולות חינמיים'}, שלוחת הקלטה: ${newSystemRecExt || '1'}`
      );
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאה ביצירת הרשאה במודל: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsAuthorizingModel(false);
      setTimeout(() => setModelAuthSuccessMsg(null), 7000);
    }
  };

  const handleDeleteSystem = (sysNum: string) => {
    if (sysNum === system.sys) {
      setModelAuthErrorMsg('לא ניתן למחוק את המערכת הפעילה הנוכחית');
      setTimeout(() => setModelAuthErrorMsg(null), 5000);
      return;
    }
    setDeleteDialog({ isOpen: true, sys: sysNum });
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.sys) return;
    try {
      const res = await fetch('/api/admin/system-voices/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sys: deleteDialog.sys }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchSystemVoices();
        setModelAuthSuccessMsg(`מערכת ${deleteDialog.sys} נמחקה והרישוי בוטל בהצלחה`);
      } else {
        setModelAuthErrorMsg(data.error || 'שגיאה במחיקת המערכת');
      }
    } catch (e: any) {
      setModelAuthErrorMsg('שגיאת תקשורת: ' + e?.message);
    } finally {
      setDeleteDialog({ isOpen: false, sys: '' });
      setTimeout(() => setModelAuthSuccessMsg(null), 6000);
    }
  };

  // 1-Click Unlock All: fixes "אין למערכת הרשאה"
  const handleUnlockAllCallers = async () => {
    setIsUnlockingAll(true);
    setUnlockReport(null);
    setInstallError(null);

    try {
      const res = await fetch('/api/permissions/unlock-all', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          settings,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setUnlockReport({
          message: data.message || 'ההקלטות והשמעת ההודעות נפתחו לכלל הציבור בהצלחה!',
          actions: data.actionsTaken || [],
        });
        onChangePermissionConfig({
          ...permissionConfig,
          recAccess: 'all',
          tgtOkAccess: 'all',
          recRequirePin: false,
          blockUnknownCallers: false,
        });
      } else {
        setInstallError(data.error || 'שגיאה בפתיחת ההרשאות');
      }
    } catch (e: any) {
      setInstallError('שגיאת תקשורת: ' + (e?.message || 'שגיאה'));
    } finally {
      setIsUnlockingAll(false);
    }
  };

  // Caller whitelist handlers
  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    setCallerFormError(null);
    const cleanPhone = newPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      setCallerFormError('נא להזין מספר טלפון תקין בעל 7 ספרות לפחות');
      return;
    }
    if (permissions.some((p) => p.phone === cleanPhone)) {
      setCallerFormError(`מספר הטלפון ${cleanPhone} כבר קיים ברשימה.`);
      return;
    }

    const newItem: PhonePermission = {
      id: 'p_' + Date.now(),
      phone: cleanPhone,
      name: newName.trim() || `מתקשר ${cleanPhone}`,
      role: newRole,
      notes: newNotes.trim() || undefined,
      addedAt: new Date().toLocaleDateString('he-IL'),
      isActive: true,
    };

    onChangePermissions([newItem, ...permissions]);
    setNewPhone('');
    setNewName('');
    setNewNotes('');
    setCallerFormError(null);
    setShowAddModal(false);
  };

  const handleBulkAdd = () => {
    setCallerFormError(null);
    const lines = bulkText.split(/[\n,;]+/);
    const addedList: PhonePermission[] = [];
    const existingPhones = new Set(permissions.map((p) => p.phone));

    lines.forEach((line) => {
      const clean = line.replace(/\D/g, '');
      if (clean.length >= 7 && !existingPhones.has(clean)) {
        existingPhones.add(clean);
        addedList.push({
          id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          phone: clean,
          name: `מתקשר ${clean}`,
          role: bulkRole,
          addedAt: new Date().toLocaleDateString('he-IL'),
          isActive: true,
        });
      }
    });

    if (addedList.length === 0) {
      setCallerFormError('לא נמצאו מספרי טלפון חדשים ותקינים לייבוא.');
      return;
    }

    onChangePermissions([...addedList, ...permissions]);
    setBulkText('');
    setCallerFormError(null);
    setShowBulkModal(false);
  };

  const handleDeleteCaller = (id: string) => {
    onChangePermissions(permissions.filter((p) => p.id !== id));
  };

  const handleToggleCallerActive = (id: string) => {
    onChangePermissions(
      permissions.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
    );
  };

  const handleChangeCallerRole = (id: string, role: PermissionRole) => {
    onChangePermissions(
      permissions.map((p) => (p.id === id ? { ...p, role } : p))
    );
  };

  const handleInstallPermissionsToYemot = async () => {
    setIsInstalling(true);
    setInstallSuccess(null);
    setInstallError(null);

    try {
      const res = await fetch('/api/permissions/install', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys: system.sys,
          secret: system.pw || 'demo',
          apiKey: system.apiKey,
          permissions,
          config: permissionConfig,
          settings,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setInstallSuccess(data.message || 'ההרשאות סונכרנו בהצלחה בימות המשיח!');
      } else {
        setInstallError(data.error || 'סנכרון ההרשאות מול ימות המשיח נכשל');
      }
    } catch (e: any) {
      setInstallError('שגיאת תקשורת מול השרת: ' + (e?.message || 'שגיאה כללית'));
    } finally {
      setIsInstalling(false);
    }
  };

  const handleExportCsv = () => {
    const header = 'מספר טלפון,שם,תפקיד,הערות,תאריך הוספה,סטטוס\n';
    const rows = permissions
      .map(
        (p) =>
          `"${p.phone}","${p.name}","${p.role}","${p.notes || ''}","${p.addedAt}","${
            p.isActive ? 'פעיל' : 'מושהה'
          }"`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `permissions_${system.sys}_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const generateWhiteListIni = () => {
    const admins = permissions.filter((p) => p.role === 'admin' && p.isActive).map((p) => p.phone);
    const recorders = permissions.filter((p) => (p.role === 'recorder' || p.role === 'admin') && p.isActive).map((p) => p.phone);
    const blocked = permissions.filter((p) => p.role === 'blocked' || !p.isActive).map((p) => p.phone);

    return `; קובץ מורשים לימות המשיח עבור מערכת ${system.sys}
; תאריך: ${new Date().toLocaleString('he-IL')}

[admin]
; מנהלים מורשים לשלוחת ניהול (${settings.adm || '8'})
${admins.join('\n')}

[recorder]
; מורשי הקלטה
${recorders.join('\n')}

[blocked]
; רשימה שחורה - מספרי טלפון חסומים
${blocked.join('\n')}
`;
  };

  const filteredPermissions = permissions.filter((item) => {
    const matchesSearch =
      item.phone.includes(searchQuery.trim()) ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === 'all' || item.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 text-right animate-fade-up" dir="rtl">

      {/* Master Admin Top Security Banner */}
      <div className="glass-card rounded-3xl p-6 relative overflow-hidden border-[#e2b857]/30">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#e2b857]/12 border border-[#e2b857]/35 flex items-center justify-center text-[#e2b857] shadow-lg shadow-[#e2b857]/10 shrink-0">
              <Crown className="w-6 h-6 text-[#e2b857]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black text-gold-gradient tracking-wide">
                  ממשק הרשאות וקרדיטים ראשי — שליטה מאוחדת
                </h2>
                <span className="text-[11px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/35 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#e2b857]" />
                  מורשה ראשי
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                ניהול מאוחד למפתח ה-Gemini, לקרדיטים ולהרשאות של שני המודלים יחד (מענה קולי וצ'אט + סינון ותוכן פורום), בחירת מנועי קול ופתיחת שלוחות הקלטה והשמעה.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={onLock}
              className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 text-xs font-bold border border-white/12 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              title="נעל ממשק נסתר וחזור לתצוגה רגילה"
            >
              <Lock className="w-4 h-4 text-[#e2b857]" />
              <span>נעל ממשק נסתר</span>
            </button>
          </div>
        </div>

        {/* Navigation sub-tabs inside Master Admin panel */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => setSubTab('voices-systems')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              subTab === 'voices-systems'
                ? 'btn-glow'
                : 'glass-subcard text-slate-300 hover:text-white'
            }`}
          >
            <Phone className="w-4 h-4" />
            <span>קווים, מפתחות וקרדיטים (<span className="tabular-nums">{systemsList.length}</span>)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('unlock-line')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              subTab === 'unlock-line'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/45 shadow-lg shadow-emerald-950/40'
                : 'glass-subcard text-slate-300 hover:text-white'
            }`}
          >
            <Unlock className="w-4 h-4 text-emerald-400" />
            <span>פתיחת הקלטות ושמיעה לכולם</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('caller-whitelist')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              subTab === 'caller-whitelist'
                ? 'bg-[#e2b857]/20 text-[#f3d285] border border-[#e2b857]/45 shadow-lg shadow-black/40'
                : 'glass-subcard text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4 text-[#e2b857]" />
            <span>מורשי טלפוניה ומנהלי שלוחה 8 (<span className="tabular-nums">{permissions.length}</span>)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('payment-settings');
              fetchPaymentSettings();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              subTab === 'payment-settings'
                ? 'btn-glow'
                : 'glass-subcard text-slate-300 hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>הגדרות סליקה, בנק ואשראי</span>
          </button>
        </div>
      </div>

      {/* Global Alerts */}
      {systemsMessage && (
        <div className="p-3.5 bg-emerald-950/45 border border-emerald-500/35 rounded-2xl text-xs text-emerald-200 flex items-center gap-2 animate-fade-up">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{systemsMessage}</span>
        </div>
      )}

      {installError && (
        <div className="p-3.5 bg-rose-950/45 border border-rose-500/35 rounded-2xl text-xs text-rose-200 flex items-center justify-between animate-fade-up">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{installError}</span>
          </div>
          <button type="button" onClick={() => setInstallError(null)} className="text-rose-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: System Voice Permissions Matrix */}
      {subTab === 'voices-systems' && (
        <div className="space-y-5 animate-fade-up">

          <div className="glass-card rounded-3xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Phone className="w-5 h-5 text-[#e2b857]" />
                  <span>כל הקווים והמערכות המורשים בפלטפורמה המאוחדת</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  ניהול הרשאות, סינכרון מפתח Gemini אחיד לשני המודלים וקביעת מנועי הקול המותרים לכל קו.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchSystemVoices(true)}
                  disabled={isLoadingSystems}
                  className="px-4 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 disabled:opacity-50 font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-all"
                  title="משוך עכשיו את כל המערכות, מערכות הבעלים, השלוחות והקולות משרת הטלפוניה"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isLoadingSystems ? 'animate-spin' : ''}`} />
                  <span>{isLoadingSystems ? 'מסנכרן מהטלפון...' : 'סנכרן הכל מהטלפון עכשיו'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveSystemVoices()}
                  disabled={isSavingSystems}
                  className="btn-glow px-4 py-2 disabled:opacity-50 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSavingSystems ? 'animate-spin' : ''}`} />
                  <span>{isSavingSystems ? 'שומר שינויים...' : 'שמור שינויים'}</span>
                </button>
              </div>
            </div>

            {/* Master Google AI Key & Unified Balance Management Card */}
            <div className="glass-subcard rounded-2xl p-5 space-y-4 border-[#e2b857]/25">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#e2b857]/15 border border-[#e2b857]/35 flex items-center justify-center text-[#e2b857] shrink-0 mt-0.5">
                    <Key className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-gold-gradient">
                        מפתח Google Gemini API אחיד וסבסוד קרדיטים לשני המודלים
                      </h4>
                      {masterKeyInfo?.hasKey ? (
                        <span className="text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 font-mono tabular-nums">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>פעיל: {masterKeyInfo.maskedKey}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] bg-amber-500/15 text-[#f3d285] border border-[#e2b857]/35 px-2 py-0.5 rounded-full font-bold">
                          טרם הוגדר מפתח מרכזי
                        </span>
                      )}
                      <span className="text-[10px] bg-white/[0.05] text-[#f3d285] border border-[#e2b857]/25 px-2 py-0.5 rounded-full font-semibold">
                        משותף למענה קולי + סינון פורום
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      מפתח אחד מסנכרן ומסבסד הן את מודל המענה הקולי והצ'אט והן את מודל הסינון והתמלול. <strong>אבטחה מלאה:</strong> המפתח נשמר בשרת המאובטח ואינו נחשף בקובצי השלוחות.
                    </p>
                  </div>
                </div>

                {/* Right Quick Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowPricingGuide(!showPricingGuide)}
                    className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#f3d285] border border-[#e2b857]/30 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-medium"
                    title="הסבר על מחירי גוגל ומתי המפתח חינם"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#e2b857]" />
                    <span>מתי המפתח חינם?</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchMasterKeyInfo}
                    disabled={isRefreshingKey}
                    className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/10 transition-colors cursor-pointer flex items-center gap-1.5 text-xs"
                    title="בדוק חיבור וסטטוס מכסה מול גוגל עכשיו"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingKey ? 'animate-spin text-[#e2b857]' : ''}`} />
                    <span>בדוק חיבור</span>
                  </button>

                  <a
                    href="https://console.cloud.google.com/billing"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors flex items-center gap-1.5 cursor-pointer"
                    title="פתח את מסך החיוב והיתרה הרשמית בחשבון Google Cloud שלך"
                  >
                    <span>יתרה ב-Google Cloud Billing</span>
                    <span className="text-[10px]">↗</span>
                  </a>
                </div>
              </div>

              {/* Pricing & Free Tier Explanation Guide Banner */}
              {showPricingGuide && (
                <div className="p-4 bg-black/40 border border-[#e2b857]/25 rounded-2xl text-xs space-y-3 animate-fade-up">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h5 className="font-bold text-[#f3d285] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#e2b857]" />
                      <span>איך עובד התמחור של Google Gemini ומתי המפתח חינם?</span>
                    </h5>
                    <button
                      type="button"
                      onClick={() => setShowPricingGuide(false)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-300 leading-relaxed text-[11px]">
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-1">
                      <span className="font-bold text-emerald-300 block text-xs">מתי מפתח גוגל הוא חינם (Free Tier)?</span>
                      <p>
                        כאשר מייצרים מפתח ב-Google AI Studio <strong>ללא חיבור כרטיס אשראי או פרויקט חיוב</strong>. במצב החינמי מקבלים עד 15 קריאות בדקה ו-1,500 קריאות ביום (ב-Gemini Flash) ללא עלות.
                      </p>
                    </div>

                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-1">
                      <span className="font-bold text-[#f3d285] block text-xs">מתי המפתח בתשלום (Pay-As-You-Go)?</span>
                      <p>
                        ברגע שמחברים אמצעי תשלום או קרדיט, המפתח הופך ל-<strong>Pay-As-You-Go</strong> ללא מגבלת 1,500 בקשות ביום, ובעלות של כ-0.27 ₪ למיליון טוקנים בשני המודלים יחד.
                      </p>
                    </div>
                  </div>

                  <div className="p-2.5 bg-[#e2b857]/10 border border-[#e2b857]/25 rounded-xl text-[11px] text-[#f3d285]">
                    <strong>איך מתעדכנת היתרה?</strong> גוגל מגנה על פרטי החיוב במסוף Google Cloud Billing. ניתן לעקוב כאן אחר הצריכה המשולבת של שני המודלים ולהזין את תקרת היתרה למעקב מדויק.
                  </div>
                </div>
              )}

              {/* Live Status & Unified Balance Breakdown Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                <div className="p-3 bg-black/35 border border-white/10 rounded-xl flex items-center gap-2.5">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    masterKeyInfo?.pingStatus === 'active'
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                      : masterKeyInfo?.pingStatus === 'quota_exhausted'
                      ? 'bg-amber-400'
                      : 'bg-[#e2b857]'
                  }`} />
                  <div>
                    <span className="text-slate-400 text-[10px] block leading-none mb-0.5">סטטוס אימות ומכסה משולבת:</span>
                    <span className="font-bold text-white text-[11px] block">
                      {masterKeyInfo?.statusMessage || 'מפתח מוזן ומקושר'}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-black/35 border border-white/10 rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#e2b857] shrink-0" />
                    <div>
                      <span className="text-slate-400 text-[10px] block leading-none mb-0.5">מעקב קרדיט ויתרה אחידה:</span>
                      {masterKeyInfo?.stats?.hasUserSetBalance ? (
                        <span className="font-bold text-emerald-300 text-[11px] block tabular-nums">
                          נותרו ~{masterKeyInfo.stats.userCustomBalanceIls.toFixed(2)} ₪
                        </span>
                      ) : (
                        <span className="font-bold text-[#f3d285] text-[11px] block">
                          Pay-As-You-Go (לפי צריכה)
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsEditingBalance(!isEditingBalance)}
                    className="text-[10px] text-[#e2b857] hover:text-[#f3d285] underline cursor-pointer shrink-0"
                  >
                    {isEditingBalance ? 'סגור' : 'הגדר יתרה'}
                  </button>
                </div>

                <div className="p-3 bg-black/35 border border-white/10 rounded-xl flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-[#e2b857] shrink-0" />
                    <div>
                      <span className="text-slate-400 text-[10px] block leading-none mb-0.5">צריכה משולבת (קולי + סינון):</span>
                      <span className="font-bold text-slate-100 text-[11px] block tabular-nums">
                        {masterKeyInfo?.stats?.totalRequests || 0} בקשות (טלפון: {masterKeyInfo?.stats?.phoneTotalMessages || 0} | אתר: {masterKeyInfo?.stats?.webAppRequests || 0})
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5 tabular-nums">
                        עלות מצטברת: ~{masterKeyInfo?.stats?.estimatedCostIls || 0} ₪ (עודכן: {masterKeyInfo?.stats?.lastUpdated || 'עכשיו'})
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={fetchMasterKeyInfo}
                    disabled={isRefreshingKey}
                    className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-[#e2b857] transition-colors shrink-0 cursor-pointer"
                    title="בדוק ורענן כמות הודעות מול ימות המשיח עכשיו"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingKey ? 'animate-spin text-[#e2b857]' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Editable Balance Input Form */}
              {isEditingBalance && (
                <div className="p-3 bg-[#e2b857]/10 border border-[#e2b857]/30 rounded-xl flex flex-col sm:flex-row items-center gap-2 text-xs animate-fade-up">
                  <span className="text-slate-200 text-[11px] shrink-0">
                    הזן את היתרה שנותרה בחשבון הגוגל המרכזי (בשקלים):
                  </span>
                  <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                    <input
                      type="number"
                      step="0.01"
                      value={customBalanceInput}
                      onChange={(e) => setCustomBalanceInput(e.target.value)}
                      placeholder="לדוגמה: 45 או 80"
                      className="glass-input rounded-lg px-2.5 py-1 text-xs w-28 tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={handleSaveBudget}
                      disabled={isSavingBudget}
                      className="btn-glow px-3 py-1 rounded-lg text-xs cursor-pointer disabled:opacity-50"
                    >
                      {isSavingBudget ? 'שומר...' : 'שמור יתרה למעקב'}
                    </button>
                  </div>
                </div>
              )}

              {/* Key Input & Bulk Apply Action */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Key className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <input
                    type="text"
                    value={masterKeyInput}
                    onChange={(e) => setMasterKeyInput(e.target.value)}
                    placeholder="הזן כאן מפתח Google Gemini API מאוחד לשני המודלים (AIzaSy...)"
                    className="glass-input w-full rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#f3d285] font-mono"
                    dir="ltr"
                  />
                </div>

                {masterKeyInfo?.hasEnvKey && masterKeyInfo.effectiveKey !== masterKeyInput && (
                  <button
                    type="button"
                    onClick={() => {
                      if (masterKeyInfo.effectiveKey) {
                        setMasterKeyInput(masterKeyInfo.effectiveKey);
                        handleBulkApplyMasterKey(masterKeyInfo.effectiveKey);
                      }
                    }}
                    disabled={isApplyingBulkKey}
                    className="px-3 py-2.5 bg-white/[0.05] hover:bg-white/[0.1] text-[#f3d285] border border-[#e2b857]/30 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    title="השתמש במפתח הקיים בשרת והחל אותו על כלל המערכות"
                  >
                    <span>העתק מפתח שרת</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleBulkApplyMasterKey()}
                  disabled={isApplyingBulkKey || (!masterKeyInput.trim() && !masterKeyInfo?.hasKey)}
                  className="btn-glow px-5 py-2.5 disabled:opacity-50 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <Sparkles className={`w-4 h-4 ${isApplyingBulkKey ? 'animate-spin' : ''}`} />
                  <span>{isApplyingBulkKey ? 'מסנכרן מפתח לכל המערכות...' : 'החל מפתח מאוחד על כל המערכות'}</span>
                </button>
              </div>

              {/* Feedback Notifications */}
              {bulkKeySuccessMsg && (
                <div className="p-3 bg-emerald-500/15 border border-emerald-500/35 rounded-xl text-xs text-emerald-300 flex items-center gap-2 font-medium animate-fade-up">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{bulkKeySuccessMsg}</span>
                </div>
              )}
              {bulkKeyErrorMsg && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/35 rounded-xl text-xs text-rose-300 flex items-center gap-2 font-medium animate-fade-up">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{bulkKeyErrorMsg}</span>
                </div>
              )}
            </div>

            {/* Admin Policy: Enforce Voice Engine Across ALL Systems */}
            <div className="glass-subcard p-4 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#e2b857]" />
                  <span className="text-xs font-bold text-white">מדיניות מנועי קול גורפת לכלל המערכות (שני המודלים):</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  קבע בלחיצה אחת אילו מנועי קול יהיו זמינים במענה הקולי ובסינון הפורום
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { id: 'all', title: 'הכל מותר (גוגל + חינמי + ימות)', badge: 'אישור מלא' },
                  { id: 'gemini_only', title: 'רק קולות גוגל (Gemini AI בלבד)', badge: 'איכות AI HD' },
                  { id: 'edge_only', title: 'רק קולות חינמיים (Edge Neural)', badge: 'ללא עלות ענן' },
                  { id: 'yemot_only', title: 'רק הקראת ימות המשיח (TTS)', badge: 'מובנה קו' },
                ].map((btn) => {
                  const isCurrent = activeBulkVoiceMode === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={isApplyingBulkVoice}
                      onClick={() => handleBulkSetVoiceProvider(btn.id as any)}
                      className={`p-3.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 group ${
                        isCurrent
                          ? 'bg-[#e2b857]/12 border-[#e2b857]/60 ring-1 ring-[#e2b857]/40 shadow-lg'
                          : 'bg-black/35 hover:bg-white/[0.04] border-white/10'
                      } disabled:opacity-50`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-[10px] text-[#f3d285] font-semibold">{btn.badge}</span>
                        {isCurrent ? (
                          <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>פעיל</span>
                          </span>
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-slate-700 group-hover:bg-[#e2b857] transition-colors" />
                        )}
                      </div>
                      <span className="text-xs font-bold text-white group-hover:text-[#f3d285] leading-snug">
                        {btn.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 24-Hour Free Trial Registrations Tracker Card */}
            <div className="glass-subcard p-4 rounded-2xl space-y-3 border-[#e2b857]/20">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#e2b857]/15 border border-[#e2b857]/30 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-[#e2b857]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-xs sm:text-sm flex items-center gap-2 flex-wrap">
                      <span>הרשמות לניסיון חינם של יממה (24 שעות)</span>
                      <span className="text-[10px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/35 px-2 py-0.5 rounded-full font-bold tabular-nums">
                        {trialStats?.totalClaimed ?? 0} מערכות נרשמו
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      מעקב בזמן אמת אחר מערכות שניצלו את יום הניסיון החינמי בפלטפורמה ובשלוחות הטלפון
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyTrialsFilter(!onlyTrialsFilter)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 border ${
                      onlyTrialsFilter
                        ? 'btn-glow'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#f3d285] border-[#e2b857]/30'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{onlyTrialsFilter ? 'מציג רק מערכות בניסיון ✓' : 'סנן: הצג רק נרשמות לניסיון'}</span>
                  </button>
                </div>
              </div>

              {/* Stat breakdown badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                <div className="p-2.5 bg-black/35 border border-white/10 rounded-xl flex items-center justify-between">
                  <span className="text-slate-400 text-[11px]">סה"כ נרשמו לניסיון:</span>
                  <span className="font-bold text-white text-xs bg-white/[0.06] px-2.5 py-0.5 rounded-lg border border-white/10 tabular-nums">
                    {trialStats?.totalClaimed ?? systemsList.filter(s => s.isTrial || s.trialClaimed).length}
                  </span>
                </div>

                <div className="p-2.5 bg-emerald-950/25 border border-emerald-500/30 rounded-xl flex items-center justify-between">
                  <span className="text-emerald-300 text-[11px] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>פעילות כעת (תוך 24 שעות):</span>
                  </span>
                  <span className="font-bold text-emerald-200 text-xs bg-emerald-950/70 px-2.5 py-0.5 rounded-lg border border-emerald-500/35 tabular-nums">
                    {trialStats?.activeCount ?? systemsList.filter(s => (s.isTrial || s.trialClaimed) && s.isAuthorized).length}
                  </span>
                </div>

                <div className="p-2.5 bg-black/35 border border-white/10 rounded-xl flex items-center justify-between">
                  <span className="text-slate-400 text-[11px]">הסתיימו (עברו 24 שעות):</span>
                  <span className="font-bold text-slate-300 text-xs bg-white/[0.04] px-2.5 py-0.5 rounded-lg border border-white/10 tabular-nums">
                    {trialStats?.expiredCount ?? systemsList.filter(s => (s.isTrial || s.trialClaimed) && !s.isAuthorized).length}
                  </span>
                </div>
              </div>
            </div>

            {/* Search & Owner Filter Bar for Systems */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-black/35 p-3 rounded-2xl border border-white/10">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={systemsSearchQuery}
                  onChange={(e) => setSystemsSearchQuery(e.target.value)}
                  placeholder="חפש מערכת לפי מספר קו, שלוחה או קול (למשל: 0772610845, Achird)..."
                  className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => { setOwnerFilter('all'); setOnlyTrialsFilter(false); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                    ownerFilter === 'all' && !onlyTrialsFilter
                      ? 'btn-glow'
                      : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
                  }`}
                >
                  כל המערכות ({systemsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setOwnerFilter(ownerFilter === 'owners' ? 'all' : 'owners'); setOnlyTrialsFilter(false); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer tabular-nums ${
                    ownerFilter === 'owners'
                      ? 'btn-glow'
                      : 'bg-white/[0.04] text-[#f3d285] border-[#e2b857]/30 hover:bg-white/[0.08]'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>מערכות בעלים ({systemsList.filter(s => s.isOwnerSystem).length})</span>
                </button>
              </div>
            </div>

            {/* Systems List Cards */}
            <div className="space-y-3">
              {systemsList
                .filter((s) => {
                  if (onlyTrialsFilter && !(s.isTrial || s.trialClaimed)) return false;
                  if (ownerFilter === 'owners' && !s.isOwnerSystem) return false;
                  if (systemsSearchQuery.trim()) {
                    const q = systemsSearchQuery.trim().toLowerCase();
                    const matchSys = s.sys.toLowerCase().includes(q);
                    const matchName = (s.name || '').toLowerCase().includes(q);
                    const matchNotes = (s.notes || '').toLowerCase().includes(q);
                    return matchSys || matchName || matchNotes;
                  }
                  return true;
                })
                .map((item) => {
                const isCurrentActive = item.sys === system.sys;
                const hasGemini = item.allowedVoiceProviders?.includes('gemini');
                const hasEdge = item.allowedVoiceProviders?.includes('edge');
                const hasYemot = item.allowedVoiceProviders?.includes('yemot');

                return (
                  <div
                    key={item.sys}
                    className={`glass-subcard p-4 rounded-2xl transition-all ${
                      isCurrentActive
                        ? 'border-[#e2b857]/55 bg-[#e2b857]/[0.06] shadow-lg shadow-[#e2b857]/10'
                        : item.isOwnerSystem
                        ? 'border-[#e2b857]/30'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

                      {/* System Info & Phone Badges */}
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                          isCurrentActive
                            ? 'bg-[#e2b857]/20 border-[#e2b857]/50 text-[#f3d285]'
                            : item.isOwnerSystem
                            ? 'bg-[#e2b857]/12 border-[#e2b857]/30 text-[#e2b857]'
                            : 'bg-white/[0.04] border-white/10 text-slate-300'
                        }`}>
                          {item.isOwnerSystem ? <Crown className="w-5 h-5 text-[#e2b857]" /> : <Phone className="w-5 h-5" />}
                        </div>
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-sm text-white tracking-wider tabular-nums">{item.sys}</span>
                            {item.name && item.name !== `מערכת ${item.sys}` && (
                              <span className="text-xs font-bold text-[#f3d285]">{item.name}</span>
                            )}
                            {isCurrentActive && (
                              <span className="text-[10px] bg-[#e2b857]/20 text-[#f3d285] border border-[#e2b857]/40 px-2 py-0.5 rounded-full font-bold">
                                המערכת הפעילה כעת
                              </span>
                            )}
                            {item.isOwnerSystem && (
                              <span className="text-[10px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/35 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <Crown className="w-3 h-3 text-[#e2b857]" />
                                <span>מערכת בעלים בטלפון</span>
                              </span>
                            )}
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              item.isAuthorized
                                ? (item.isTrial ? 'bg-amber-500/15 text-[#f3d285] border-[#e2b857]/35' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35')
                                : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                            }`}>
                              {item.isAuthorized ? (item.isTrial ? 'יום ניסיון חינם' : 'מורשית במודל') : 'ללא הרשאה (ממתינה לאישור)'}
                            </span>
                            {item.source === 'phone' && (
                              <span className="text-[10px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/30 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                <span>הוגדר בשלוחה הקולית בקו</span>
                              </span>
                            )}
                            {item.source === 'both' && (
                              <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>מסונכרן בטלפון ובאפליקציה</span>
                              </span>
                            )}
                            {item.hasApiKey && (
                              <span className="text-[10px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/35 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <Key className="w-3 h-3 text-[#e2b857]" />
                                <span>מפתח AI מקושר</span>
                              </span>
                            )}
                          </div>

                          {/* Validity, Password, Owner, Extensions, Voices & Filter Rules Details */}
                          <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 border border-white/10 text-slate-300">
                              <Clock className="w-3 h-3 text-[#e2b857]" />
                              <span>תוקף: <strong className="tabular-nums">{item.validity || 'ללא הגבלת זמן'}</strong></span>
                            </span>

                            {/* Password Display */}
                            <button
                              type="button"
                              onClick={() => setPasswordDialog({ isOpen: true, sys: item.sys, password: item.password || '' })}
                              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg border font-mono text-[11px] cursor-pointer transition-colors ${
                                item.password
                                  ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300 hover:bg-emerald-900/50'
                                  : item.hasPassword
                                  ? 'bg-amber-950/35 border-[#e2b857]/35 text-[#f3d285] hover:bg-amber-900/40'
                                  : 'bg-black/35 border-white/10 text-slate-400 hover:text-white'
                              }`}
                              title="לחץ להצגה או שינוי סיסמת ניהול המערכת בימות המשיח"
                            >
                              <KeyRound className="w-3 h-3 shrink-0" />
                              <span>
                                סיסמה: <strong>{item.password ? item.password : item.hasPassword ? 'מוגדרת בטלפון (לחץ לעדכון)' : 'לא הוגדרה'}</strong>
                              </span>
                            </button>

                            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] ${
                              item.isOwnerSystem
                                ? 'bg-[#e2b857]/12 border-[#e2b857]/35 text-[#f3d285] font-bold'
                                : 'bg-black/35 border-white/10 text-slate-400'
                            }`}>
                              <Crown className="w-3 h-3 text-[#e2b857]" />
                              <span>בעלים: <strong>{item.isOwnerSystem ? 'מערכת בעלים ראשית/מורשית' : 'לקוח רגיל'}</strong></span>
                            </span>

                            {item.extensions && (
                              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono bg-black/35 px-2.5 py-1 rounded-lg border border-white/10 text-slate-300 tabular-nums">
                                <span title="שלוחת הקלטה">הקלטה: <strong className="text-[#f3d285]">{item.extensions.rec || 'לא הוגדרה'}</strong></span>
                                <span className="text-slate-600">|</span>
                                <span title="שלוחת ניהול סינון">ניהול: <strong className="text-[#e2b857]">{item.extensions.adm || 'לא הוגדרה'}</strong></span>
                                <span className="text-slate-600">|</span>
                                <span title="שלוחת יעד להודעות מאושרות">יעד מאושרות: <strong className="text-emerald-300">{item.extensions.tgtOk || 'לא הוגדרה'}</strong></span>
                                <span className="text-slate-600">|</span>
                                <span title="שלוחת יעד להודעות ממתינות">ממתינות: <strong className="text-amber-300">{item.extensions.tgtPend || 'לא הוגדרה'}</strong></span>
                                <span className="text-slate-600">|</span>
                                <span title="ארכיון מאושרות / דחויות">ארכיון: <strong className="text-slate-200">{item.extensions.arcOk || '-'}/{item.extensions.arcNo || '-'}</strong></span>
                                {item.extensions.sysMsg !== undefined && (
                                  <>
                                    <span className="text-slate-600">|</span>
                                    <span>הודעת מערכת: <strong className={item.extensions.sysMsg ? 'text-emerald-300' : 'text-slate-400'}>{item.extensions.sysMsg ? item.extensions.sysMsg : 'כבוי'}</strong></span>
                                  </>
                                )}
                              </div>
                            )}

                            {item.voices && (item.voices.menu || item.voices.msg || item.voices.rsn) && (
                              <div className="flex items-center gap-1.5 flex-wrap text-[11px] bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/10 text-slate-200">
                                <Volume2 className="w-3 h-3 text-[#e2b857]" />
                                <span>תפריט: <strong>{formatVoiceDisplay(item.voices.menu)}</strong></span>
                                <span className="text-slate-500">•</span>
                                <span>הודעות: <strong>{formatVoiceDisplay(item.voices.msg)}</strong></span>
                                <span className="text-slate-500">•</span>
                                <span>פסילה: <strong>{formatVoiceDisplay(item.voices.rsn)}</strong></span>
                              </div>
                            )}

                            {/* Live Filter Rules Summary Badge */}
                            <button
                              type="button"
                              onClick={() => handleOpenSetupDialog(item)}
                              className="flex items-center gap-1.5 text-[11px] bg-[#e2b857]/12 hover:bg-[#e2b857]/20 px-2.5 py-1 rounded-lg border border-[#e2b857]/35 text-[#f3d285] cursor-pointer transition-colors"
                              title="לחץ לצפייה ועריכת כל הגדרות הסינון של המערכת"
                            >
                              <Sliders className="w-3 h-3 text-[#e2b857]" />
                              <span>הגדרות סינון: <strong className="tabular-nums">{item.rules?.length ?? item.rulesCount ?? 0} כללים</strong></span>
                            </button>
                          </div>

                          {/* Inline Preview of Filter Rules if present */}
                          {Array.isArray(item.rules) && item.rules.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-1.5">
                              {item.rules.slice(0, 4).map((r, rIdx) => (
                                <span
                                  key={rIdx}
                                  className={`text-[10px] px-2 py-0.5 rounded-md border ${
                                    r.k === 'topic'
                                      ? 'bg-sky-950/40 border-sky-500/35 text-sky-200'
                                      : r.k === 'allow'
                                      ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
                                      : r.k === 'notify'
                                      ? 'bg-[#e2b857]/15 border-[#e2b857]/35 text-[#f3d285]'
                                      : 'bg-rose-950/40 border-rose-500/35 text-rose-200'
                                  }`}
                                >
                                  <strong>{r.k === 'topic' ? 'נושא:' : r.k === 'allow' ? 'מותר:' : r.k === 'notify' ? 'צינתוק:' : 'אסור:'}</strong> {r.t}
                                </span>
                              ))}
                              {item.rules.length > 4 && (
                                <span className="text-[10px] text-slate-400 px-1.5 py-0.5 tabular-nums">
                                  +{item.rules.length - 4} נוספים...
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Controls & Voice Engine Toggles */}
                      <div className="flex flex-wrap items-center gap-2">

                        {/* 1-Click Full System Switch */}
                        {onManageSystemAsAdmin && !isCurrentActive && (
                          <button
                            type="button"
                            onClick={() => onManageSystemAsAdmin(item.sys, item.password)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 flex items-center gap-1.5 transition-all cursor-pointer"
                            title="כנס למערכת זו כמנהל המערכת הראשי וצפה/שנה את כל הלשוניות שלה"
                          >
                            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                            <span>נהל מערכת זו כעת</span>
                          </button>
                        )}

                        {/* Gemini AI Voice Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleVoiceProvider(item.sys, 'gemini')}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                            hasGemini
                              ? 'bg-[#e2b857]/15 text-[#f3d285] border-[#e2b857]/40'
                              : 'bg-black/35 text-slate-500 border-white/10 line-through opacity-60 hover:opacity-100'
                          }`}
                          title="הפעל או נטרל קולות בינה מלאכותית Gemini עבור מערכת זו"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#e2b857]" />
                          <span>Gemini AI</span>
                          {hasGemini ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                        </button>

                        {/* Edge Neural Voice Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleVoiceProvider(item.sys, 'edge')}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                            hasEdge
                              ? 'bg-sky-500/15 text-sky-200 border-sky-500/35'
                              : 'bg-black/35 text-slate-500 border-white/10 line-through opacity-60 hover:opacity-100'
                          }`}
                          title="הפעל או נטרל קולות Edge Neural עבור מערכת זו"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                          <span>Edge Neural</span>
                          {hasEdge ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                        </button>

                        {/* Yemot TTS Voice Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleVoiceProvider(item.sys, 'yemot')}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                            hasYemot
                              ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35'
                              : 'bg-black/35 text-slate-500 border-white/10 line-through opacity-60 hover:opacity-100'
                          }`}
                          title="הפעל או נטרל הקראת TTS של ימות המשיח"
                        >
                          <Radio className="w-3.5 h-3.5 text-emerald-400" />
                          <span>ימות</span>
                          {hasYemot ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                        </button>

                        {/* Action: Edit Extensions, Voices & Filter Rules (Setup) */}
                        <button
                          type="button"
                          onClick={() => handleOpenSetupDialog(item)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/12 flex items-center gap-1 transition-all cursor-pointer"
                          title="ערוך שלוחות, קולות, סיסמה והגדרות סינון עבור מערכת זו"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#e2b857]" />
                          <span>ערוך שלוחות, קולות וסינון</span>
                        </button>

                        {/* Action: Toggle Owner System */}
                        <button
                          type="button"
                          onClick={() => handleToggleOwnerSystem(item.sys, !item.isOwnerSystem)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1 transition-all cursor-pointer ${
                            item.isOwnerSystem
                              ? 'bg-[#e2b857]/20 hover:bg-[#e2b857]/30 text-[#f3d285] border-[#e2b857]/40'
                              : 'bg-black/35 hover:bg-white/[0.06] text-slate-400 border-white/10'
                          }`}
                          title={item.isOwnerSystem ? 'מערכת בעלים בטלפון - לחץ להסרת הרשאת בעלים' : 'הפוך למערכת בעלים בטלפון'}
                        >
                          <Crown className="w-3.5 h-3.5 text-[#e2b857]" />
                          <span>בעלים</span>
                        </button>

                        {/* Action: Set Validity Days */}
                        <button
                          type="button"
                          onClick={() => handleSetSystemValidity(item.sys, item.daysRemaining)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-black/35 hover:bg-white/[0.06] text-slate-300 border border-white/10 flex items-center gap-1 transition-all cursor-pointer"
                          title="עדכן או הארך את מספר הימים לתוקף המערכת (0 = ללא הגבלה)"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#e2b857]" />
                          <span>תוקף</span>
                        </button>

                        {/* Action: Toggle Active / Inactive */}
                        <button
                          type="button"
                          onClick={() => handleToggleSystemActive(item.sys, !item.isAuthorized)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1 transition-all cursor-pointer ${
                            item.isAuthorized
                              ? 'bg-rose-950/25 hover:bg-rose-950/45 text-rose-300 border-rose-500/30'
                              : 'bg-emerald-950/25 hover:bg-emerald-950/45 text-emerald-300 border-emerald-500/30'
                          }`}
                          title={item.isAuthorized ? 'השבת מערכת זו' : 'הפעל מערכת זו'}
                        >
                          {item.isAuthorized ? 'השבת' : 'הפעל'}
                        </button>

                        {/* Action: Set / Change Password */}
                        <button
                          type="button"
                          onClick={() => handleSetSystemPassword(item.sys)}
                          className="p-1.5 rounded-xl bg-black/35 hover:bg-white/[0.08] text-slate-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
                          title="הגדר או שנה סיסמת מערכת"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>

                        {/* Action: Set Specific AI Key */}
                        <button
                          type="button"
                          onClick={() => handleSetSingleSystemApiKey(item.sys, item.apiKey)}
                          className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                            item.hasApiKey
                              ? 'bg-[#e2b857]/15 text-[#f3d285] border-[#e2b857]/40 hover:bg-[#e2b857]/25'
                              : 'bg-black/35 text-slate-400 hover:text-white border-white/10 hover:bg-white/[0.08]'
                          }`}
                          title={item.hasApiKey ? 'מפתח AI מקושר - לחץ לעריכה' : 'הגדר מפתח AI ייעודי למערכת זו'}
                        >
                          <Key className="w-3.5 h-3.5" />
                        </button>

                        {/* Action: Authorize / Refresh in Model */}
                        <button
                          type="button"
                          onClick={() => handleAuthorizeExistingSystem(item.sys)}
                          disabled={isAuthorizingModel}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#e2b857]/15 hover:bg-[#e2b857]/25 text-[#f3d285] border border-[#e2b857]/35 flex items-center gap-1 transition-all cursor-pointer"
                          title="רענן וקשר שלוחות במודל ה-AI"
                        >
                          <Zap className={`w-3.5 h-3.5 text-[#e2b857] ${isAuthorizingModel ? 'animate-spin' : ''}`} />
                          <span>אשר במודל</span>
                        </button>

                        {/* Delete System */}
                        {!isCurrentActive && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSystem(item.sys)}
                            className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
                            title="מחק מערכת זו ובטל רישוי"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>

            {/* Model Authorization Status Messages */}
            {modelAuthSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2.5 shadow-lg animate-fade-up">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{modelAuthSuccessMsg}</span>
              </div>
            )}
            {modelAuthErrorMsg && (
              <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2.5 shadow-lg animate-fade-up">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{modelAuthErrorMsg}</span>
              </div>
            )}

            {/* Phone-Style Authorization Creator */}
            <div className="glass-subcard border-[#e2b857]/25 rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#e2b857]/15 border border-[#e2b857]/35 flex items-center justify-center text-[#e2b857]">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">יצירת הרשאה למערכת חדשה בפלטפורמה</h4>
                  <p className="text-xs text-slate-400">הגדרה זהה לשלוחה הטלפונית (מערכת, תוקף, קולות גוגל ושלוחות מורשות)</p>
                </div>
              </div>

              <form onSubmit={handleAddSystem} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      מספר מערכת ימות המשיח: *
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="הזן מספר מערכת"
                      required
                      value={newSystemNumber}
                      onChange={(e) => setNewSystemNumber(e.target.value.replace(/\D/g, ''))}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs text-left font-mono tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      שם המערכת / שם הקו: *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="למשל: קו שיעורי תורה / מוקד"
                      value={newSystemName}
                      onChange={(e) => setNewSystemName(e.target.value)}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      תוקף ההרשאה במודל:
                    </label>
                    <select
                      value={newSystemDays}
                      onChange={(e) => setNewSystemDays(Number(e.target.value))}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value={0}>ללא הגבלת זמן (לצמיתות)</option>
                      <option value={30}>30 ימים (חודש)</option>
                      <option value={90}>90 ימים (רבעון)</option>
                      <option value={180}>180 ימים (חצי שנה)</option>
                      <option value={365}>365 ימים (שנה)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      שלוחת הקלטה במערכת שלו:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="1"
                      value={newSystemRecExt}
                      onChange={(e) => setNewSystemRecExt(e.target.value)}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-left"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={newSystemAllowGoogle}
                      onChange={(e) => setNewSystemAllowGoogle(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#e2b857] bg-black/50 border-white/20"
                    />
                    <span>אפשר גם קולות פרימיום של גוגל (Gemini Flash & Google TTS)</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isAuthorizingModel || !newSystemNumber}
                    className="btn-glow w-full sm:w-auto px-5 py-2.5 disabled:opacity-50 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Zap className={`w-4 h-4 ${isAuthorizingModel ? 'animate-spin' : ''}`} />
                    <span>{isAuthorizingModel ? 'יוצר הרשאה ומאשר במודל...' : 'צור והפעל הרשאה למערכת במודל'}</span>
                  </button>
                </div>
              </form>
            </div>

          </div>

        </div>
      )}

      {/* TAB 2: 1-Click Unlock All Callers ("אין למערכת הרשאה" resolution) */}
      {subTab === 'unlock-line' && (
        <div className="space-y-5 animate-fade-up">

          <div className="glass-card rounded-3xl p-6 border-emerald-500/30 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0 shadow-lg shadow-emerald-950/30">
                <Unlock className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-white">
                  פתיחת הקלטות ושמיעת הודעות לכלל הציבור (ביטול שגיאת "אין למערכת הרשאה")
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
                  אם מתקשרים מקישים להקלטה או שמיעה והמערכת אומרת להם קולית <strong>"אין למערכת הרשאה"</strong> או <strong>"אין לך הרשאה לשלוחה זו"</strong>, פעולה זו מסירה מיידית את כל קבצי ההגבלה (white_list.ini) משלוחת ההקלטה (<span className="tabular-nums">{settings.rec || '1'}</span>), משלוחת ההשמעה (<span className="tabular-nums">{settings.tgtOk || '2'}</span>) ומשורש המערכת.
                </p>
              </div>
            </div>

            <div className="glass-subcard p-4 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-sm text-white block tabular-nums">
                    מצב השלוחות במערכת {system.sys}:
                  </span>
                  <span className="text-xs text-emerald-400 mt-0.5 block">
                    הקלטה: פתוחה לכל המתקשרים • שמיעה: פתוחה לכל הציבור • ניהול (שלוחה {settings.adm || '8'}): מוגנת למנהלים בלבד
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleUnlockAllCallers}
                  disabled={isUnlockingAll}
                  className="w-full sm:w-auto px-5 py-3 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/45 font-black rounded-xl text-xs shadow-lg shadow-emerald-950/30 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  <Unlock className={`w-4 h-4 text-emerald-400 ${isUnlockingAll ? 'animate-spin' : ''}`} />
                  <span>{isUnlockingAll ? 'מבטל חסימות בימות המשיח...' : 'פתח הקלטות והשמעה לכולם בימות המשיח (הסר חסימות הרשאה)'}</span>
                </button>
              </div>

              {unlockReport && (
                <div className="p-3.5 bg-emerald-950/45 border border-emerald-500/40 rounded-xl space-y-2 animate-fade-up">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{unlockReport.message}</span>
                  </div>
                  {unlockReport.actions && unlockReport.actions.length > 0 && (
                    <ul className="text-[11px] text-emerald-200/90 list-disc list-inside space-y-0.5 pr-2">
                      {unlockReport.actions.map((act, idx) => (
                        <li key={idx}>{act}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-black/35 border border-white/10">
                <span className="font-bold text-slate-200 block mb-1">1. שלוחת הקלטה ({settings.rec || '1'})</span>
                <span className="text-slate-400 text-[11px]">נשארת ללא קובץ white_list.ini, כך שכל מתקשר מכל טלפון מקליט חופשי.</span>
              </div>
              <div className="p-3 rounded-xl bg-black/35 border border-white/10">
                <span className="font-bold text-slate-200 block mb-1">2. שלוחת השמעה ({settings.tgtOk || '2'})</span>
                <span className="text-slate-400 text-[11px]">פתוחה להאזנה חופשית לכלל הציבור להודעות המאושרות.</span>
              </div>
              <div className="p-3 rounded-xl bg-black/35 border border-white/10">
                <span className="font-bold text-slate-200 block mb-1">3. שלוחת ניהול ({settings.adm || '8'})</span>
                <span className="text-slate-400 text-[11px]">מוגנת ברשימת טלפוני המנהלים או סיסמה קולית לבחירתך.</span>
              </div>
            </div>

            {/* Direct Fix for unapproved extension */}
            <div className="mt-4 p-4 rounded-2xl bg-[#e2b857]/10 border border-[#e2b857]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-white block">
                  שומע "לשימוש בשירות פנו למנהל המערכת, שלוחה זו איננה מאושרת"?
                </span>
                <span className="text-[11px] text-[#f3d285]/90 mt-0.5 block">
                  משנה את שלוחת ההקלטה למודול מובנה (type=record) שאינו תלוי ברישיון API של ימות המשיח.
                </span>
              </div>
              <button
                type="button"
                onClick={handleFixUnapproved}
                disabled={isFixingUnapproved}
                className="btn-glow w-full sm:w-auto px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFixingUnapproved ? 'animate-spin' : ''}`} />
                <span>{isFixingUnapproved ? 'מגדיר...' : 'הגדר הקלטה מובנית ללא צורך ב-API'}</span>
              </button>
            </div>

            {fixSuccessMsg && (
              <div className="mt-3 p-3 bg-emerald-950/45 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{fixSuccessMsg}</span>
              </div>
            )}

          </div>

        </div>
      )}

      {/* TAB 3: Caller Whitelist & Extension 8 Managers */}
      {subTab === 'caller-whitelist' && (
        <div className="space-y-5 animate-fade-up">

          <div className="glass-card rounded-3xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#e2b857]" />
                  <span>מורשי טלפוניה ומנהלי שלוחה 8 (שלוחת הניהול הקולית)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  הגדר מספרי טלפון של מנהלים המורשים להיכנס לשלוחה {settings.adm || '8'} לאישור/דחיית הודעות וחסימת מספרים מטרידים.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleInstallPermissionsToYemot}
                  disabled={isInstalling}
                  className="btn-glow px-4 py-2 disabled:opacity-50 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isInstalling ? 'animate-spin' : ''}`} />
                  <span>{isInstalling ? 'מסנכרן בימות...' : 'סנכרן מורשים בימות'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCodePreview(true)}
                  className="px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-semibold rounded-xl text-xs border border-white/12 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#e2b857]" />
                  <span>קובץ white_list.ini</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-semibold rounded-xl text-xs border border-white/12 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ייצא CSV</span>
                </button>
              </div>
            </div>

            {/* Success alert */}
            {installSuccess && (
              <div className="p-3 bg-emerald-950/40 border border-emerald-500/35 rounded-xl text-xs text-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{installSuccess}</span>
                </div>
                <button type="button" onClick={() => setInstallSuccess(null)} className="text-emerald-400 hover:text-white cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Filter and Add Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="חפש לפי מספר טלפון או שם..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs pl-9"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="glass-input rounded-xl px-3 py-2 text-xs text-slate-200"
                >
                  <option value="all">כל התפקידים</option>
                  <option value="admin">מנהלי שלוחה 8</option>
                  <option value="recorder">מורשי הקלטה</option>
                  <option value="blocked">חסומים</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setCallerFormError(null); setShowAddModal(true); }}
                  className="btn-glow px-3 py-2 rounded-xl text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>הוסף מספר</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setCallerFormError(null); setShowBulkModal(true); }}
                  className="px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-semibold rounded-xl text-xs border border-white/12 flex items-center gap-1 cursor-pointer"
                >
                  <span>ייבוא מרוכז</span>
                </button>
              </div>
            </div>

            {/* Caller List Table */}
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/25">
              <table className="w-full text-right text-xs">
                <thead className="bg-black/45 text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">מספר טלפון</th>
                    <th className="py-2.5 px-3 font-semibold">שם / תיאור</th>
                    <th className="py-2.5 px-3 font-semibold">תפקיד</th>
                    <th className="py-2.5 px-3 font-semibold">סטטוס</th>
                    <th className="py-2.5 px-3 font-semibold text-center">פעולות</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredPermissions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                        לא נמצאו רשומות מורשים מתאימות
                      </td>
                    </tr>
                  ) : (
                    filteredPermissions.map((item) => (
                      <tr key={item.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-white text-left tabular-nums" dir="ltr">
                          {item.phone}
                        </td>
                        <td className="py-2.5 px-3 text-slate-200">
                          {item.name}
                          {item.notes && <span className="text-[10px] text-slate-500 block">{item.notes}</span>}
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={item.role}
                            onChange={(e) => handleChangeCallerRole(item.id, e.target.value as PermissionRole)}
                            className="glass-input rounded-lg px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="admin">מנהל (שלוחה 8)</option>
                            <option value="recorder">מורשה הקלטה</option>
                            <option value="listener">מורשה האזנה</option>
                            <option value="blocked">חסום</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleCallerActive(item.id)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                              item.isActive
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                : 'bg-white/[0.04] text-slate-400 border-white/10'
                            }`}
                          >
                            {item.isActive ? 'פעיל' : 'מושהה'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteCaller(item.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 rounded transition-colors cursor-pointer"
                            title="מחק"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

          </div>

        </div>
      )}

      {/* TAB 4: Payment, Credit Card & Bank Account Destination Settings */}
      {subTab === 'payment-settings' && (
        <div className="space-y-6 animate-fade-up" dir="rtl">

          {/* Header Card */}
          <div className="glass-card rounded-3xl p-6 border-[#e2b857]/30 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#e2b857]/15 border border-[#e2b857]/35 flex items-center justify-center text-[#e2b857] shadow-lg shadow-[#e2b857]/10 shrink-0">
                  <CreditCard className="w-6 h-6 text-[#e2b857]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-gold-gradient">
                      הגדרות סליקת אשראי, ביט וחשבון בנק לקבלת הכספים
                    </h3>
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                      paymentConfig.enabled
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-[#e2b857]/15 text-[#f3d285] border-[#e2b857]/35'
                    }`}>
                      {paymentConfig.enabled ? 'סליקה פעילה באפליקציה' : 'פתוח בחינם לכולם כעת (סליקה כבויה)'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
                    כרגע המערכת מוגדרת כברירת מחדל במצב <strong>חינם לכולם</strong> ללא חסימות או דרישת תשלום. כל הגדרות הסליקה, פייבוקס וחשבון הבנק שמורות ומוכנות כאן למטה להפעלה עתידית כשתבחרו להפעיל מסלולי תשלום מתקדמים.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSavePaymentSettings()}
                disabled={isSavingPaymentSettings}
                className="btn-glow w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <CheckCircle2 className={`w-4 h-4 ${isSavingPaymentSettings ? 'animate-spin' : ''}`} />
                <span>{isSavingPaymentSettings ? 'שומר הגדרות...' : 'שמור הגדרות סליקה ובנק'}</span>
              </button>
            </div>

            {!paymentConfig.enabled && (
              <div className="mt-4 p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-200">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    <strong>מצב גישה חופשית פעיל:</strong> כל המשתמשים וכל השלוחות נהנים כעת משימוש מלא בחינם בשני המודלים (מענה קולי AI + סינון פורומים) ללא מגבלת 24 שעות וללא חלון תשלום.
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-lg shrink-0">
                  מוכן להפעלה עתידית
                </span>
              </div>
            )}
          </div>

          {/* Feedback messages */}
          {paymentSettingsMessage && (
            <div className="p-4 bg-emerald-950/45 border border-emerald-500/40 rounded-2xl text-xs text-emerald-200 flex items-center gap-2.5 shadow-lg animate-fade-up">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{paymentSettingsMessage}</span>
            </div>
          )}

          {paymentSettingsError && (
            <div className="p-4 bg-rose-950/45 border border-rose-500/40 rounded-2xl text-xs text-rose-200 flex items-center justify-between gap-2.5 shadow-lg animate-fade-up">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{paymentSettingsError}</span>
              </div>
              <button type="button" onClick={() => setPaymentSettingsError(null)} className="text-rose-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* PayBox Action Messages */}
          {payboxActionMsg && (
            <div className="p-4 bg-emerald-950/50 border border-emerald-500/45 rounded-2xl text-xs text-emerald-200 flex items-center justify-between gap-2.5 shadow-lg animate-fade-up">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="font-bold">{payboxActionMsg}</span>
              </div>
              <button type="button" onClick={() => setPayboxActionMsg(null)} className="text-emerald-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {payboxActionError && (
            <div className="p-4 bg-rose-950/50 border border-rose-500/45 rounded-2xl text-xs text-rose-200 flex items-center justify-between gap-2.5 shadow-lg animate-fade-up">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span className="font-bold">{payboxActionError}</span>
              </div>
              <button type="button" onClick={() => setPayboxActionError(null)} className="text-rose-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 0. PAYBOX PENDING VERIFICATION QUEUE */}
          {(() => {
            const pendingList = (pendingRequests || []).filter(r => r && r.status === 'pending');
            return (
              <div className={`glass-card rounded-3xl p-5 transition-all ${
                pendingList.length > 0
                  ? 'border-[#e2b857]/55 bg-[#e2b857]/[0.04]'
                  : ''
              }`}>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className={`w-5 h-5 ${pendingList.length > 0 ? 'text-[#e2b857]' : 'text-slate-400'}`} />
                    <div>
                      <h4 className="text-sm font-black text-white flex items-center gap-2 flex-wrap">
                        <span>תור בקשות פייבוקס לאימות והפעלת קווים</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border tabular-nums ${
                          pendingList.length > 0
                            ? 'bg-[#e2b857]/20 text-[#f3d285] border-[#e2b857]/40'
                            : 'bg-white/[0.04] text-slate-400 border-white/10'
                        }`}>
                          {pendingList.length > 0 ? `${pendingList.length} בקשות ממתינות לאימותך` : 'אין בקשות ממתינות'}
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        הגנה מחמירה מפני קודים אקראיים: כאשר מנוי מקליד קוד מפייבוקס, הקו אינו מופעל אוטומטית אלא מועבר לכאן לבדיקתך ואישורך בלחיצה אחת
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => fetchPayboxData()}
                    disabled={isLoadingPayboxData}
                    className="text-xs bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 border border-white/12 transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#e2b857] ${isLoadingPayboxData ? 'animate-spin' : ''}`} />
                    <span>רענן תור</span>
                  </button>
                </div>

                {pendingList.length === 0 ? (
                  <div className="pt-4 text-center py-4">
                    <CheckCircle2 className="w-7 h-7 text-emerald-400/60 mx-auto mb-1.5" />
                    <p className="text-xs text-slate-300 font-medium">
                      כל הבקשות אומתו! אין כרגע לקוחות הממתינים לאישור תשלום.
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      לקוחות שמזינים קוד שאינו מוכר במאגר יופיעו כאן מיידית לאישורך, מבלי לקבל הרשאה ללא תשלום.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 pt-4">
                    {pendingList.map((req) => (
                      <div
                        key={req.id}
                        className="glass-subcard p-4 border-[#e2b857]/40 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white text-sm bg-black/40 border border-white/12 px-2 py-0.5 rounded-lg font-mono tabular-nums">
                              קו: {req.sys}
                            </span>
                            <span className="text-xs font-bold text-[#f3d285]">
                              {req.systemName || 'שם מערכת לא צוין'}
                            </span>
                            <span className="text-[10px] bg-white/[0.06] text-slate-200 border border-white/12 px-2 py-0.5 rounded-full font-bold">
                              {req.plan === 'yearly' ? 'מסלול שנתי (365 ימים)' : 'מסלול חודשי (30 ימים)'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-300 flex-wrap pt-0.5">
                            <div className="flex items-center gap-1.5 bg-[#e2b857]/12 border border-[#e2b857]/35 px-2.5 py-1 rounded-xl">
                              <span className="text-slate-400 text-[11px]">קוד אישור שהוזן:</span>
                              <span className="font-mono text-[#f3d285] font-black text-sm select-all tabular-nums">
                                {req.payboxCode}
                              </span>
                            </div>

                            <span className="text-slate-400 text-[11px] flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3 text-slate-500" />
                              <span>{req.requestedAt}</span>
                            </span>

                            {(req.payerName || req.payerPhone) && (
                              <span className="text-slate-400 text-[11px]">
                                {req.payerName ? `מאת: ${req.payerName}` : ''} {req.payerPhone ? `(${req.payerPhone})` : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 pt-2 md:pt-0">
                          <button
                            type="button"
                            disabled={processingPendingId === req.id}
                            onClick={() => handleApprovePending(req.id, req.sys, req.systemName)}
                            className="flex-1 md:flex-none px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                          >
                            <CheckCircle2 className={`w-4 h-4 ${processingPendingId === req.id ? 'animate-spin' : ''}`} />
                            <span>אשר תשלום והפעל קו</span>
                          </button>

                          <button
                            type="button"
                            disabled={processingPendingId === req.id}
                            onClick={() => handleRejectPending(req.id, req.sys)}
                            className="px-3 py-2 bg-black/40 hover:bg-rose-950/50 text-rose-400 hover:text-rose-300 border border-rose-500/30 hover:border-rose-500/60 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                            title="דחה בקשה"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Configuration Form */}
          <form onSubmit={handleSavePaymentSettings} className="space-y-6">

            {/* 1. Toggle Payment Methods Card */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-[#e2b857]" />
                  <h4 className="text-sm font-bold text-white">אפשרויות והפעלת אמצעי תשלום</h4>
                </div>
                {toggleFeedback && (
                  <span className="text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 rounded-full animate-fade-up">
                    {toggleFeedback}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                {/* Master Switch */}
                <div className={`glass-subcard p-4 rounded-2xl transition-all ${
                  paymentConfig.enabled ? 'border-[#e2b857]/45 bg-[#e2b857]/[0.06]' : ''
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">אפשרות תשלום באפליקציה</span>
                    <input
                      type="checkbox"
                      checked={paymentConfig.enabled}
                      onChange={(e) => handleTogglePaymentMethod('enabled', e.target.checked)}
                      className="w-4 h-4 accent-[#e2b857] rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    כאשר מסומן, מנהלי קווים יכולים לשלם באפליקציה כשתקופת הניסיון מסתיימת.
                  </p>
                </div>

                {/* PayBox Switch */}
                <div className={`glass-subcard p-4 rounded-2xl transition-all ${
                  paymentConfig.allowPaybox ? 'border-[#e2b857]/50 bg-[#e2b857]/[0.08]' : ''
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#e2b857]" />
                      <span>קבוצת פייבוקס (PayBox - 0 ₪ הקמה וחסוי 100%)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={paymentConfig.allowPaybox}
                      onChange={(e) => handleTogglePaymentMethod('allowPaybox', e.target.checked)}
                      className="w-4 h-4 accent-[#e2b857] rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    תשלום בכרטיס אשראי דרך קישור קבוצה חסוי של פייבוקס - ללא דמי הקמת מסוף וללא חשיפת פרטיך האישיים!
                  </p>
                </div>

                {/* Credit Card Switch */}
                <div className={`glass-subcard p-4 rounded-2xl transition-all ${
                  paymentConfig.allowCreditCard ? 'border-sky-500/40 bg-sky-500/[0.06]' : ''
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-sky-400" />
                      <span>כרטיס אשראי ישיר (טופס סליקה)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={paymentConfig.allowCreditCard}
                      onChange={(e) => handleTogglePaymentMethod('allowCreditCard', e.target.checked)}
                      className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    סליקת כרטיסי אשראי ישראליים ובינלאומיים (ויזה, מסטרקארד, ישראכרט) עם אימות מיידי.
                  </p>
                </div>

                {/* Bit Switch */}
                <div className={`glass-subcard p-4 rounded-2xl transition-all ${
                  paymentConfig.allowBit ? 'border-cyan-500/40 bg-cyan-500/[0.06]' : ''
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                      <span>אפליקציית ביט (Bit)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={paymentConfig.allowBit}
                      onChange={(e) => handleTogglePaymentMethod('allowBit', e.target.checked)}
                      className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    הצגת מספר הטלפון שלך להעברה מהירה באפליקציית ביט.
                  </p>
                </div>

                {/* Bank Transfer Switch */}
                <div className={`glass-subcard p-4 rounded-2xl transition-all ${
                  paymentConfig.allowBankTransfer ? 'border-emerald-500/40 bg-emerald-500/[0.06]' : ''
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>העברה בנקאית ישירה</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={paymentConfig.allowBankTransfer}
                      onChange={(e) => handleTogglePaymentMethod('allowBankTransfer', e.target.checked)}
                      className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    הצגת פרטי חשבון הבנק שלך להעברה בנקאית רגילה או זה"ב.
                  </p>
                </div>

              </div>

              {/* Anonymity & Privacy Assurance Banner */}
              <div className="p-3.5 bg-black/35 border border-[#e2b857]/25 rounded-2xl flex items-start gap-3 mt-3">
                <Lock className="w-4 h-4 text-[#e2b857] mt-0.5 shrink-0" />
                <div className="space-y-0.5 text-xs text-slate-300">
                  <span className="font-bold text-white block">שמירה על אנונימיות מוחלטת מול מנהלי הקווים:</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    כאשר משתמשים בפייבוקס או בסליקת אשראי ישירה (וביט/העברה בנקאית כבויים), <strong>אף לקוח אינו יכול לראות את מספר הטלפון שלך, את שמך הפרטי או את פרטי חשבון הבנק שלך!</strong> הכסף מועבר ישירות לחשבונך מאחורי הקלעים ללא כל חשיפה.
                  </p>
                </div>
              </div>

            </div>

            {/* 2. Pricing & Plans Card */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <Banknote className="w-5 h-5 text-[#e2b857]" />
                <h4 className="text-sm font-bold text-white">מחירון המנוי שיוצג למנהלי הקווים</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="glass-subcard p-4 rounded-2xl">
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    מחיר מנוי חודשי (₪ ל-30 ימים):
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={paymentConfig.monthlyPriceIls}
                      placeholder="הזן מחיר חודשי"
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setPaymentConfig({ ...paymentConfig, monthlyPriceIls: val });
                      }}
                      className="glass-input w-full rounded-xl px-4 py-2.5 font-mono text-base font-bold pl-14 tabular-nums"
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                      ₪ / חודש
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    המחיר הסטנדרטי להפעלת מערכת לחודש ימים מלא (30 ימי תוקף).
                  </span>
                </div>

                <div className="glass-subcard p-4 rounded-2xl">
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    מחיר מנוי שנתי מוזל (₪ ל-365 ימים):
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={paymentConfig.yearlyPriceIls}
                      placeholder="הזן מחיר שנתי"
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setPaymentConfig({ ...paymentConfig, yearlyPriceIls: val });
                      }}
                      className="glass-input w-full rounded-xl px-4 py-2.5 font-mono text-base font-bold pl-14 tabular-nums"
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                      ₪ / שנה
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    מחיר שנתי מוזל המעניק 12 חודשי שימוש רצופים (מומלץ 600 ₪ = 50 ₪ לחודש).
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Bank Account Destination Card */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">פרטי חשבון בנק לקבלת הכספים</h4>
                  <p className="text-[11px] text-slate-400">פרטי החשבון שאליו יופקדו הכספים מסליקת האשראי, העברות בנקאיות והעברות בביט</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">שם הבנק / קוד בנק:</label>
                  <input
                    type="text"
                    placeholder="למשל: בנק הפועלים (12) או לאומי (10)"
                    value={paymentConfig.bankDetails?.bankName || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), bankName: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">מספר סניף:</label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="למשל: 610"
                    value={paymentConfig.bankDetails?.branchNumber || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), branchNumber: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono text-left tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">מספר חשבון בנק:</label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="למשל: 123456"
                    value={paymentConfig.bankDetails?.accountNumber || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), accountNumber: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono text-left tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">שם המוטב / בעל החשבון:</label>
                  <input
                    type="text"
                    placeholder="שם העסק / שמך המלא"
                    value={paymentConfig.bankDetails?.accountHolder || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), accountHolder: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">מספר טלפון לקבלת כספים בביט (Bit):</label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="050-1234567"
                    value={paymentConfig.bankDetails?.phoneForBit || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), phoneForBit: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono text-left tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">הערות להעברה / הנחיה למפקיד:</label>
                  <input
                    type="text"
                    placeholder="למשל: יש לציין מספר מערכת בהערת ההעברה"
                    value={paymentConfig.bankDetails?.payoutNotes || ''}
                    onChange={(e) => setPaymentConfig({
                      ...paymentConfig,
                      bankDetails: { ...(paymentConfig.bankDetails || { bankName: '', branchNumber: '', accountNumber: '', accountHolder: '', phoneForBit: '', payoutNotes: '' }), payoutNotes: e.target.value }
                    })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  />
                </div>

              </div>
            </div>

            {/* 3b. PayBox Group Configuration */}
            <div className="glass-card border-[#e2b857]/30 rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <Sparkles className="w-5 h-5 text-[#e2b857]" />
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>חיבור קבוצת פייבוקס (PayBox)</span>
                    <span className="text-[10px] bg-[#e2b857]/15 text-[#f3d285] border border-[#e2b857]/35 px-2 py-0.5 rounded-full font-bold">
                      0 ₪ הקמה | 100% חסוי | כרטיסי אשראי
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    הפתרון המושלם לסליקה מיידית וחינמית לחלוטין ללא דמי הקמת מסוף וללא חשיפת פרטיך האישיים למנהלי הקווים
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">
                  קישור לקבוצת הפייבוקס שלך (PayBox Share Link):
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="url"
                      dir="ltr"
                      placeholder="https://payboxapp.page.link/..."
                      value={paymentConfig.payboxLink}
                      onChange={(e) => setPaymentConfig({ ...paymentConfig, payboxLink: e.target.value })}
                      onBlur={() => handleSavePayboxLink()}
                      className="glass-input w-full rounded-xl pr-9 pl-4 py-2.5 text-xs text-[#f3d285] font-mono text-left"
                    />
                    <Sparkles className="w-4 h-4 text-[#e2b857] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    disabled={isSavingPayboxLink}
                    onClick={() => handleSavePayboxLink()}
                    className="btn-glow px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Save className={`w-3.5 h-3.5 ${isSavingPayboxLink ? 'animate-spin' : ''}`} />
                    <span>{isSavingPayboxLink ? 'שומר...' : 'שמור קישור'}</span>
                  </button>
                </div>

                {payboxLinkSavedFeedback ? (
                  <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1 mt-1.5 animate-fade-up">
                    <Check className="w-3.5 h-3.5" />
                    <span>{payboxLinkSavedFeedback}</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    הקישור נשמר לצמיתות ונשאר קבוע גם לאחר סגירה ופתיחה. הלקוח לוחץ עליו ומשלם ישירות לקבוצה.
                  </span>
                )}
              </div>

              {/* PayBox Verification Mode Settings */}
              <div className="glass-subcard p-4 rounded-2xl space-y-3">
                <label className="block text-xs font-bold text-slate-200">
                  מדיניות אבטחה ואימות קודי אישור:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-all ${
                    paymentConfig.payboxVerificationMode !== 'pre_approved_only'
                      ? 'bg-[#e2b857]/12 border-[#e2b857]/50 text-white'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}>
                    <input
                      type="radio"
                      name="payboxMode"
                      checked={paymentConfig.payboxVerificationMode !== 'pre_approved_only'}
                      onChange={() => setPaymentConfig({ ...paymentConfig, payboxVerificationMode: 'pending_approval' })}
                      className="mt-0.5 accent-[#e2b857]"
                    />
                    <div className="text-xs">
                      <span className="font-bold block text-[#f3d285]">תור אישור מנהל (מומלץ)</span>
                      <span className="text-[11px] text-slate-300 block mt-0.5">
                        קוד שמוזן במאגר מאושר מיד 24/7. קוד לא מוכר מועבר לתור אישורך <strong>והקו אינו נפתח</strong> עד שאתה בודק ומאשר בלחיצה אחת.
                      </span>
                    </div>
                  </label>

                  <label className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-all ${
                    paymentConfig.payboxVerificationMode === 'pre_approved_only'
                      ? 'bg-[#e2b857]/12 border-[#e2b857]/50 text-white'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}>
                    <input
                      type="radio"
                      name="payboxMode"
                      checked={paymentConfig.payboxVerificationMode === 'pre_approved_only'}
                      onChange={() => setPaymentConfig({ ...paymentConfig, payboxVerificationMode: 'pre_approved_only' })}
                      className="mt-0.5 accent-[#e2b857]"
                    />
                    <div className="text-xs">
                      <span className="font-bold block text-[#f3d285]">מאגר קודים בלבד (מחמיר)</span>
                      <span className="text-[11px] text-slate-300 block mt-0.5">
                        הלקוח חייב להקליד קוד שנמצא מראש במאגר המאושר. כל קוד אחר נדחה אוטומטית על הסף.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Pre-Approved Codes Pool Manager */}
              <div className="glass-subcard p-4 border-[#e2b857]/25 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#e2b857]" />
                    <div>
                      <h5 className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>מאגר קודי אישור מאומתים מפייבוקס (לאישור אוטומטי 24/7)</span>
                        <span className="text-[10px] bg-black/40 text-[#f3d285] px-2 py-0.5 rounded-full font-mono border border-white/10 tabular-nums">
                          {approvedCodes.length} קודים
                        </span>
                      </h5>
                      <p className="text-[11px] text-slate-400">
                        כשאתה מקבל תשלום בפייבוקס, רשום כאן את מספר האישור/אסמכתא. כשהלקוח יקליד אותו, הקו שלו יופעל אוטומטית מיידית ללא המתנה!
                      </p>
                    </div>
                  </div>
                </div>

                {/* Add new pre-approved code input */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="מספר אישור/אסמכתא מפייבוקס (למשל: 489201 או PAY-123)"
                    value={newPayboxCodeInput}
                    onChange={(e) => setNewPayboxCodeInput(e.target.value)}
                    className="glass-input flex-1 rounded-xl px-3.5 py-2 text-xs font-mono text-left tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder="הערה (אופציונלי, למשל: שולם ע״י יוסי 60 ₪)"
                    value={newPayboxCodeNotes}
                    onChange={(e) => setNewPayboxCodeNotes(e.target.value)}
                    className="glass-input flex-1 rounded-xl px-3.5 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={isAddingCode || !newPayboxCodeInput.trim()}
                    onClick={handleAddPayboxCode}
                    className="btn-glow px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAddingCode ? 'מוסיף...' : 'הוסף קוד מאושר'}</span>
                  </button>
                </div>

                {/* Codes List Table */}
                {(!approvedCodes || approvedCodes.length === 0) ? (
                  <div className="text-center py-4 bg-black/35 rounded-xl border border-white/10">
                    <p className="text-xs text-slate-400">
                      אין כרגע קודים במאגר. כל קוד שתקבל בהתראות פייבוקס תוכל להוסיף כאן, או לאשר ישירות מתור הבקשות למעלה.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-black/25">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-black/60 text-slate-400 text-[11px] sticky top-0 border-b border-white/10">
                        <tr>
                          <th className="p-2.5 font-bold">קוד אסמכתא</th>
                          <th className="p-2.5 font-bold">תאריך</th>
                          <th className="p-2.5 font-bold">הערה</th>
                          <th className="p-2.5 font-bold">סטטוס</th>
                          <th className="p-2.5 font-bold text-center">פעולות</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {(approvedCodes || []).map((item) => (
                          <tr key={item.code} className="hover:bg-white/[0.03]">
                            <td className="p-2.5 font-mono font-bold text-[#f3d285] tabular-nums">
                              {item.code}
                            </td>
                            <td className="p-2.5 text-slate-400 text-[11px] tabular-nums">
                              {item.addedAt}
                            </td>
                            <td className="p-2.5 text-slate-300 text-[11px]">
                              {item.notes || '-'}
                            </td>
                            <td className="p-2.5">
                              {item.isUsed ? (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-full font-bold tabular-nums">
                                  <Check className="w-3 h-3" />
                                  <span>נוצל בקו {item.usedBySystem}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                                  <span>פעיל לשימוש</span>
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeletePayboxCode(item.code)}
                                className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors cursor-pointer"
                                title="מחק קוד"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Step-by-Step Hebrew Guide */}
              <div className="p-4 bg-black/35 border border-white/10 rounded-2xl space-y-3">
                <h5 className="text-xs font-bold text-[#f3d285] flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#e2b857]" />
                  <span>מדריך צעד-אחר-צעד: איך להקים את הקבוצה בפייבוקס תוך 2 דקות</span>
                </h5>
                <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside pr-1 leading-relaxed">
                  <li>
                    <strong className="text-white">הורדה ופתיחה:</strong> פתח את אפליקציית <span className="text-[#f3d285] font-bold">PayBox</span> בטלפון (זמינה בחינם ב-Google Play / App Store).
                  </li>
                  <li>
                    <strong className="text-white">יצירת קבוצה:</strong> לחץ על כפתור <strong>"קבוצה חדשה"</strong> (או "איסוף כספים").
                  </li>
                  <li>
                    <strong className="text-white">שם הקבוצה:</strong> תן לקבוצה שם כללי ומקצועי (למשל: <code className="text-[#f3d285] bg-black/50 px-1.5 py-0.5 rounded font-mono">מנוי מערכת חכמה - ימות המשיח</code>). כך הלקוחות רואים רק את שם הקבוצה ולא את שמך הפרטי!
                  </li>
                  <li>
                    <strong className="text-white">הגדרת פרטיות ואנונימיות:</strong> בהגדרות הקבוצה, סמן ב-V <strong>"הסתרת רשימת המשתתפים"</strong>. כך אף לקוח לא רואה מי שילם, ולא רואה את מספר הטלפון או פרטי החשבון שלך!
                  </li>
                  <li>
                    <strong className="text-white">העתקת הקישור:</strong> לחץ על כפתור <strong>"שיתוף קבוצה"</strong> או <strong>"העתק קישור"</strong>, והדבק את הקישור שנוצר בתיבה שלמעלה.
                  </li>
                  <li>
                    <strong className="text-white">משיכת הכסף לבנק:</strong> כל לקוח שמשלם באשראי מזכה את יתרת הפייבוקס שלך. מתי שתרצה, לחץ בפייבוקס על <strong>"משיכת כספים לחשבון בנק"</strong> – והכסף מועבר ישירות לחשבון הבנק שלך בחינם (0 ₪ עמלת העברה)!
                  </li>
                </ol>
              </div>
            </div>

            {/* 4. Clearing Gateway / Provider Configuration */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <ShieldCheck className="w-5 h-5 text-[#e2b857]" />
                <div>
                  <h4 className="text-sm font-bold text-white">מסוף סליקת אשראי מאובטח (PCI-DSS)</h4>
                  <p className="text-[11px] text-slate-400">חיבור לספק סליקה אלקטרוני להעברת כספים ישירות לחשבון הבנק המוגדר למעלה</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">ספק סליקה:</label>
                  <select
                    value={paymentConfig.provider}
                    onChange={(e) => setPaymentConfig({ ...paymentConfig, provider: e.target.value })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  >
                    <option value="yemot_pay">ימות המשיח - סליקה מובנית (Yemot Pay / שלוחת אשראי)</option>
                    <option value="paybox">פייבוקס (PayBox - קבוצת איסוף חסויה ללא עמלות הקמה)</option>
                    <option value="nedarim_plus">נדרים פלוס (Nedarim Plus - שותף רשמי של ימות המשיח)</option>
                    <option value="tranzila">טרנזילה (Tranzila)</option>
                    <option value="meshulam">משולם (Meshulam / Grow)</option>
                    <option value="cardcom">קארדקום (Cardcom)</option>
                    <option value="manual_bank">העברה בנקאית ישירה / ביט בלבד (ללא חברת אשראי)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    {paymentConfig.provider === 'yemot_pay'
                      ? 'מספר מערכת ימות המשיח / שלוחת סליקה:'
                      : 'מספר מסוף / מזהה מוסד (Terminal ID):'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={paymentConfig.provider === 'yemot_pay' ? 'למשל: 0772023014 או שלוחה 9' : 'למשל: 123456'}
                    value={paymentConfig.terminalId}
                    onChange={(e) => setPaymentConfig({ ...paymentConfig, terminalId: e.target.value })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono text-left tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    {paymentConfig.provider === 'yemot_pay'
                      ? 'מפתח API / סיסמת שלוחת סליקה בימות:'
                      : 'מפתח API סודי (Secret Token):'}
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••••••••••"
                    value={paymentConfig.apiSecret}
                    onChange={(e) => setPaymentConfig({ ...paymentConfig, apiSecret: e.target.value })}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono text-left"
                  />
                </div>

              </div>

              {/* Explanatory Guide on Yemot Clearing & Bank Deposit */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">

                <div className="glass-subcard p-3.5 border-[#e2b857]/25 rounded-2xl text-xs space-y-1.5">
                  <span className="font-bold text-[#f3d285] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#e2b857]" />
                    <span>איך עובדת סליקה דרך ימות המשיח?</span>
                  </span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    חברת ימות המשיח מספקת שירות סליקה רשמי המקושר ישירות לחשבון המערכת שלך (בשיתוף נדרים פלוס וטרנזילה).
                    כל מה שנדרש זה לבקש משירות הלקוחות של ימות המשיח לפתוח לך מסוף סליקה לחשבונך, והתקבולים יועברו ישירות לחשבון הבנק שהזנת למעלה.
                  </p>
                </div>

                <div className="glass-subcard p-3.5 border-emerald-500/25 rounded-2xl text-xs space-y-1.5">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>האם אפשר רק לשים פרטי בנק בלי חברת אשראי?</span>
                  </span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    <strong>כן בהחלט!</strong> אם אין לך עדיין מסוף אשראי, סמן למעלה <em>"העברה בנקאית ישירה"</em> או <em>"אפליקציית ביט"</em>.
                    הלקוחות יראו את פרטי הבנק ומספר הביט שלך, ויעבירו לך ישירות מחשבונם לחשבונך ללא צורך במסוף סליקה וללא עמלות.
                  </p>
                </div>

              </div>

              <div className="p-3.5 bg-black/35 border border-white/10 rounded-2xl flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#e2b857] mt-0.5 shrink-0" />
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>אבטחה והרשאה מיידית:</strong> כרטיסי האשראי מעובדים בהצפנה מלאה. עם השלמת התשלום, המערכת מתחברת אוטומטית לקובץ ההרשאות המרכזי בימות המשיח ומאשרת את קו הלקוח ל-30 ימים או לשנה ללא צורך בהתערבות ידנית מצדך.
                </p>
              </div>
            </div>

            {/* Bottom Save Action */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={isSavingPaymentSettings}
                className="btn-glow px-6 py-3 rounded-xl text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className={`w-4 h-4 ${isSavingPaymentSettings ? 'animate-spin' : ''}`} />
                <span>{isSavingPaymentSettings ? 'שומר שינויים...' : 'שמור את כל הגדרות הסליקה וחשבון הבנק'}</span>
              </button>
            </div>

          </form>

          {/* 5. Payments & Registered Systems Log */}
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Banknote className="w-5 h-5 text-emerald-400" />
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>יומן עסקאות ותשלומים שהתקבלו</span>
                    <span className="text-[10px] bg-white/[0.06] text-slate-200 px-2 py-0.5 rounded-full font-mono border border-white/10 tabular-nums">
                      {paymentLogs.length} תשלומים
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    רשימת כל המערכות ששילמו מנוי עם שם המערכת שנמסר בהרשמה ותוקף ההרשאה
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={fetchPaymentSettings}
                className="text-xs text-[#e2b857] hover:text-[#f3d285] font-bold transition-colors cursor-pointer"
              >
                רענן יומן
              </button>
            </div>

            {(!paymentLogs || paymentLogs.length === 0) ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-black/35 rounded-2xl border border-white/10">
                טרם התקבלו תשלומים במערכת.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/25">
                <table className="w-full text-right text-xs">
                  <thead className="bg-black/50 text-slate-400 font-semibold border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3">תאריך</th>
                      <th className="py-2.5 px-3">מספר מערכת</th>
                      <th className="py-2.5 px-3">שם המערכת (שנמסר בהרשמה)</th>
                      <th className="py-2.5 px-3">סכום</th>
                      <th className="py-2.5 px-3">מסלול</th>
                      <th className="py-2.5 px-3">אמצעי תשלום</th>
                      <th className="py-2.5 px-3">מזהה אישור</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] font-mono">
                    {(paymentLogs || []).map((pay: any, idx: number) => (
                      <tr key={pay.txId || idx} className="hover:bg-white/[0.03] text-slate-300">
                        <td className="py-2.5 px-3 text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                          {pay.date ? new Date(pay.date).toLocaleDateString('he-IL') : '-'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-white tabular-nums">
                          {pay.sys}
                        </td>
                        <td className="py-2.5 px-3 text-[#f3d285] font-sans font-bold">
                          {pay.systemName || pay.payerName || `מערכת ${pay.sys}`}
                        </td>
                        <td className="py-2.5 px-3 text-emerald-400 font-bold tabular-nums">
                          {pay.amount} ₪
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          {pay.plan || 'חודשי'}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-300">
                          {pay.method || 'אשראי'}
                        </td>
                        <td className="py-2.5 px-3 text-[10px] text-slate-400 tabular-nums">
                          {pay.payboxCode || pay.txId}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* Add Single Phone Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-black/80 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-fade-up" dir="rtl">
          <div className="glass-card rounded-2xl sm:rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-4 sm:p-6 space-y-4 my-auto max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] flex flex-col border-[#e2b857]/30">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h4 className="font-black text-sm text-gold-gradient">הוספת מספר טלפון למורשים</h4>
              <button
                type="button"
                onClick={() => { setCallerFormError(null); setShowAddModal(false); }}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {callerFormError && (
              <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{callerFormError}</span>
              </div>
            )}

            <form onSubmit={handleAddSingle} className="space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <div>
                <label className="block text-xs text-slate-300 font-semibold mb-1">מספר טלפון:</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="0501234567"
                  value={newPhone}
                  onChange={(e) => { setCallerFormError(null); setNewPhone(e.target.value.replace(/\D/g, '')); }}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-left"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 font-semibold mb-1">שם / תיאור:</label>
                <input
                  type="text"
                  placeholder="למשל: מנהל תוכן / מוקדן"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 font-semibold mb-1">תפקיד במערכת:</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as PermissionRole)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="admin">מנהל מערכת (גישה לשלוחה 8)</option>
                  <option value="recorder">מורשה הקלטה (שלוחה 1)</option>
                  <option value="listener">מורשה האזנה (שלוחה 2)</option>
                  <option value="blocked">חסום (רשימה שחורה)</option>
                </select>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  className="btn-glow flex-1 py-2.5 rounded-xl text-xs cursor-pointer"
                >
                  הוסף לרשימה
                </button>
                <button
                  type="button"
                  onClick={() => { setCallerFormError(null); setShowAddModal(false); }}
                  className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-black/80 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-fade-up" dir="rtl">
          <div className="glass-card rounded-2xl sm:rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-4 sm:p-6 space-y-4 my-auto max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] flex flex-col border-[#e2b857]/30">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h4 className="font-black text-sm text-gold-gradient">ייבוא מספרי טלפון מרוכז</h4>
              <button
                type="button"
                onClick={() => { setCallerFormError(null); setShowBulkModal(false); }}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {callerFormError && (
              <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{callerFormError}</span>
              </div>
            )}

            <div className="space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <div>
                <label className="block text-xs text-slate-300 font-semibold mb-1">הדבק רשימת מספרים (מופרדים בפסיק או שורה חדשה):</label>
                <textarea
                  rows={5}
                  dir="ltr"
                  placeholder="0501234567&#10;0527654321&#10;0548889999"
                  value={bulkText}
                  onChange={(e) => { setCallerFormError(null); setBulkText(e.target.value); }}
                  className="glass-input w-full rounded-xl p-3 text-xs font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 font-semibold mb-1">הגדר תפקיד עבור כל המספרים שייובאו:</label>
                <select
                  value={bulkRole}
                  onChange={(e) => setBulkRole(e.target.value as PermissionRole)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="admin">מנהלי מערכת (שלוחה 8)</option>
                  <option value="recorder">מורשי הקלטה</option>
                  <option value="listener">מורשי האזנה</option>
                  <option value="blocked">חסומים</option>
                </select>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={handleBulkAdd}
                  className="btn-glow flex-1 py-2.5 rounded-xl text-xs cursor-pointer"
                >
                  ייבא מספרים
                </button>
                <button
                  type="button"
                  onClick={() => { setCallerFormError(null); setShowBulkModal(false); }}
                  className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  ביטול
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Code Preview Modal */}
      {showCodePreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-2.5 sm:p-4 bg-black/80 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-fade-up" dir="rtl">
          <div className="glass-card rounded-2xl sm:rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl p-4 sm:p-6 space-y-4 my-auto max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] flex flex-col border-[#e2b857]/30">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h4 className="font-black text-sm text-gold-gradient">תצוגת קובץ white_list.ini של ימות המשיח</h4>
              <button
                type="button"
                onClick={() => setShowCodePreview(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 overscroll-contain">
              <pre className="bg-black/60 p-4 rounded-xl border border-white/10 text-[11px] text-[#f3d285] font-mono text-left max-h-72 overflow-y-auto whitespace-pre-wrap" dir="ltr">
                {generateWhiteListIni()}
              </pre>
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generateWhiteListIni());
                  setCopiedKey('ini');
                  setTimeout(() => setCopiedKey(null), 2000);
                }}
                className="btn-glow flex-1 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedKey === 'ini' ? 'הועתק ללוח!' : 'העתק תוכן קובץ'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCodePreview(false)}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
              >
                סגור
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Set Validity */}
      {validityDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up" dir="rtl">
          <div className="glass-card border-[#e2b857]/35 rounded-3xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-gold-gradient flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#e2b857]" />
                <span>עריכת תוקף למערכת <span className="font-mono tabular-nums">{validityDialog.sys}</span></span>
              </h3>
              <button
                type="button"
                onClick={() => setValidityDialog({ isOpen: false, sys: '', days: 0 })}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              הזן את מספר הימים לתוקף ההרשאה במערכת (הזן 0 להרשאה קבועה ללא הגבלת זמן):
            </p>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'קבוע (0)', val: 0 },
                { label: '30 יום', val: 30 },
                { label: '90 יום', val: 90 },
                { label: 'שנה', val: 365 },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setValidityDialog(prev => ({ ...prev, days: opt.val }))}
                  className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer tabular-nums ${
                    validityDialog.days === opt.val
                      ? 'btn-glow border-transparent'
                      : 'glass-subcard text-slate-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                מספר ימים ידני:
              </label>
              <input
                type="number"
                min="0"
                value={validityDialog.days}
                onChange={e => setValidityDialog(prev => ({ ...prev, days: Math.max(0, parseInt(e.target.value || '0', 10)) }))}
                className="glass-input w-full rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-center"
              />
              <span className="text-[11px] text-slate-400 mt-1.5 block text-center">
                {validityDialog.days === 0 ? 'המערכת תאושר ללא הגבלת זמן' : `המערכת תאושר ל-${validityDialog.days} ימים`}
              </span>
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleConfirmSetValidity}
                className="btn-glow flex-1 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                שמור תוקף במודל
              </button>
              <button
                type="button"
                onClick={() => setValidityDialog({ isOpen: false, sys: '', days: 0 })}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Delete Confirmation */}
      {deleteDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up" dir="rtl">
          <div className="glass-card border-rose-500/40 rounded-3xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-rose-300 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>מחיקת מערכת <span className="font-mono tabular-nums">{deleteDialog.sys}</span></span>
              </h3>
              <button
                type="button"
                onClick={() => setDeleteDialog({ isOpen: false, sys: '' })}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">
              האם אתה בטוח שברצונך למחוק ולבטל את הרישוי למערכת <span className="font-mono tabular-nums font-bold text-rose-300">{deleteDialog.sys}</span>?
            </p>
            <p className="text-[11px] text-rose-200/90 bg-rose-950/40 border border-rose-500/30 p-3 rounded-xl leading-relaxed">
              פעולה זו תסיר את המערכת לחלוטין מהפלטפורמה הקולית, תמחק את רישומי המודל, ותבטל את שיוכה למערכת הראשית.
            </p>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-lg shadow-rose-950/50"
              >
                מחק עכשיו והסר רישוי
              </button>
              <button
                type="button"
                onClick={() => setDeleteDialog({ isOpen: false, sys: '' })}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Set Password */}
      {passwordDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up" dir="rtl">
          <div className="glass-card border-[#e2b857]/35 rounded-3xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-gold-gradient flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#e2b857]" />
                <span>הגדרת סיסמה למערכת <span className="font-mono tabular-nums">{passwordDialog.sys}</span></span>
              </h3>
              <button
                type="button"
                onClick={() => setPasswordDialog({ isOpen: false, sys: '', password: '' })}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              הזן את סיסמת הניהול החדשה בימות המשיח עבור מערכת זו (או השאר ריק למחיקת הסיסמה):
            </p>

            <div>
              <input
                type="text"
                dir="ltr"
                placeholder="הזן סיסמה חדשה..."
                value={passwordDialog.password}
                onChange={e => setPasswordDialog(prev => ({ ...prev, password: e.target.value }))}
                className="glass-input w-full rounded-xl px-3 py-2.5 text-sm font-mono tabular-nums text-center"
              />
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleConfirmSetPassword}
                className="btn-glow flex-1 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                שמור סיסמה
              </button>
              <button
                type="button"
                onClick={() => setPasswordDialog({ isOpen: false, sys: '', password: '' })}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Edit Telephone Setup (Extensions, Voices, Password & Filter Rules) */}
      {setupDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up overflow-y-auto" dir="rtl">
          <div className="glass-card border-[#e2b857]/35 rounded-3xl w-full max-w-2xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#e2b857]/15 border border-[#e2b857]/30 flex items-center justify-center shrink-0">
                  <Sliders className="w-4 h-4 text-[#e2b857]" />
                </div>
                <div>
                  <h3 className="text-base font-black text-gold-gradient">
                    ניהול מלא של מערכת <span className="font-mono tabular-nums">{setupDialog.sys}</span> (שלוחות, קולות, סיסמה והגדרות סינון)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    צפייה ועריכה של כל נתוני המערכת ממש כמו מנהל המערכת בעצמו — מסתנכרן ישירות עם הטלפון וימות המשיח
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onManageSystemAsAdmin && setupDialog.sys !== system.sys && (
                  <button
                    type="button"
                    onClick={() => {
                      setSetupDialog(prev => ({ ...prev, isOpen: false }));
                      onManageSystemAsAdmin(setupDialog.sys, setupDialog.password);
                    }}
                    className="px-3 py-1.5 bg-emerald-600/80 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs cursor-pointer border border-emerald-400/30"
                  >
                    פתח בממשק הראשי המלא
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSetupDialog(prev => ({ ...prev, isOpen: false }))}
                  className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Password field */}
            <div className="p-3.5 glass-subcard rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-bold text-white block">סיסמת ניהול המערכת בימות המשיח (לאימות וקישור שלוחות):</span>
                <span className="text-[11px] text-slate-400">הסיסמה המשמשת את שרת הטלפוניה והאתר להתחברות לקו זה</span>
              </div>
              <input
                type="text"
                dir="ltr"
                placeholder="הזן או עדכן סיסמת מערכת..."
                value={setupDialog.password}
                onChange={e => setSetupDialog(prev => ({ ...prev, password: e.target.value }))}
                className="glass-input w-full sm:w-48 rounded-xl px-3 py-2 text-emerald-300 font-mono tabular-nums text-center"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">1. שלוחת הקלטה (rec):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 1 או 0/1"
                  value={setupDialog.rec}
                  onChange={e => setSetupDialog(prev => ({ ...prev, rec: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">2. שלוחת ניהול (adm):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 8 או 0/8"
                  value={setupDialog.adm}
                  onChange={e => setSetupDialog(prev => ({ ...prev, adm: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">3. יעד מאושרות (tgtOk):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 2"
                  value={setupDialog.tgtOk}
                  onChange={e => setSetupDialog(prev => ({ ...prev, tgtOk: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">4. יעד ממתינות (tgtPend):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 3"
                  value={setupDialog.tgtPend}
                  onChange={e => setSetupDialog(prev => ({ ...prev, tgtPend: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">5. ארכיון מאושרות (arcOk):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 4"
                  value={setupDialog.arcOk}
                  onChange={e => setSetupDialog(prev => ({ ...prev, arcOk: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">6. ארכיון דחויות (arcNo):</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="למשל: 5"
                  value={setupDialog.arcNo}
                  onChange={e => setSetupDialog(prev => ({ ...prev, arcNo: e.target.value }))}
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums text-center"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              {[
                { label: 'קול תפריט (menu)', key: 'menuVoice' as const },
                { label: 'קול הודעות (msg)', key: 'msgVoice' as const },
                { label: 'קול הסבר פסילה (rsn)', key: 'rsnVoice' as const },
              ].map((vField) => (
                <div key={vField.key}>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">{vField.label}:</label>
                  <select
                    value={setupDialog[vField.key]}
                    onChange={e => setSetupDialog(prev => ({ ...prev, [vField.key]: e.target.value }))}
                    className="glass-input w-full rounded-xl px-2.5 py-2 text-xs"
                  >
                    <option value="Gilad">גלעד (ימות המשיח)</option>
                    <option value="Avri">אברי (Edge Neural)</option>
                    <option value="Hila">הילה (Edge Neural)</option>
                    <option value="Charon">כרון (Gemini AI)</option>
                    <option value="Fenrir">פנריר (Gemini AI)</option>
                    <option value="Orus">אורוס (Gemini AI)</option>
                    <option value="Achird">אכירד (Gemini AI)</option>
                    <option value="Aoede">אאודה (Gemini AI)</option>
                    <option value="Leda">לדה (Gemini AI)</option>
                  </select>
                </div>
              ))}
            </div>

            {/* Filter Rules Editor Section */}
            <div className="p-3.5 glass-subcard border-[#e2b857]/25 rounded-2xl space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-bold text-[#f3d285] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#e2b857]" />
                  <span>הגדרות וכללי הסינון של מערכת <span className="font-mono tabular-nums">{setupDialog.sys}</span> (<span className="tabular-nums">{setupDialog.rules.length}</span> כללים):</span>
                </span>
              </div>

              {setupDialog.rules.length === 0 ? (
                <p className="text-slate-400 text-[11px] py-2 text-center">
                  לא הוגדרו עדיין כללי סינון למערכת זו. ניתן להוסיף כלל חדש למטה.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {setupDialog.rules.map((r, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-black/40 border border-white/10">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <select
                          value={r.k}
                          onChange={(e) => {
                            const next = [...setupDialog.rules];
                            next[idx] = { ...next[idx], k: e.target.value as any };
                            setSetupDialog(prev => ({ ...prev, rules: next }));
                          }}
                          className="glass-input rounded-lg px-2 py-1 text-[11px] text-[#f3d285] font-bold shrink-0"
                        >
                          <option value="topic">נושא הקו</option>
                          <option value="allow">מותר להעלות</option>
                          <option value="block">אסור להעלות</option>
                          <option value="notify">צינתוק</option>
                        </select>
                        <input
                          type="text"
                          value={r.t}
                          onChange={(e) => {
                            const next = [...setupDialog.rules];
                            next[idx] = { ...next[idx], t: e.target.value };
                            setSetupDialog(prev => ({ ...prev, rules: next }));
                          }}
                          className="glass-input w-full rounded-lg px-2.5 py-1 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSetupDialog(prev => ({
                            ...prev,
                            rules: prev.rules.filter((_, i) => i !== idx),
                          }));
                        }}
                        className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                        title="מחק כלל זה"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add new rule inline */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
                <select
                  value={setupDialog.newRuleKind}
                  onChange={(e) => setSetupDialog(prev => ({ ...prev, newRuleKind: e.target.value as any }))}
                  className="glass-input rounded-xl px-2.5 py-1.5 text-xs"
                >
                  <option value="topic">נושא הקו</option>
                  <option value="allow">מותר להעלות</option>
                  <option value="block">אסור להעלות</option>
                  <option value="notify">צינתוק</option>
                </select>
                <input
                  type="text"
                  placeholder="הקלד כלל סינון חדש להוספה..."
                  value={setupDialog.newRuleText}
                  onChange={(e) => setSetupDialog(prev => ({ ...prev, newRuleText: e.target.value }))}
                  className="glass-input flex-1 rounded-xl px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!setupDialog.newRuleText.trim()) return;
                    setSetupDialog(prev => ({
                      ...prev,
                      rules: [
                        ...prev.rules,
                        {
                          id: String(prev.rules.length + 1),
                          k: prev.newRuleKind,
                          t: prev.newRuleText.trim(),
                        },
                      ],
                      newRuleText: '',
                    }));
                  }}
                  className="btn-glow px-3.5 py-1.5 rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>הוסף כלל</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={setupDialog.sysMsg}
                  onChange={e => setSetupDialog(prev => ({ ...prev, sysMsg: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#e2b857]"
                />
                <span>הפעל הודעת מערכת (M1012) בעת כניסה לשלוחת ההקלטה בקו</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-emerald-300">
                <input
                  type="checkbox"
                  checked={setupDialog.installExtensions}
                  onChange={e => setSetupDialog(prev => ({ ...prev, installExtensions: e.target.checked }))}
                  className="w-4 h-4 rounded accent-emerald-500"
                />
                <span>התקן והגדר עכשיו גם את קבצי השלוחות בימות המשיח (למערכות עם סיסמה מוגדרת)</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={setupDialog.isSaving}
                onClick={handleConfirmSaveSetup}
                className="btn-glow flex-1 py-2.5 disabled:opacity-50 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {setupDialog.isSaving ? 'שומר ומסנכרן מול הטלפון...' : 'שמור שלוחות, קולות, סיסמה וסינון בטלפון ובאתר'}
              </button>
              <button
                type="button"
                onClick={() => setSetupDialog(prev => ({ ...prev, isOpen: false }))}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Confirm Action (PayBox Code Delete / Pending Payment Approve or Reject) */}
      {confirmActionDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up" dir="rtl">
          <div className={`glass-card rounded-3xl w-full max-w-sm p-5 shadow-2xl space-y-4 ${
            confirmActionDialog.danger ? 'border-rose-500/40' : 'border-[#e2b857]/35'
          }`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className={`text-base font-black flex items-center gap-2 ${
                confirmActionDialog.danger ? 'text-rose-300' : 'text-gold-gradient'
              }`}>
                {confirmActionDialog.danger ? (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#e2b857] shrink-0" />
                )}
                <span>{confirmActionDialog.title}</span>
              </h3>
              <button
                type="button"
                onClick={() => setConfirmActionDialog(prev => ({ ...prev, isOpen: false }))}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">
              {confirmActionDialog.message}
            </p>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  const action = confirmActionDialog.onConfirm;
                  setConfirmActionDialog(prev => ({ ...prev, isOpen: false }));
                  void action();
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  confirmActionDialog.danger
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/50'
                    : 'btn-glow'
                }`}
              >
                {confirmActionDialog.confirmLabel}
              </button>
              <button
                type="button"
                onClick={() => setConfirmActionDialog(prev => ({ ...prev, isOpen: false }))}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Modal: Single System Gemini AI Key Override */}
      {singleKeyDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-up" dir="rtl">
          <div className="glass-card border-[#e2b857]/35 rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-gold-gradient flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#e2b857]" />
                <span>מפתח Gemini AI למערכת <span className="font-mono tabular-nums">{singleKeyDialog.sys}</span></span>
              </h3>
              <button
                type="button"
                onClick={() => setSingleKeyDialog({ isOpen: false, sys: '', apiKey: '', isSaving: false })}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              הזן מפתח Google Gemini API ייעודי עבור מערכת זו (משמש במקביל לשני המודלים — מענה קולי וסינון פורומים). השאר ריק כדי לחזור לשימוש במפתח הראשי המאוחד.
            </p>

            <div>
              <input
                type="text"
                dir="ltr"
                placeholder="AIzaSy..."
                value={singleKeyDialog.apiKey}
                onChange={e => setSingleKeyDialog(prev => ({ ...prev, apiKey: e.target.value }))}
                className="glass-input w-full rounded-xl px-3 py-2.5 text-xs font-mono text-left"
              />
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={singleKeyDialog.isSaving}
                onClick={handleConfirmSingleSystemApiKey}
                className="btn-glow flex-1 py-2.5 disabled:opacity-50 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {singleKeyDialog.isSaving ? 'שומר מפתח...' : 'שמור מפתח למערכת'}
              </button>
              <button
                type="button"
                onClick={() => setSingleKeyDialog({ isOpen: false, sys: '', apiKey: '', isSaving: false })}
                className="py-2.5 px-4 glass-subcard hover:bg-white/[0.08] text-slate-300 font-semibold rounded-xl text-xs cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};


