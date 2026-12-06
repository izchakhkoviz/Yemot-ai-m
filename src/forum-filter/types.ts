export type RuleKind = 'topic' | 'block' | 'allow' | 'notify';

export interface FilterRule {
  id?: string;
  k: RuleKind; // kind
  t: string;   // text / title
  d?: string;  // detail / explanation
  l?: string;  // tzintuk list id/name (for notify)
  w?: string;  // when condition (for notify)
  source?: 'phone' | 'web';
  spokenText?: string;
  decisionRule?: string;
}

export interface FilterConfig {
  rules: FilterRule[];
}

export interface ExtensionSettings {
  rec: string;      // שלוחת ההקלטה
  adm: string;      // שלוחת הגדרות הסינון
  tgtOk: string;    // שלוחת יעד להודעות שאושרו
  tgtPend: string;  // שלוחה להודעות הממתינות לאישור מנהל
  arcOk: string;    // ארכיון הודעות שאושרו
  arcNo: string;    // ארכיון הודעות שלא אושרו
  sysMsg: number;   // מספר הודעת מערכת (ברירת מחדל: 1012, או 0 להקראה)
}

export type VoiceMode = 'yemot' | 'edge' | 'gemini';

export interface VoiceConfig {
  mode: VoiceMode;
  gv?: string; // Gemini voice name (e.g. Charon, Zephyr)
  ev?: string; // Edge voice name (e.g. he-IL-AvriNeural, he-IL-HilaNeural)
  fallbackOrder?: VoiceMode[]; // סדר עדיפויות ושרשרת גיבוי קולית: ['gemini', 'edge', 'yemot']
}

export type VoiceRole = 'menu' | 'msg' | 'rsn';

export interface SystemVoices {
  menu: VoiceConfig; // קול התפריטים
  msg: VoiceConfig;  // קול הודעות המתקשרים
  rsn: VoiceConfig;  // קול הסבר סיבת הפסילה
  fallbackOrder?: VoiceMode[]; // שרשרת עדיפויות כללית למערכת
  allowedEngineMode?: 'all' | 'gemini_only' | 'edge_only' | 'yemot_only'; // הגבלת מנוע בלעדי למערכת
}

export interface RejectedItem {
  id: string;
  f: string;          // נתיב הקובץ בימות, לדוגמה: ivr2:/1/001.wav
  x: string;          // תמלול הטקסט
  rsn: string;        // נימוק הפסילה
  at: number;         // זמן הפסילה (timestamp)
  callerPhone?: string;
}

export interface RejectedData {
  items: RejectedItem[];
}

export interface SystemData {
  sys: string;
  pw?: string;
  apiKey?: string;
  workerUrl?: string;
  s: ExtensionSettings;
  v: SystemVoices;
  isDemo?: boolean;
}

export interface ExtensionStatusItem {
  key: keyof ExtensionSettings;
  label: string;
  path: string;
  exists: boolean;
  type?: string;
  isApiConfigured?: boolean;
  notes?: string;
}

export interface SimulationResult {
  approved: boolean;
  reason: string;
  notify: number[];
  triggeredRules: Array<{
    ruleIndex: number;
    kind: RuleKind;
    text: string;
  }>;
}

export type PermissionRole = 'admin' | 'recorder' | 'listener' | 'moderator' | 'blocked';

export interface PhonePermission {
  id: string;
  phone: string;
  name: string;
  role: PermissionRole;
  notes?: string;
  addedAt: string;
  isActive: boolean;
}

export interface ExtensionPermissionConfig {
  recAccess: 'all' | 'whitelist_only';
  recRequirePin: boolean;
  recPinCode: string;
  admAccess: 'whitelist_only' | 'pin_only' | 'whitelist_and_pin';
  admPinCode: string;
  tgtOkAccess: 'all' | 'whitelist_only';
  blockUnknownCallers: boolean;
}

export interface SystemVoicePermission {
  sys: string;
  name?: string;
  isAuthorized: boolean;
  openToAllCallers: boolean; // recordings & listening open to everyone without restriction
  allowedVoiceProviders: ('yemot' | 'edge' | 'gemini')[];
  allowedVoiceIds?: string[];
  maxRulesCount?: number;
  notes?: string;
  validity?: string;
  daysRemaining?: number;
  source?: 'phone' | 'app' | 'both';
  hasPassword?: boolean;
  password?: string;
  extensions?: {
    rec?: string;
    adm?: string;
    tgtOk?: string;
    tgtPend?: string;
    arcOk?: string;
    arcNo?: string;
    sysMsg?: number;
  };
  voices?: {
    menu?: VoiceConfig | string;
    msg?: VoiceConfig | string;
    rsn?: VoiceConfig | string;
  };
  isOwnerSystem?: boolean;
  rulesCount?: number;
  rules?: FilterRule[];
  isTrial?: boolean;
  trialClaimed?: boolean;
  trialExpiresAt?: number;
  apiKey?: string;
  hasApiKey?: boolean;
  updatedAt: string;
}



