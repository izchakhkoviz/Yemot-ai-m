import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  getVaultScopedKeys,
  grantTenantRetailCredits,
  lockTenantCreditsToEscrow,
  releaseEscrowCredits,
  sanitizeCreditsForTenant,
  trackUnifiedAiUsage,
} from './unified-vault.ts';

const DATA_DIR = path.join(process.cwd(), '.data');
const PACKAGES_PURCHASES_FILE = path.join(DATA_DIR, 'hub_credit_purchases.json');
const SUPPORT_MESSAGES_FILE = path.join(DATA_DIR, 'hub_support_messages.json');
const COMPANY_CS_CONFIG_FILE = path.join(DATA_DIR, 'hub_company_cs_config.json');
const MARKETPLACE_LISTINGS_FILE = path.join(DATA_DIR, 'hub_marketplace_listings.json');
const FORUM_USERS_FILE = path.join(DATA_DIR, 'hub_forum_users.json');
const FORUM_POSTS_FILE = path.join(DATA_DIR, 'hub_forum_posts.json');
const PHONE_FORUM_CONFIG_FILE = path.join(DATA_DIR, 'hub_phone_forum_config.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    ensureDataDir();
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath: string, data: unknown): void {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Hub persistence warning:', filePath, err);
  }
}

function cleanSysNum(val?: string | null): string {
  return String(val || '').replace(/\D/g, '');
}

// =============================================================================
// 1. CREDIT PACKAGES, ESTIMATOR & CHECKOUT
// =============================================================================

export interface CreditPackage {
  id: string;
  name: string;
  subtitle: string;
  credits: number;
  bonusCredits: number;
  priceIls: number;
  recommendedFor: string;
  estimatedVoiceMinutes: number;
  estimatedForumFilters: number;
}

export const CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: 'pkg_filter_mini',
    name: 'חבילת סינונים קטנה',
    subtitle: 'מתאימה לקווים חדשים, בדיקות וסינון הודעות שוטף',
    credits: 500,
    bonusCredits: 0,
    priceIls: 10,
    recommendedFor: 'פורומים קטנים ושימוש אישי',
    estimatedVoiceMinutes: 110,
    estimatedForumFilters: 500,
  },
  {
    id: 'pkg_standard',
    name: 'חבילה רגילה משולבת',
    subtitle: 'מאוזנת למענה קולי AI יומי וסינון הודעות פורום קבוע',
    credits: 2000,
    bonusCredits: 100,
    priceIls: 40,
    recommendedFor: 'עסקים קטנים וקווי תוכן פעילים',
    estimatedVoiceMinutes: 460,
    estimatedForumFilters: 2100,
  },
  {
    id: 'pkg_pro',
    name: 'חבילה גדולה לעסקים',
    subtitle: 'נפח גבוה למוקדי שירות, מכירות ופורומים עם תנועה ערה',
    credits: 5000,
    bonusCredits: 500,
    priceIls: 100,
    recommendedFor: 'מוקדים עסקיים, קהילות וישיבות',
    estimatedVoiceMinutes: 1220,
    estimatedForumFilters: 5500,
  },
  {
    id: 'pkg_enterprise',
    name: 'חבילת ארגון ומערכות מרובות',
    subtitle: 'חבילת העל להיקפי פעילות גדולים בשני המודלים במקביל',
    credits: 15000,
    bonusCredits: 1500,
    priceIls: 300,
    recommendedFor: 'ארגונים, רשתות ומפיצים',
    estimatedVoiceMinutes: 3660,
    estimatedForumFilters: 16500,
  },
];

export const RETAIL_ESTIMATOR_RATES = {
  voiceTurnCredits: 1.5, // per conversational voice AI turn (~20 seconds)
  voiceMinuteCredits: 4.5, // ~3 turns per minute (LLM + TTS/STT)
  forumFilterCredits: 1.0, // per forum recording filter & moderation decision
  ttsAnnouncementCredits: 0.5, // per standalone TTS audio generation
  customerServiceTurnCredits: 1.2, // per company CS chat turn
};

export interface CreditPurchaseRecord {
  id: string;
  tenantSys: string;
  packageId: string;
  packageName: string;
  creditsGranted: number;
  priceIls: number;
  paymentMethod: 'credit_card' | 'bit' | 'paybox';
  cardLast4?: string;
  cardHolderName?: string;
  receiptNumber: string;
  createdAt: string;
}

export function estimateRetailCredits(input: {
  voiceMinutes?: number;
  forumMessages?: number;
  ttsGenerations?: number;
  csTurns?: number;
}) {
  const voiceMinutes = Math.max(0, Number(input.voiceMinutes) || 0);
  const forumMessages = Math.max(0, Number(input.forumMessages) || 0);
  const ttsGenerations = Math.max(0, Number(input.ttsGenerations) || 0);
  const csTurns = Math.max(0, Number(input.csTurns) || 0);

  const voiceCredits = Number((voiceMinutes * RETAIL_ESTIMATOR_RATES.voiceMinuteCredits).toFixed(1));
  const forumCredits = Number((forumMessages * RETAIL_ESTIMATOR_RATES.forumFilterCredits).toFixed(1));
  const ttsCredits = Number((ttsGenerations * RETAIL_ESTIMATOR_RATES.ttsAnnouncementCredits).toFixed(1));
  const csCredits = Number((csTurns * RETAIL_ESTIMATOR_RATES.customerServiceTurnCredits).toFixed(1));
  const totalCredits = Math.ceil(voiceCredits + forumCredits + ttsCredits + csCredits);
  const estimatedPriceIls = Number((totalCredits * 0.02).toFixed(2));
  const recommendedPackage =
    CREDIT_PACKAGES.find((p) => p.credits + p.bonusCredits >= totalCredits) ||
    CREDIT_PACKAGES[CREDIT_PACKAGES.length - 1];

  return {
    voiceCredits,
    forumCredits,
    ttsCredits,
    csCredits,
    totalCredits,
    estimatedPriceIls,
    recommendedPackage,
    rates: RETAIL_ESTIMATOR_RATES,
  };
}

function luhnCheck(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function getCreditPurchasesForTenant(tenantSys?: string): CreditPurchaseRecord[] {
  const all = readJsonSafe<CreditPurchaseRecord[]>(PACKAGES_PURCHASES_FILE, []);
  const clean = cleanSysNum(tenantSys);
  if (!clean) return all;
  return all.filter((p) => p.tenantSys === clean);
}

export function purchaseCreditPackage(params: {
  tenantSys: string;
  packageId: string;
  paymentMethod?: 'credit_card' | 'bit' | 'paybox';
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  cardHolderName?: string;
}): CreditPurchaseRecord {
  const cleanSys = cleanSysNum(params.tenantSys);
  if (!cleanSys) throw new Error('נדרשת התחברות למערכת כדי לרכוש קרדיטים.');

  const pkg = CREDIT_PACKAGES.find((p) => p.id === params.packageId);
  if (!pkg) throw new Error('חבילת הקרדיטים שנבחרה אינה קיימת.');

  const method = params.paymentMethod || 'credit_card';
  let cardLast4 = '';

  if (method === 'credit_card') {
    const digits = String(params.cardNumber || '').replace(/\D/g, '');
    if (digits.length < 12 || digits.length > 19) {
      throw new Error('מספר כרטיס האשראי אינו תקין.');
    }
    if (!luhnCheck(digits)) {
      throw new Error('בדיקת תקינות כרטיס האשראי נכשלה. אנא בדוק את ספרות הכרטיס.');
    }
    const expiry = String(params.cardExpiry || '').trim();
    const expMatch = expiry.match(/^(\d{2})\/?(\d{2}|\d{4})$/);
    if (!expMatch) {
      throw new Error('תוקף הכרטיס חייב להיות בפורמט MM/YY.');
    }
    const expMonth = Number(expMatch[1]);
    const rawYear = Number(expMatch[2]);
    const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;
    const now = new Date();
    if (
      expMonth < 1 ||
      expMonth > 12 ||
      expYear < now.getFullYear() ||
      (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
    ) {
      throw new Error('כרטיס האשראי פג תוקף.');
    }
    const cvv = String(params.cardCvv || '').replace(/\D/g, '');
    if (cvv.length < 3 || cvv.length > 4) {
      throw new Error('קוד האבטחה (CVV) חייב להכיל 3 או 4 ספרות.');
    }
    if (!String(params.cardHolderName || '').trim()) {
      throw new Error('יש להזין שם בעל הכרטיס.');
    }
    cardLast4 = digits.slice(-4);
  }

  const totalGranted = pkg.credits + pkg.bonusCredits;
  grantTenantRetailCredits(cleanSys, totalGranted, {
    source: 'purchase',
    revenueIls: pkg.priceIls,
  });

  const record: CreditPurchaseRecord = {
    id: `pur_${randomUUID().slice(0, 10)}`,
    tenantSys: cleanSys,
    packageId: pkg.id,
    packageName: pkg.name,
    creditsGranted: totalGranted,
    priceIls: pkg.priceIls,
    paymentMethod: method,
    cardLast4: cardLast4 || undefined,
    cardHolderName: params.cardHolderName?.trim() || undefined,
    receiptNumber: `YAI-${Date.now().toString().slice(-6)}`,
    createdAt: new Date().toISOString(),
  };

  const prev = readJsonSafe<CreditPurchaseRecord[]>(PACKAGES_PURCHASES_FILE, []);
  prev.unshift(record);
  writeJsonSafe(PACKAGES_PURCHASES_FILE, prev.slice(0, 1000));
  return record;
}

// =============================================================================
// 2. COMPANY SUPPORT INBOX & ISOLATED PER-USER REPLIES
// =============================================================================

export interface CompanySupportMessage {
  id: string;
  tenantSys: string;
  senderName: string;
  senderPhone: string;
  source: 'web' | 'phone';
  subject: string;
  message: string;
  status: 'pending' | 'replied';
  adminReply?: string;
  repliedAt?: string;
  heardOnPhone?: boolean;
  createdAt: string;
}

export function createSupportMessage(input: {
  tenantSys: string;
  senderName?: string;
  senderPhone?: string;
  source: 'web' | 'phone';
  subject?: string;
  message: string;
}): CompanySupportMessage {
  const cleanSys = cleanSysNum(input.tenantSys);
  if (!cleanSys) throw new Error('זיהוי מערכת חסר.');
  const cleanMsg = String(input.message || '').trim();
  if (!cleanMsg || cleanMsg.length < 2) {
    throw new Error('יש להזין תוכן הודעה לחברה.');
  }

  const item: CompanySupportMessage = {
    id: `sup_${randomUUID().slice(0, 10)}`,
    tenantSys: cleanSys,
    senderName: String(input.senderName || `מערכת ${cleanSys}`).trim().slice(0, 80),
    senderPhone: String(input.senderPhone || '').trim().slice(0, 30),
    source: input.source,
    subject: String(input.subject || 'פנייה להנהלת החברה').trim().slice(0, 120),
    message: cleanMsg.slice(0, 2000),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const list = readJsonSafe<CompanySupportMessage[]>(SUPPORT_MESSAGES_FILE, []);
  list.unshift(item);
  writeJsonSafe(SUPPORT_MESSAGES_FILE, list.slice(0, 2000));
  return item;
}

export function listSupportMessagesForTenant(tenantSys: string): CompanySupportMessage[] {
  const cleanSys = cleanSysNum(tenantSys);
  if (!cleanSys) return [];
  const list = readJsonSafe<CompanySupportMessage[]>(SUPPORT_MESSAGES_FILE, []);
  return list.filter((m) => m.tenantSys === cleanSys);
}

export function listAllSupportMessagesForAdmin(): CompanySupportMessage[] {
  return readJsonSafe<CompanySupportMessage[]>(SUPPORT_MESSAGES_FILE, []);
}

export function replyToSupportMessage(
  messageId: string,
  replyText: string
): CompanySupportMessage {
  const cleanReply = String(replyText || '').trim();
  if (!cleanReply) throw new Error('יש להזין טקסט תשובה למשתמש.');

  const list = readJsonSafe<CompanySupportMessage[]>(SUPPORT_MESSAGES_FILE, []);
  const idx = list.findIndex((m) => m.id === messageId);
  if (idx < 0) throw new Error('הפנייה לא נמצאה.');

  list[idx] = {
    ...list[idx],
    status: 'replied',
    adminReply: cleanReply.slice(0, 2000),
    repliedAt: new Date().toISOString(),
    heardOnPhone: false,
  };
  writeJsonSafe(SUPPORT_MESSAGES_FILE, list);
  return list[idx];
}

export function markSupportMessagesHeard(tenantSys: string): void {
  const cleanSys = cleanSysNum(tenantSys);
  if (!cleanSys) return;
  const list = readJsonSafe<CompanySupportMessage[]>(SUPPORT_MESSAGES_FILE, []);
  let changed = false;
  for (const item of list) {
    if (item.tenantSys === cleanSys && item.status === 'replied' && !item.heardOnPhone) {
      item.heardOnPhone = true;
      changed = true;
    }
  }
  if (changed) writeJsonSafe(SUPPORT_MESSAGES_FILE, list);
}

// =============================================================================
// 3. GLOBAL COMPANY CUSTOMER SERVICE AI CHAT (ALL SYSTEMS SHARE ONE CONFIG)
// =============================================================================

export interface GlobalCompanyCsConfig {
  enabled: boolean;
  companyName: string;
  tagline: string;
  aboutCompany: string;
  servicesAndPackages: string;
  supportHours: string;
  contactPhone: string;
  contactEmail: string;
  greetingText: string;
  systemInstructions: string;
  updatedAt: string;
}

const DEFAULT_COMPANY_CS_CONFIG: GlobalCompanyCsConfig = {
  enabled: true,
  companyName: 'טלבוט',
  tagline: 'השלוחה החכמה — פלטפורמה אחת מאוחדת למענה קולי AI, סינון פורומים מתקדם, אולפן קריינות והלחנה ומסחר בקרדיטים',
  aboutCompany:
    'חברת טלבוט מפתחת ומפעילה את "השלוחה החכמה" לקווי הטלפון של ימות המשיח: שלושה מודלים משולבים בפלטפורמה אחת — מודל מענה קולי AI אנושי, מודל סינון וניהול פורומים אוטומטי בקו, ומודל הקריינות החכמה עם הלחנת מנגינות רקע והעלאה ישירה לימות המשיח.',
  servicesAndPackages:
    'המערכת פועלת עם כספת מפתחות וקרדיטים מאוחדת לכל המודלים, רכישת חבילות קרדיטים בכרטיס אשראי (חבילת סינונים קטנה, רגילה, גדולה וארגון), מחשבון הערכת עלויות, זירת מסחר P2P בין משתמשים ופורום קהילה מסונכרן בטלפון ובאתר.',
  supportHours: 'ימים א׳–ה׳ 09:00–18:00, ומוקד שירות דיגיטלי וטלפוני 24/6.',
  contactPhone: '',
  contactEmail: '',
  greetingText:
    'שלום וברכה! הגעתם לשירות הלקוחות של טלבוט — השלוחה החכמה. אפשר לשאול כל שאלה על המודלים שלנו, החבילות, ההתקנה בשלוחות והתמיכה.',
  systemInstructions:
    'ענה בעברית מכבדת, ברורה, מדויקת ומסבירת פנים בשם חברת טלבוט. עזור ללקוחות להכיר את שלושת המודלים של השלוחה החכמה (מענה קולי, סינון פורומים וקריינות חכמה), לנהל קרדיטים ולהשאיר הודעה להנהלה במקרה הצורך. לעולם אל תחשוף עלויות ספק פנימיות או מפתחות API.',
  updatedAt: new Date().toISOString(),
};

export function getCompanyCsConfig(): GlobalCompanyCsConfig {
  const saved = readJsonSafe<Partial<GlobalCompanyCsConfig>>(COMPANY_CS_CONFIG_FILE, {});
  return {
    ...DEFAULT_COMPANY_CS_CONFIG,
    ...saved,
  };
}

export function saveCompanyCsConfig(
  patch: Partial<GlobalCompanyCsConfig>
): GlobalCompanyCsConfig {
  const current = getCompanyCsConfig();
  const next: GlobalCompanyCsConfig = {
    ...current,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    companyName:
      typeof patch.companyName === 'string' && patch.companyName.trim()
        ? patch.companyName.trim().slice(0, 120)
        : current.companyName,
    tagline:
      typeof patch.tagline === 'string' ? patch.tagline.trim().slice(0, 240) : current.tagline,
    aboutCompany:
      typeof patch.aboutCompany === 'string'
        ? patch.aboutCompany.trim().slice(0, 4000)
        : current.aboutCompany,
    servicesAndPackages:
      typeof patch.servicesAndPackages === 'string'
        ? patch.servicesAndPackages.trim().slice(0, 4000)
        : current.servicesAndPackages,
    supportHours:
      typeof patch.supportHours === 'string'
        ? patch.supportHours.trim().slice(0, 300)
        : current.supportHours,
    contactPhone:
      typeof patch.contactPhone === 'string'
        ? patch.contactPhone.trim().slice(0, 60)
        : current.contactPhone,
    contactEmail:
      typeof patch.contactEmail === 'string'
        ? patch.contactEmail.trim().slice(0, 120)
        : current.contactEmail,
    greetingText:
      typeof patch.greetingText === 'string'
        ? patch.greetingText.trim().slice(0, 500)
        : current.greetingText,
    systemInstructions:
      typeof patch.systemInstructions === 'string'
        ? patch.systemInstructions.trim().slice(0, 4000)
        : current.systemInstructions,
    updatedAt: new Date().toISOString(),
  };
  writeJsonSafe(COMPANY_CS_CONFIG_FILE, next);
  return next;
}

export async function askCompanyCustomerService(params: {
  question: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  tenantSys?: string;
  forVoice?: boolean;
}): Promise<{ reply: string }> {
  const cfg = getCompanyCsConfig();
  if (!cfg.enabled) {
    throw new Error('צ׳אט שירות הלקוחות של החברה מושהה כרגע על ידי ההנהלה.');
  }
  const cleanQuestion = String(params.question || '').trim();
  if (!cleanQuestion) throw new Error('יש להזין שאלה.');

  const vaultKeys = getVaultScopedKeys('gemini_live', cleanSysNum(params.tenantSys) || undefined);
  const envKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  const apiKey = vaultKeys[0] || envKey;
  if (!apiKey) {
    throw new Error(
      'טרם הוגדר מפתח Gemini בכספת הניהול הראשית לצ׳אט שירות הלקוחות.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const systemInstruction = [
    `אתה נציג שירות הלקוחות הרשמי של חברת "${cfg.companyName}".`,
    cfg.tagline ? `תיאור קצר: ${cfg.tagline}` : '',
    `אודות החברה: ${cfg.aboutCompany}`,
    `שירותים וחבילות: ${cfg.servicesAndPackages}`,
    cfg.supportHours ? `שעות פעילות ותמיכה: ${cfg.supportHours}` : '',
    cfg.contactPhone ? `טלפון ליצירת קשר: ${cfg.contactPhone}` : '',
    cfg.contactEmail ? `אימייל: ${cfg.contactEmail}` : '',
    `הנחיות מהנהלת החברה: ${cfg.systemInstructions}`,
    params.forVoice
      ? 'זוהי שיחה טלפונית: ענה בטקסט טבעי ורציף ללא כוכביות, סמלים או Markdown, באורך תמציתי של 2 עד 4 משפטים ברורים.'
      : 'ענה בצורה ברורה, שירותית ומדויקת בעברית.',
    'חשוב מאוד: אל תזכיר מונחי עלויות ספק פנימיות או מפתחות API.',
  ]
    .filter(Boolean)
    .join('\n');

  const historyParts = (params.history || [])
    .slice(-8)
    .filter((h) => h && typeof h.text === 'string' && h.text.trim())
    .map((h) => ({
      role: h.role === 'model' ? 'model' : 'user',
      parts: [{ text: h.text.trim() }],
    }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [...historyParts, { role: 'user', parts: [{ text: cleanQuestion }] }],
    config: { systemInstruction },
  });

  const replyText = (response.text || '').trim();
  if (!replyText) {
    throw new Error('לא התקבלה תשובה משירות הלקוחות. נסה שוב.');
  }

  const usedTokens =
    response.usageMetadata?.totalTokenCount ||
    Math.max(400, (cleanQuestion.length + replyText.length) * 2);

  trackUnifiedAiUsage('customer_service', usedTokens, cleanSysNum(params.tenantSys) || undefined, {
    provider: 'gemini_live',
    keyId: `gemini_live_${createHash('sha1').update(apiKey).digest('hex').slice(0, 8)}`,
    keyLabel: 'שירות לקוחות גלובלי',
  });

  return { reply: replyText };
}

// =============================================================================
// 4. P2P CREDITS MARKETPLACE WITH ESCROW (BANK TRANSFER / BIT / PAYBOX)
// =============================================================================

export type MarketplaceListingStatus =
  | 'open'
  | 'awaiting_transfer'
  | 'transfer_marked'
  | 'completed'
  | 'cancelled';

export interface CreditMarketplaceListing {
  id: string;
  sellerSys: string;
  sellerName: string;
  creditsAmount: number;
  askingPriceIls: number;
  pricePer100CreditsIls: number;
  paymentMethod: 'bank_transfer' | 'bit' | 'paybox' | 'bank_and_bit';
  bankName?: string;
  bankBranch?: string;
  bankAccount?: string;
  accountOwnerName: string;
  bitPhone?: string;
  notes?: string;
  status: MarketplaceListingStatus;
  buyerSys?: string;
  buyerName?: string;
  buyerPhone?: string;
  transferReference?: string;
  createdAt: string;
  reservedAt?: string;
  transferMarkedAt?: string;
  completedAt?: string;
}

export function listMarketplaceListings(filterSys?: string): CreditMarketplaceListing[] {
  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  const clean = cleanSysNum(filterSys);
  if (!clean) return all;
  return all.filter(
    (item) =>
      item.status === 'open' || item.sellerSys === clean || item.buyerSys === clean
  );
}

export function createMarketplaceListing(input: {
  sellerSys: string;
  sellerName?: string;
  creditsAmount: number;
  askingPriceIls: number;
  paymentMethod: 'bank_transfer' | 'bit' | 'paybox' | 'bank_and_bit';
  bankName?: string;
  bankBranch?: string;
  bankAccount?: string;
  accountOwnerName: string;
  bitPhone?: string;
  notes?: string;
}): CreditMarketplaceListing {
  const sellerSys = cleanSysNum(input.sellerSys);
  if (!sellerSys) throw new Error('נדרשת התחברות למערכת כדי לפרסם קרדיטים למכירה.');
  const creditsAmount = Math.round(Number(input.creditsAmount) || 0);
  const askingPriceIls = Number((Number(input.askingPriceIls) || 0).toFixed(2));
  if (creditsAmount < 10) throw new Error('כמות המינימום למכירה היא 10 קרדיטים.');
  if (askingPriceIls < 1) throw new Error('יש לקבוע מחיר מבוקש של לפחות 1 ש״ח.');

  const ownerName = String(input.accountOwnerName || '').trim();
  if (!ownerName) throw new Error('יש להזין שם בעל החשבון / המוטב לקבלת התשלום.');

  if (
    (input.paymentMethod === 'bank_transfer' || input.paymentMethod === 'bank_and_bit') &&
    (!input.bankName?.trim() || !input.bankAccount?.trim())
  ) {
    throw new Error('להעברה בנקאית יש להזין שם בנק ומספר חשבון.');
  }
  if (
    (input.paymentMethod === 'bit' ||
      input.paymentMethod === 'paybox' ||
      input.paymentMethod === 'bank_and_bit') &&
    !String(input.bitPhone || '').replace(/\D/g, '')
  ) {
    throw new Error('לתשלום בביט / פייבוקס יש להזין מספר טלפון תקין.');
  }

  // Atomic escrow lock — prevents double-selling or spending listed credits
  lockTenantCreditsToEscrow(sellerSys, creditsAmount);

  const listing: CreditMarketplaceListing = {
    id: `mkt_${randomUUID().slice(0, 8)}`,
    sellerSys,
    sellerName: String(input.sellerName || `מערכת ${sellerSys}`).trim().slice(0, 80),
    creditsAmount,
    askingPriceIls,
    pricePer100CreditsIls: Number(((askingPriceIls / creditsAmount) * 100).toFixed(2)),
    paymentMethod: input.paymentMethod,
    bankName: input.bankName?.trim().slice(0, 60),
    bankBranch: input.bankBranch?.trim().slice(0, 20),
    bankAccount: input.bankAccount?.trim().slice(0, 30),
    accountOwnerName: ownerName.slice(0, 80),
    bitPhone: input.bitPhone?.trim().slice(0, 30),
    notes: input.notes?.trim().slice(0, 300),
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  all.unshift(listing);
  writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all.slice(0, 1000));
  return listing;
}

export function initiateMarketplacePurchase(input: {
  listingId: string;
  buyerSys: string;
  buyerName?: string;
  buyerPhone?: string;
}): CreditMarketplaceListing {
  const buyerSys = cleanSysNum(input.buyerSys);
  if (!buyerSys) throw new Error('זיהוי מערכת הקונה חסר.');

  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  const idx = all.findIndex((l) => l.id === input.listingId);
  if (idx < 0) throw new Error('ההצעה לא נמצאה בזירת המסחר.');
  const item = all[idx];
  if (item.status !== 'open') {
    throw new Error('הצעה זו כבר שמורה לקונה אחר או שהושלמה.');
  }
  if (item.sellerSys === buyerSys) {
    throw new Error('לא ניתן לרכוש הצעת מכירה של המערכת שלך.');
  }

  all[idx] = {
    ...item,
    status: 'awaiting_transfer',
    buyerSys,
    buyerName: String(input.buyerName || `מערכת ${buyerSys}`).trim().slice(0, 80),
    buyerPhone: String(input.buyerPhone || '').trim().slice(0, 30),
    reservedAt: new Date().toISOString(),
  };
  writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all);
  return all[idx];
}

export function markMarketplaceTransferSent(input: {
  listingId: string;
  buyerSys: string;
  transferReference?: string;
}): CreditMarketplaceListing {
  const buyerSys = cleanSysNum(input.buyerSys);
  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  const idx = all.findIndex((l) => l.id === input.listingId);
  if (idx < 0) throw new Error('הצעה לא נמצאה.');
  const item = all[idx];
  if (item.buyerSys !== buyerSys) {
    throw new Error('רק הקונה ששמר עסקה זו יכול לסמן שהתשלום הועבר.');
  }
  if (item.status !== 'awaiting_transfer' && item.status !== 'transfer_marked') {
    throw new Error('סטטוס העסקה אינו מאפשר דיווח העברה.');
  }
  all[idx] = {
    ...item,
    status: 'transfer_marked',
    transferReference: String(input.transferReference || 'אושר ע״י הקונה').trim().slice(0, 100),
    transferMarkedAt: new Date().toISOString(),
  };
  writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all);
  return all[idx];
}

export function confirmMarketplaceRelease(input: {
  listingId: string;
  actorSys?: string;
  isSuperAdmin?: boolean;
}): CreditMarketplaceListing {
  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  const idx = all.findIndex((l) => l.id === input.listingId);
  if (idx < 0) throw new Error('העסקה לא נמצאה.');
  const item = all[idx];
  if (
    !input.isSuperAdmin &&
    cleanSysNum(input.actorSys) !== item.sellerSys
  ) {
    throw new Error('רק המוכר (או המנהל הראשי) יכול לאשר קבלת תשלום ולשחרר קרדיטים.');
  }
  if (
    (item.status !== 'awaiting_transfer' && item.status !== 'transfer_marked') ||
    !item.buyerSys
  ) {
    throw new Error('אין קונה פעיל הממתין לשחרור בעסקה זו.');
  }

  releaseEscrowCredits(item.sellerSys, item.buyerSys, item.creditsAmount);
  all[idx] = {
    ...item,
    status: 'completed',
    completedAt: new Date().toISOString(),
  };
  writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all);
  return all[idx];
}

export function cancelMarketplaceListing(input: {
  listingId: string;
  actorSys?: string;
  isSuperAdmin?: boolean;
}): CreditMarketplaceListing {
  const all = readJsonSafe<CreditMarketplaceListing[]>(MARKETPLACE_LISTINGS_FILE, []);
  const idx = all.findIndex((l) => l.id === input.listingId);
  if (idx < 0) throw new Error('ההצעה לא נמצאה.');
  const item = all[idx];
  const cleanActor = cleanSysNum(input.actorSys);
  if (!input.isSuperAdmin && cleanActor !== item.sellerSys && cleanActor !== item.buyerSys) {
    throw new Error('אין הרשאה לבטל עסקה זו.');
  }
  if (item.status === 'completed' || item.status === 'cancelled') {
    throw new Error('לא ניתן לבטל עסקה שכבר הושלמה או בוטלה.');
  }

  if (cleanActor === item.buyerSys && !input.isSuperAdmin && item.sellerSys !== cleanActor) {
    // Buyer releases reservation back to open market
    all[idx] = {
      ...item,
      status: 'open',
      buyerSys: undefined,
      buyerName: undefined,
      buyerPhone: undefined,
      transferReference: undefined,
      reservedAt: undefined,
      transferMarkedAt: undefined,
    };
    writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all);
    return all[idx];
  }

  // Seller or Super-Admin cancels listing -> refund escrow to seller
  releaseEscrowCredits(item.sellerSys, null, item.creditsAmount);
  all[idx] = {
    ...item,
    status: 'cancelled',
    completedAt: new Date().toISOString(),
  };
  writeJsonSafe(MARKETPLACE_LISTINGS_FILE, all);
  return all[idx];
}

// =============================================================================
// 5. FULL COMMUNITY USER FORUM + CENTRALIZED PHONE FORUM SETTINGS
// =============================================================================

export interface ForumUserRecord {
  id: string;
  username: string;
  displayName: string;
  tenantSys?: string;
  passwordSalt: string;
  passwordHash: string;
  reputation: number;
  postsCount: number;
  repliesCount: number;
  role: 'member' | 'moderator' | 'admin';
  createdAt: string;
}

export interface ForumUserPublic {
  id: string;
  username: string;
  displayName: string;
  tenantSys?: string;
  reputation: number;
  postsCount: number;
  repliesCount: number;
  role: 'member' | 'moderator' | 'admin';
  createdAt: string;
}

export interface ForumReply {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  body: string;
  source: 'web' | 'phone';
  createdAt: string;
}

export interface ForumPost {
  id: string;
  topicId: string;
  topicLabel: string;
  title: string;
  body: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorSys?: string;
  source: 'web' | 'phone';
  pinned?: boolean;
  approved: boolean;
  upvotes: number;
  upvotedBy: string[];
  ratings: Record<string, number>; // userIdOrSys -> 1..5
  averageRating: number;
  ratingsCount: number;
  replies: ForumReply[];
  createdAt: string;
  updatedAt: string;
}

export interface ForumTopicConfig {
  id: string;
  label: string;
  description: string;
  dtmfKey: string;
}

export interface PhoneForumConfig {
  enabled: boolean;
  welcomePrompt: string;
  allowPhonePosting: boolean;
  allowPhoneReplies: boolean;
  allowPhoneRating: boolean;
  requireModerationForPhonePosts: boolean;
  maxRecordingSeconds: number;
  readRepliesCount: number;
  topics: ForumTopicConfig[];
  moderationNotes: string;
  updatedAt: string;
}

const DEFAULT_PHONE_FORUM_CONFIG: PhoneForumConfig = {
  enabled: true,
  welcomePrompt:
    'ברוכים הבאים לפורום המשתמשים המאוחד. כאן ניתן להאזין לדיונים, להגיב, לדרג ולהעלות נושאים חדשים.',
  allowPhonePosting: true,
  allowPhoneReplies: true,
  allowPhoneRating: true,
  requireModerationForPhonePosts: false,
  maxRecordingSeconds: 120,
  readRepliesCount: 5,
  topics: [
    { id: 'general', label: 'דיונים כלליים והמלצות', description: 'שיתוף חוויות ודיוני קהילה', dtmfKey: '1' },
    { id: 'tips', label: 'טיפים והגדרות בוט AI', description: 'הגדרות קול, תסריטים ושיפור ביצועים', dtmfKey: '2' },
    { id: 'forum_filter', label: 'סינון פורומים וקווי תוכן', description: 'ניהול כללי סינון וצנתוקים', dtmfKey: '3' },
    { id: 'marketplace_qa', label: 'שאלות ותשובות על קרדיטים ומסחר', description: 'התייעצות על חבילות ומסחר', dtmfKey: '4' },
  ],
  moderationNotes: 'הפורום מיועד לשיח מקצועי ומכבד בלבד בשפה נקייה.',
  updatedAt: new Date().toISOString(),
};

interface ForumSessionEntry {
  userId: string;
  username: string;
  expiresAt: number;
}
const forumSessions = new Map<string, ForumSessionEntry>();

function hashPasswordScrypt(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

function toPublicForumUser(u: ForumUserRecord): ForumUserPublic {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    tenantSys: u.tenantSys,
    reputation: u.reputation || 0,
    postsCount: u.postsCount || 0,
    repliesCount: u.repliesCount || 0,
    role: u.role || 'member',
    createdAt: u.createdAt,
  };
}

export function getPhoneForumConfig(): PhoneForumConfig {
  const saved = readJsonSafe<Partial<PhoneForumConfig>>(PHONE_FORUM_CONFIG_FILE, {});
  return {
    ...DEFAULT_PHONE_FORUM_CONFIG,
    ...saved,
    topics:
      Array.isArray(saved.topics) && saved.topics.length > 0
        ? saved.topics
        : DEFAULT_PHONE_FORUM_CONFIG.topics,
  };
}

export function savePhoneForumConfig(patch: Partial<PhoneForumConfig>): PhoneForumConfig {
  const cur = getPhoneForumConfig();
  const nextTopics = Array.isArray(patch.topics)
    ? patch.topics
        .filter((t) => t && t.label?.trim())
        .map((t, i) => ({
          id: String(t.id || `topic_${i + 1}`).trim(),
          label: String(t.label).trim().slice(0, 60),
          description: String(t.description || '').trim().slice(0, 140),
          dtmfKey: String(t.dtmfKey || i + 1).replace(/\D/g, '').slice(0, 2) || String(i + 1),
        }))
    : cur.topics;

  const next: PhoneForumConfig = {
    ...cur,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    welcomePrompt:
      typeof patch.welcomePrompt === 'string' && patch.welcomePrompt.trim()
        ? patch.welcomePrompt.trim().slice(0, 400)
        : cur.welcomePrompt,
    allowPhonePosting:
      patch.allowPhonePosting !== undefined
        ? Boolean(patch.allowPhonePosting)
        : cur.allowPhonePosting,
    allowPhoneReplies:
      patch.allowPhoneReplies !== undefined
        ? Boolean(patch.allowPhoneReplies)
        : cur.allowPhoneReplies,
    allowPhoneRating:
      patch.allowPhoneRating !== undefined
        ? Boolean(patch.allowPhoneRating)
        : cur.allowPhoneRating,
    requireModerationForPhonePosts:
      patch.requireModerationForPhonePosts !== undefined
        ? Boolean(patch.requireModerationForPhonePosts)
        : cur.requireModerationForPhonePosts,
    maxRecordingSeconds: Math.min(
      300,
      Math.max(15, Number(patch.maxRecordingSeconds) || cur.maxRecordingSeconds)
    ),
    readRepliesCount: Math.min(
      20,
      Math.max(1, Number(patch.readRepliesCount) || cur.readRepliesCount)
    ),
    topics: nextTopics.length > 0 ? nextTopics : cur.topics,
    moderationNotes:
      typeof patch.moderationNotes === 'string'
        ? patch.moderationNotes.trim().slice(0, 500)
        : cur.moderationNotes,
    updatedAt: new Date().toISOString(),
  };
  writeJsonSafe(PHONE_FORUM_CONFIG_FILE, next);
  return next;
}

export function registerForumUser(input: {
  username: string;
  displayName?: string;
  password: string;
  tenantSys?: string;
}): { user: ForumUserPublic; sessionToken: string } {
  const cleanUser = String(input.username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._\u0590-\u05ff-]/g, '');
  if (cleanUser.length < 2 || cleanUser.length > 32) {
    throw new Error('שם המשתמש חייב להכיל בין 2 ל-32 תווים.');
  }
  const password = String(input.password || '');
  if (password.length < 4) {
    throw new Error('הסיסמה חייבת להכיל לפחות 4 תווים.');
  }
  const users = readJsonSafe<ForumUserRecord[]>(FORUM_USERS_FILE, []);
  if (users.some((u) => u.username === cleanUser)) {
    throw new Error('שם משתמש זה כבר תפוס בפורום.');
  }

  const salt = randomBytes(16).toString('hex');
  const hash = hashPasswordScrypt(password, salt);
  const created: ForumUserRecord = {
    id: `fusr_${randomUUID().slice(0, 8)}`,
    username: cleanUser,
    displayName: String(input.displayName || cleanUser).trim().slice(0, 48),
    tenantSys: cleanSysNum(input.tenantSys) || undefined,
    passwordSalt: salt,
    passwordHash: hash,
    reputation: 10,
    postsCount: 0,
    repliesCount: 0,
    role: 'member',
    createdAt: new Date().toISOString(),
  };
  users.push(created);
  writeJsonSafe(FORUM_USERS_FILE, users);

  const token = randomBytes(32).toString('hex');
  forumSessions.set(token, {
    userId: created.id,
    username: created.username,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  return { user: toPublicForumUser(created), sessionToken: token };
}

export function loginForumUser(input: {
  username: string;
  password: string;
}): { user: ForumUserPublic; sessionToken: string } {
  const cleanUser = String(input.username || '').trim().toLowerCase();
  const password = String(input.password || '');
  const users = readJsonSafe<ForumUserRecord[]>(FORUM_USERS_FILE, []);
  const user = users.find((u) => u.username === cleanUser);
  if (!user) {
    throw new Error('שם משתמש או סיסמה שגויים.');
  }
  const computed = hashPasswordScrypt(password, user.passwordSalt);
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(user.passwordHash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error('שם משתמש או סיסמה שגויים.');
  }

  const token = randomBytes(32).toString('hex');
  forumSessions.set(token, {
    userId: user.id,
    username: user.username,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  return { user: toPublicForumUser(user), sessionToken: token };
}

export function verifyForumSessionToken(token?: string): ForumUserPublic | null {
  if (!token) return null;
  const entry = forumSessions.get(token.trim());
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    forumSessions.delete(token);
    return null;
  }
  const users = readJsonSafe<ForumUserRecord[]>(FORUM_USERS_FILE, []);
  const user = users.find((u) => u.id === entry.userId);
  return user ? toPublicForumUser(user) : null;
}

function seedDefaultPostsIfEmpty(): ForumPost[] {
  const existing = readJsonSafe<ForumPost[]>(FORUM_POSTS_FILE, []);
  if (existing.length > 0) return existing;
  const now = new Date().toISOString();
  const initial: ForumPost[] = [
    {
      id: 'post_welcome_1',
      topicId: 'general',
      topicLabel: 'דיונים כלליים והמלצות',
      title: 'ברוכים הבאים לפורום המשתמשים המאוחד של טלבוט — השלוחה החכמה',
      body: 'כאן תוכלו לשתף טיפים על בניית תסריטי שיחה, הגדרות קול אנושי, ניהול חוקי סינון לקווי פורומים, הפקת קריינויות ומנגינות רקע, והתייעצות עם בעלי מערכות נוספים. הפורום פעיל ומסונכרן במלואו גם באתר וגם בשלוחת הפורום הטלפונית!',
      authorId: 'system',
      authorUsername: 'yemot_team',
      authorDisplayName: 'הנהלת הפלטפורמה',
      source: 'web',
      pinned: true,
      approved: true,
      upvotes: 12,
      upvotedBy: [],
      ratings: { system: 5 },
      averageRating: 5,
      ratingsCount: 1,
      replies: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'post_tips_1',
      topicId: 'tips',
      topicLabel: 'טיפים והגדרות בוט AI',
      title: 'המלצה לבחירת קול מהיר ומדויק למוקד שירות',
      body: 'מניסיון של כמה שבועות במערכת: מומלץ לשלב מהירות דיבור 1.05 עם הנחיה קצרה לתשובות של עד שני משפטים. זה משאיר את השיחה קולחת וחסכונית בקרדיטים.',
      authorId: 'system_tip',
      authorUsername: 'avi_admin',
      authorDisplayName: 'אבי — מנהל מוקד',
      source: 'web',
      pinned: false,
      approved: true,
      upvotes: 8,
      upvotedBy: [],
      ratings: { seed1: 5, seed2: 4 },
      averageRating: 4.5,
      ratingsCount: 2,
      replies: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
  writeJsonSafe(FORUM_POSTS_FILE, initial);
  return initial;
}

export function listForumPosts(options?: {
  topicId?: string;
  search?: string;
  sort?: 'newest' | 'top_rated' | 'most_active';
  includeUnapproved?: boolean;
}): ForumPost[] {
  let posts = seedDefaultPostsIfEmpty();
  if (!options?.includeUnapproved) {
    posts = posts.filter((p) => p.approved !== false);
  }
  if (options?.topicId && options.topicId !== 'all') {
    posts = posts.filter((p) => p.topicId === options.topicId);
  }
  if (options?.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    posts = posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.authorDisplayName.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q)
    );
  }
  const sort = options?.sort || 'newest';
  return [...posts].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (sort === 'top_rated') {
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.upvotes - a.upvotes;
    }
    if (sort === 'most_active') {
      return b.replies.length + b.upvotes - (a.replies.length + a.upvotes);
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function listForumLeaderboard(): ForumUserPublic[] {
  const users = readJsonSafe<ForumUserRecord[]>(FORUM_USERS_FILE, []);
  return users
    .map(toPublicForumUser)
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 20);
}

function bumpUserStats(
  userId: string,
  deltas: { reputation?: number; posts?: number; replies?: number }
): void {
  if (!userId) return;
  const users = readJsonSafe<ForumUserRecord[]>(FORUM_USERS_FILE, []);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return;
  users[idx].reputation = Math.max(0, (users[idx].reputation || 0) + (deltas.reputation || 0));
  users[idx].postsCount = Math.max(0, (users[idx].postsCount || 0) + (deltas.posts || 0));
  users[idx].repliesCount = Math.max(0, (users[idx].repliesCount || 0) + (deltas.replies || 0));
  writeJsonSafe(FORUM_USERS_FILE, users);
}

export function createForumPost(input: {
  topicId: string;
  title: string;
  body: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorSys?: string;
  source: 'web' | 'phone';
}): ForumPost {
  const cfg = getPhoneForumConfig();
  const topic =
    cfg.topics.find((t) => t.id === input.topicId || t.dtmfKey === input.topicId) ||
    cfg.topics[0];
  const title = String(input.title || '').trim();
  const body = String(input.body || '').trim();
  if (!title || title.length < 2) throw new Error('יש להזין כותרת לנושא.');
  if (!body || body.length < 2) throw new Error('יש להזין תוכן להודעה.');

  const now = new Date().toISOString();
  const approved =
    input.source === 'phone' ? !cfg.requireModerationForPhonePosts : true;

  const post: ForumPost = {
    id: `fp_${randomUUID().slice(0, 8)}`,
    topicId: topic.id,
    topicLabel: topic.label,
    title: title.slice(0, 160),
    body: body.slice(0, 4000),
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    authorDisplayName: input.authorDisplayName,
    authorSys: cleanSysNum(input.authorSys) || undefined,
    source: input.source,
    pinned: false,
    approved,
    upvotes: 0,
    upvotedBy: [],
    ratings: {},
    averageRating: 0,
    ratingsCount: 0,
    replies: [],
    createdAt: now,
    updatedAt: now,
  };

  const all = seedDefaultPostsIfEmpty();
  all.unshift(post);
  writeJsonSafe(FORUM_POSTS_FILE, all.slice(0, 1500));
  bumpUserStats(input.authorId, { reputation: 5, posts: 1 });
  return post;
}

export function replyForumPost(input: {
  postId: string;
  body: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  source: 'web' | 'phone';
}): ForumPost {
  const cleanBody = String(input.body || '').trim();
  if (!cleanBody) throw new Error('יש להזין תוכן לתגובה.');
  const all = seedDefaultPostsIfEmpty();
  const idx = all.findIndex((p) => p.id === input.postId);
  if (idx < 0) throw new Error('הדיון לא נמצא.');

  const reply: ForumReply = {
    id: `fr_${randomUUID().slice(0, 8)}`,
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    authorDisplayName: input.authorDisplayName,
    body: cleanBody.slice(0, 2000),
    source: input.source,
    createdAt: new Date().toISOString(),
  };

  all[idx].replies.push(reply);
  all[idx].updatedAt = new Date().toISOString();
  writeJsonSafe(FORUM_POSTS_FILE, all);
  bumpUserStats(input.authorId, { reputation: 2, replies: 1 });
  bumpUserStats(all[idx].authorId, { reputation: 1 });
  return all[idx];
}

export function rateForumPost(input: {
  postId: string;
  raterKey: string;
  stars?: number;
  toggleUpvote?: boolean;
}): ForumPost {
  const all = seedDefaultPostsIfEmpty();
  const idx = all.findIndex((p) => p.id === input.postId);
  if (idx < 0) throw new Error('הדיון לא נמצא.');
  const post = all[idx];
  const rater = String(input.raterKey || '').trim();
  if (!rater) throw new Error('נדרש זיהוי משתמש לדירוג.');

  if (input.toggleUpvote) {
    const already = post.upvotedBy.includes(rater);
    if (already) {
      post.upvotedBy = post.upvotedBy.filter((x) => x !== rater);
      post.upvotes = Math.max(0, post.upvotes - 1);
      bumpUserStats(post.authorId, { reputation: -2 });
    } else {
      post.upvotedBy.push(rater);
      post.upvotes += 1;
      bumpUserStats(post.authorId, { reputation: 2 });
    }
  }

  if (typeof input.stars === 'number' && !Number.isNaN(input.stars)) {
    const clamped = Math.min(5, Math.max(1, Math.round(input.stars)));
    const hadRating = typeof post.ratings[rater] === 'number';
    post.ratings[rater] = clamped;
    const vals = Object.values(post.ratings);
    post.ratingsCount = vals.length;
    post.averageRating =
      vals.length > 0
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
        : 0;
    if (!hadRating && clamped >= 4) {
      bumpUserStats(post.authorId, { reputation: 3 });
    }
  }

  post.updatedAt = new Date().toISOString();
  all[idx] = post;
  writeJsonSafe(FORUM_POSTS_FILE, all);
  return post;
}

export function moderateForumPost(input: {
  postId: string;
  action: 'approve' | 'pin' | 'unpin' | 'delete';
}): { ok: boolean; deleted?: boolean; post?: ForumPost } {
  const all = seedDefaultPostsIfEmpty();
  const idx = all.findIndex((p) => p.id === input.postId);
  if (idx < 0) throw new Error('הדיון לא נמצא.');
  if (input.action === 'delete') {
    all.splice(idx, 1);
    writeJsonSafe(FORUM_POSTS_FILE, all);
    return { ok: true, deleted: true };
  }
  if (input.action === 'approve') all[idx].approved = true;
  if (input.action === 'pin') all[idx].pinned = true;
  if (input.action === 'unpin') all[idx].pinned = false;
  all[idx].updatedAt = new Date().toISOString();
  writeJsonSafe(FORUM_POSTS_FILE, all);
  return { ok: true, post: all[idx] };
}

export async function scanSystemCapabilitiesForCsDraft(
  apiKey?: string,
  currentConfig?: Partial<GlobalCompanyCsConfig>
): Promise<Partial<GlobalCompanyCsConfig>> {
  const packagesLines = CREDIT_PACKAGES.map(
    (p) => `- ${p.name}: ${p.credits.toLocaleString('he-IL')} קרדיטים${p.bonusCredits ? ` + ${p.bonusCredits} בונוס` : ''} במחיר ${p.priceIls} ש״ח (${p.subtitle})`
  ).join('\n');

  const rawInventoryText = [
    'מודל 1 — מענה קולי חכם ובוט שיחה AI (מקש 1 בשלוחת הניהול):',
    'מענה טלפוני רציף וטבעי בעברית ללא הקשת סולמית, עם 59+ קולות אולפן פרימיום (גוגל סטודיו Chirp3-HD, אילבן-לאבס V3, OpenAI, Azure), זיהוי דוברים, זיכרון שיחות חוזר, 5 תפקידים מובנים (מזכירות, מכירות, שירות לקוחות, שיחה חופשית ואיסוף הקלטות), הפקת עלונים ומסמכי PDF/Word/Excel ושליחתם במייל.',
    '',
    'מודל 2 — סינון תוכן וניהול פורומים AI (מקש 2 בשלוחת הניהול):',
    'בדיקת כל הקלטה בקו בזמן אמת מול כללי סינון גמישים (נושא הקו, מותר להעלות, אסור להעלות, צינתוק התראות). כולל אישור מהיר והקראת הבנת הכלל בקול רובוטי בטלפון כדי לוודא שהמערכת הבינה נכון, 3 מצבי קול נפרדים (קול המקליט המקורי, גוגל סטודיו או מיקרוסופט חינמי), וטיפול טלפוני בהודעות שנפסלו (אישור לשלוחה, מחיקה או דילוג).',
    '',
    'מודל 3 — מודל הקריינות החכמה והלחנת מוזיקה (מקש 3 בשלוחת הניהול):',
    'יצירת קריינויות שידור מקצועיות מהקלדה באתר או מהקלטה בקול/בטלפון, תיאור חופשי של מטרת הקריינות והוספת מנגינת רקע אוטומטית על ידי הבוט (או מבחירה מתוך מאגר סגנונות ותיאור מותאם + צלילי פתיחה וסיום וביפ הקלטה), עם פריסה בלחיצה לשלוחת ברוכים הבאים (M1000), החלפת הודעות מערכת של ימות המשיח (M0000/M1012/M1021) או שלוחת השמעת קבצים, ואפשרות החזרה לברירת המחדל.',
    '',
    'שלוחת השירות, הקרדיטים והקהילה:',
    'מקש 4 ליתרת קרדיטים וסנכרון קולות; מקש 5 לצ׳אט שירות לקוחות; מקש 6 להשארת הודעה להנהלת טלבוט ושמיעת תשובה פרטית; מקש 7 לזירת מסחר קרדיטים P2P בין משתמשים; מקש 8 לפורום משתמשים טלפוני וקהילתי; מקש 9 לאשף התקנה אוטומטית של השלוחות.',
  ].join('\n');

  const fallbackDraft: Partial<GlobalCompanyCsConfig> = {
    companyName: currentConfig?.companyName?.trim() || 'טלבוט',
    tagline:
      'טלבוט מציגה את השלוחה החכמה — מערכת אחת מאוחדת למענה קולי AI, סינון פורומים וקריינות מקצועית בימות המשיח',
    aboutCompany:
      'חברת טלבוט פיתחה את "השלוחה החכמה" — פלטפורמה אחת מאוחדת לימות המשיח שמרכזת את כל כלי הבינה המלאכותית לקו הטלפון במקום אחד:\n\n' +
      rawInventoryText,
    servicesAndPackages:
      'אצלנו כל הפעולות במודל המענה הקולי, בסינון הפורומים ובמודל הקריינות החכמה עובדות על אותה יתרת קרדיטים משותפת.\n' +
      'ניתן לרכוש קרדיטים אונליין בחבילות הבאות:\n' +
      packagesLines +
      '\n\nבנוסף פועלת זירת מסחר בין משתמשים לקנייה ומכירה של קרדיטים בנאמנות מאובטחת.',
    greetingText:
      'שלום וברוכים הבאים לשירות הלקוחות של טלבוט! אני כאן כדי להסביר לכם על השלוחה החכמה, המודלים שלנו, החבילות והחיבור לקו ימות המשיח שלכם. במה אוכל לעזור?',
    systemInstructions:
      'ענה בעברית טבעית, אדיבה ומדויקת בשם חברת טלבוט על "השלוחה החכמה".\n' +
      'הסבר לפי הצורך על שלושת המודלים (מענה קולי חכם, סינון פורומים והקראת כללים רובוטית, ומודל הקריינות ומוזיקת הרקע), על ההתקנה המהירה מהאתר או ממקש 9 בשלוחה, על חבילות הקרדיטים, ועל האפשרות להשאיר הודעה אישית להנהלה במקש 6 או באתר.\n' +
      'אל תציין שמות קבצים פנימיים, מפתחות API או עלויות ספק.',
  };

  if (!apiKey) {
    return fallbackDraft;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `אתה עורך תוכן ראשי בחברת "טלבוט" המפתחת את מערכת "השלוחה החכמה" לימות המשיח.
סרקנו את כלל היכולות והפונקציות הפעילות במערכת היום:
${rawInventoryText}

חבילות הקרדיטים במערכת:
${packagesLines}

כתוב טיוטה טבעית, קריאה וזורמת בעברית — כאילו המנהל הקליד אותה בעצמו כדי שיוכל לערוך, למחוק שורות או להוסיף הערות חופשיות (בלי קוד, בלי JSON, בלי כוכביות מארקדאון).
החזר בדיוק JSON עם השדות האלה:
{
  "companyName": "טלבוט",
  "tagline": "שורת סלוגן קצרה וחמה בעברית",
  "aboutCompany": "סקירה טבעית ומסודרת בשורות על המערכת ושלושת המודלים (מענה קולי AI, סינון פורומים והקריינות החכמה + הקהילה)",
  "servicesAndPackages": "הסבר טבעי ונעים על החבילות והקרדיטים ומסחר ה-P2P",
  "greetingText": "משפט פתיחה מזמין ללקוח בשירות הלקוחות של טלבוט",
  "systemInstructions": "הנחיות קצרות וברורות לנציג הבוט בטון אנושי שאפשר לערוך בחופשיות"
}`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: { responseMimeType: 'application/json' },
    });
    const raw = (res.text || '{}').replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(raw) as Partial<GlobalCompanyCsConfig>;
    return {
      companyName: String(parsed.companyName || fallbackDraft.companyName).trim(),
      tagline: String(parsed.tagline || fallbackDraft.tagline).trim(),
      aboutCompany: String(parsed.aboutCompany || fallbackDraft.aboutCompany).trim(),
      servicesAndPackages: String(parsed.servicesAndPackages || fallbackDraft.servicesAndPackages).trim(),
      greetingText: String(parsed.greetingText || fallbackDraft.greetingText).trim(),
      systemInstructions: String(parsed.systemInstructions || fallbackDraft.systemInstructions).trim(),
    };
  } catch {
    return fallbackDraft;
  }
}

// =============================================================================
// EXPRESS ROUTER REGISTRATION
// =============================================================================

export interface PlatformHubDeps {
  verifySuperAdminAuth: (req: express.Request) => boolean;
  verifyTenantAccess: (
    req: express.Request
  ) => Promise<{ ok: boolean; tenantSys?: string; tenantName?: string; error?: string }>;
  getActiveGeminiKey?: () => string | undefined;
}

export function registerPlatformHubRoutes(
  app: express.Express,
  deps: PlatformHubDeps
): void {
  const requireTenant = async (
    req: express.Request,
    res: express.Response
  ): Promise<{ tenantSys: string; tenantName: string } | null> => {
    const auth = await deps.verifyTenantAccess(req);
    if (!auth.ok || !auth.tenantSys) {
      res.status(401).json({ error: auth.error || 'נדרשת התחברות למערכת כדי לבצע פעולה זו.' });
      return null;
    }
    return { tenantSys: auth.tenantSys, tenantName: auth.tenantName || `מערכת ${auth.tenantSys}` };
  };

  // --- A. Credits Store, Estimator & Purchase (Sanitized for regular users!) ---
  app.get('/api/hub/credits/packages', (_req, res) => {
    res.json({
      ok: true,
      packages: CREDIT_PACKAGES,
      rates: RETAIL_ESTIMATOR_RATES,
    });
  });

  app.post('/api/hub/credits/estimate', (req, res) => {
    const est = estimateRetailCredits(req.body || {});
    res.json({ ok: true, estimate: est });
  });

  app.get('/api/hub/credits/wallet', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    const credits = sanitizeCreditsForTenant(tenant.tenantSys);
    const purchases = getCreditPurchasesForTenant(tenant.tenantSys);
    res.json({ ok: true, credits, purchases });
  });

  app.post('/api/hub/credits/purchase', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const record = purchaseCreditPackage({
        tenantSys: tenant.tenantSys,
        packageId: String(req.body?.packageId || ''),
        paymentMethod: req.body?.paymentMethod || 'credit_card',
        cardNumber: req.body?.cardNumber,
        cardExpiry: req.body?.cardExpiry,
        cardCvv: req.body?.cardCvv,
        cardHolderName: req.body?.cardHolderName,
      });
      const credits = sanitizeCreditsForTenant(tenant.tenantSys);
      const purchases = getCreditPurchasesForTenant(tenant.tenantSys);
      res.json({
        ok: true,
        purchase: record,
        credits,
        purchases,
        message: `הרכישה הושלמה בהצלחה! ${record.creditsGranted.toLocaleString('he-IL')} קרדיטים נוספו ליתרתך.`,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'התשלום נכשל.' });
    }
  });

  // --- B. Company Support Inbox (Per-User Isolated) ---
  app.get('/api/hub/support-messages', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    res.json({
      ok: true,
      messages: listSupportMessagesForTenant(tenant.tenantSys),
    });
  });

  app.post('/api/hub/support-messages', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const created = createSupportMessage({
        tenantSys: tenant.tenantSys,
        senderName: req.body?.senderName || tenant.tenantName,
        senderPhone: req.body?.senderPhone,
        source: 'web',
        subject: req.body?.subject,
        message: req.body?.message,
      });
      res.json({
        ok: true,
        item: created,
        messages: listSupportMessagesForTenant(tenant.tenantSys),
        message: 'ההודעה נשלחה בהצלחה להנהלת החברה! התשובה תופיע כאן ותוקרא גם בשלוחת ההודעות מהחברה.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'שליחת ההודעה נכשלה.' });
    }
  });

  // --- C. Global Company AI Customer Service Chat ---
  app.get('/api/hub/company-cs/info', (_req, res) => {
    const cfg = getCompanyCsConfig();
    res.json({
      ok: true,
      enabled: cfg.enabled,
      companyName: cfg.companyName,
      tagline: cfg.tagline,
      supportHours: cfg.supportHours,
      contactPhone: cfg.contactPhone,
      contactEmail: cfg.contactEmail,
      greetingText: cfg.greetingText,
    });
  });

  app.post('/api/hub/company-cs/chat', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const result = await askCompanyCustomerService({
        question: String(req.body?.question || ''),
        history: Array.isArray(req.body?.history) ? req.body.history : [],
        tenantSys: tenant.tenantSys,
        forVoice: false,
      });
      res.json({ ok: true, reply: result.reply });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'פנייה לשירות הלקוחות נכשלה.',
      });
    }
  });

  // --- D. P2P Credits Marketplace (Escrow-Backed) ---
  app.get('/api/hub/marketplace/listings', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    res.json({
      ok: true,
      listings: listMarketplaceListings(tenant.tenantSys),
      credits: sanitizeCreditsForTenant(tenant.tenantSys),
    });
  });

  app.post('/api/hub/marketplace/listings', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const listing = createMarketplaceListing({
        sellerSys: tenant.tenantSys,
        sellerName: req.body?.sellerName || tenant.tenantName,
        creditsAmount: Number(req.body?.creditsAmount),
        askingPriceIls: Number(req.body?.askingPriceIls),
        paymentMethod: req.body?.paymentMethod || 'bank_transfer',
        bankName: req.body?.bankName,
        bankBranch: req.body?.bankBranch,
        bankAccount: req.body?.bankAccount,
        accountOwnerName: String(req.body?.accountOwnerName || ''),
        bitPhone: req.body?.bitPhone,
        notes: req.body?.notes,
      });
      res.json({
        ok: true,
        listing,
        listings: listMarketplaceListings(tenant.tenantSys),
        credits: sanitizeCreditsForTenant(tenant.tenantSys),
        message: 'הצעת המכירה פורסמה! הקרדיטים נשמרו בנאמנות עד לאישור העסקה.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'פרסום ההצעה נכשל.' });
    }
  });

  app.post('/api/hub/marketplace/buy', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const updated = initiateMarketplacePurchase({
        listingId: String(req.body?.listingId || ''),
        buyerSys: tenant.tenantSys,
        buyerName: tenant.tenantName,
        buyerPhone: req.body?.buyerPhone,
      });
      res.json({
        ok: true,
        listing: updated,
        listings: listMarketplaceListings(tenant.tenantSys),
        message: 'העסקה נשמרה עבורך! בצע כעת את ההעברה לפרטי המוכר וסמן "העברתי תשלום".',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'שמירת העסקה נכשלה.' });
    }
  });

  app.post('/api/hub/marketplace/mark-paid', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const updated = markMarketplaceTransferSent({
        listingId: String(req.body?.listingId || ''),
        buyerSys: tenant.tenantSys,
        transferReference: req.body?.transferReference,
      });
      res.json({
        ok: true,
        listing: updated,
        listings: listMarketplaceListings(tenant.tenantSys),
        message: 'דיווח התשלום נרשם! המוכר יאשר את קבלת הכסף והקרדיטים יעברו אליך מיידית.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'עדכון הדיווח נכשל.' });
    }
  });

  app.post('/api/hub/marketplace/confirm-release', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const updated = confirmMarketplaceRelease({
        listingId: String(req.body?.listingId || ''),
        actorSys: tenant.tenantSys,
        isSuperAdmin: false,
      });
      res.json({
        ok: true,
        listing: updated,
        listings: listMarketplaceListings(tenant.tenantSys),
        credits: sanitizeCreditsForTenant(tenant.tenantSys),
        message: 'התשלום אושר והקרדיטים שוחררו בהצלחה לקונה!',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'שחרור הקרדיטים נכשל.' });
    }
  });

  app.post('/api/hub/marketplace/cancel', async (req, res) => {
    const tenant = await requireTenant(req, res);
    if (!tenant) return;
    try {
      const updated = cancelMarketplaceListing({
        listingId: String(req.body?.listingId || ''),
        actorSys: tenant.tenantSys,
        isSuperAdmin: false,
      });
      res.json({
        ok: true,
        listing: updated,
        listings: listMarketplaceListings(tenant.tenantSys),
        credits: sanitizeCreditsForTenant(tenant.tenantSys),
        message: 'העסקה בוטלה והקרדיטים הוחזרו לזמינות.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'ביטול העסקה נכשל.' });
    }
  });

  // --- E. Community User Forum (Auth + Posts + Replies + Ratings + Leaderboard) ---
  const extractForumUser = (req: express.Request): ForumUserPublic | null => {
    const authHeader = String(req.get('authorization') || '');
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : String(req.get('x-forum-token') || '').trim();
    return verifyForumSessionToken(token);
  };

  app.post('/api/hub/forum/auth/register', async (req, res) => {
    const tenantAuth = await deps.verifyTenantAccess(req).catch(() => ({ ok: false, tenantSys: undefined }));
    try {
      const out = registerForumUser({
        username: String(req.body?.username || ''),
        displayName: req.body?.displayName,
        password: String(req.body?.password || ''),
        tenantSys: tenantAuth.ok ? tenantAuth.tenantSys : undefined,
      });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'ההרשמה לפורום נכשלה.' });
    }
  });

  app.post('/api/hub/forum/auth/login', (req, res) => {
    try {
      const out = loginForumUser({
        username: String(req.body?.username || ''),
        password: String(req.body?.password || ''),
      });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'התחברות נכשלה.' });
    }
  });

  app.get('/api/hub/forum/auth/me', (req, res) => {
    const user = extractForumUser(req);
    if (!user) {
      res.status(401).json({ error: 'לא מחובר לפורום.' });
      return;
    }
    res.json({ ok: true, user });
  });

  app.get('/api/hub/forum/posts', (req, res) => {
    const topicId = typeof req.query.topicId === 'string' ? req.query.topicId : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const sort =
      req.query.sort === 'top_rated' || req.query.sort === 'most_active'
        ? req.query.sort
        : 'newest';
    const cfg = getPhoneForumConfig();
    res.json({
      ok: true,
      posts: listForumPosts({ topicId, search, sort }),
      topics: cfg.topics,
      leaderboard: listForumLeaderboard(),
    });
  });

  app.post('/api/hub/forum/posts', async (req, res) => {
    const user = extractForumUser(req);
    if (!user) {
      res.status(401).json({ error: 'יש להתחבר או להירשם לפורום כדי לפרסם נושא חדש.' });
      return;
    }
    try {
      const post = createForumPost({
        topicId: String(req.body?.topicId || 'general'),
        title: String(req.body?.title || ''),
        body: String(req.body?.body || ''),
        authorId: user.id,
        authorUsername: user.username,
        authorDisplayName: user.displayName,
        authorSys: user.tenantSys,
        source: 'web',
      });
      res.json({ ok: true, post, message: 'הנושא פורסם בהצלחה בפורום!' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'פרסום הנושא נכשל.' });
    }
  });

  app.post('/api/hub/forum/posts/:postId/reply', (req, res) => {
    const user = extractForumUser(req);
    if (!user) {
      res.status(401).json({ error: 'יש להתחבר לפורום כדי להגיב.' });
      return;
    }
    try {
      const post = replyForumPost({
        postId: req.params.postId,
        body: String(req.body?.body || ''),
        authorId: user.id,
        authorUsername: user.username,
        authorDisplayName: user.displayName,
        source: 'web',
      });
      res.json({ ok: true, post, message: 'התגובה נוספה בהצלחה!' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'הוספת התגובה נכשלה.' });
    }
  });

  app.post('/api/hub/forum/posts/:postId/rate', (req, res) => {
    const user = extractForumUser(req);
    if (!user) {
      res.status(401).json({ error: 'יש להתחבר לפורום כדי לדרג.' });
      return;
    }
    try {
      const post = rateForumPost({
        postId: req.params.postId,
        raterKey: user.id,
        stars: typeof req.body?.stars === 'number' ? req.body.stars : undefined,
        toggleUpvote: Boolean(req.body?.toggleUpvote),
      });
      res.json({ ok: true, post });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'הדירוג נכשל.' });
    }
  });

  // --- F. SUPER-ADMIN ONLY ROUTES (Hidden Management Console) ---
  app.post('/api/super-admin/support-messages', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    res.json({ ok: true, messages: listAllSupportMessagesForAdmin() });
  });

  app.post('/api/super-admin/support-messages/reply', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    try {
      const updated = replyToSupportMessage(
        String(req.body?.messageId || ''),
        String(req.body?.replyText || '')
      );
      res.json({
        ok: true,
        item: updated,
        messages: listAllSupportMessagesForAdmin(),
        message: 'התשובה נשמרה והועברה אוטומטית למשתמש באתר ובשלוחה הטלפונית.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'שמירת התשובה נכשלה.' });
    }
  });

  app.post('/api/super-admin/company-cs-config', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    if (req.body?.config && typeof req.body.config === 'object') {
      const saved = saveCompanyCsConfig(req.body.config);
      res.json({
        ok: true,
        companyCsConfig: saved,
        message: 'הגדרות צ׳אט שירות הלקוחות הגלובלי עודכנו לכל המערכות!',
      });
      return;
    }
    res.json({ ok: true, companyCsConfig: getCompanyCsConfig() });
  });

  app.post('/api/super-admin/company-cs/scan-capabilities', async (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    try {
      const current = getCompanyCsConfig();
      const apiKey = deps.getActiveGeminiKey?.() || process.env.GEMINI_API_KEY;
      const scanned = await scanSystemCapabilitiesForCsDraft(apiKey, current);
      res.json({
        ok: true,
        draft: {
          ...current,
          ...scanned,
        },
        message:
          'נסרקו כלל הפונקציות במערכת והוטענו כטקסט חופשי לעריכה! אפשר לשנות, למחוק שורות או להוסיף מידע ולשמור.',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'סריקת הפונקציות במערכת נכשלה.',
      });
    }
  });

  app.post('/api/super-admin/phone-forum-config', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    if (req.body?.config && typeof req.body.config === 'object') {
      const saved = savePhoneForumConfig(req.body.config);
      res.json({
        ok: true,
        phoneForumConfig: saved,
        message: 'הגדרות הפורום והשלוחה הטלפונית עודכנו בהצלחה!',
      });
      return;
    }
    res.json({ ok: true, phoneForumConfig: getPhoneForumConfig() });
  });

  app.post('/api/super-admin/forum-posts', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    res.json({
      ok: true,
      posts: listForumPosts({ includeUnapproved: true }),
      phoneForumConfig: getPhoneForumConfig(),
    });
  });

  app.post('/api/super-admin/forum-posts/moderate', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    try {
      const result = moderateForumPost({
        postId: String(req.body?.postId || ''),
        action: req.body?.action,
      });
      res.json({
        ...result,
        posts: listForumPosts({ includeUnapproved: true }),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'פעולת הניהול נכשלה.' });
    }
  });

  app.post('/api/super-admin/marketplace/overview', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    res.json({
      ok: true,
      listings: listMarketplaceListings(),
      purchases: getCreditPurchasesForTenant(),
    });
  });

  app.post('/api/super-admin/marketplace/resolve', (req, res) => {
    if (!deps.verifySuperAdminAuth(req)) {
      res.status(403).json({ error: 'גישה נדחתה.' });
      return;
    }
    try {
      const action = req.body?.action === 'cancel' ? 'cancel' : 'release';
      const item =
        action === 'cancel'
          ? cancelMarketplaceListing({
              listingId: String(req.body?.listingId || ''),
              isSuperAdmin: true,
            })
          : confirmMarketplaceRelease({
              listingId: String(req.body?.listingId || ''),
              isSuperAdmin: true,
            });
      res.json({
        ok: true,
        item,
        listings: listMarketplaceListings(),
        message: action === 'cancel' ? 'העסקה בוטלה והנאמנות הוחזרה למוכר.' : 'הקרדיטים שוחררו לקונה.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'פעולת הבוררות נכשלה.' });
    }
  });
}
