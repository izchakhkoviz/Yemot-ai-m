import fs from 'fs';
import path from 'path';

export interface UnifiedSystemCredits {
  chatRequests: number;
  forumRequests: number;
  ttsSttRequests: number;
  voiceoverRequests?: number;
  customerServiceRequests?: number;
  estimatedTokens: number;
  // Hidden actual provider cost fields (NEVER expose to regular tenants)
  estimatedCostIls: number;
  actualCreditsUsed?: number;
  actualCostIls?: number;
  // User-facing retail ("קרדיטים שלי" = 2x actual)
  retailCreditsUsed?: number;
  retailCostIls?: number;
  retailCreditsBalance?: number;
  retailCreditsPurchased?: number;
  retailCreditsSold?: number;
  retailCreditsBoughtP2P?: number;
  retailCreditsInEscrow?: number;
  creditsExempt?: boolean;
  creditAllowanceIls?: number;
  byProvider?: Record<
    string,
    {
      requests: number;
      tokens: number;
      actualCredits: number;
      actualCostIls: number;
      retailCredits: number;
    }
  >;
  byKeyId?: Record<
    string,
    {
      keyLabel: string;
      provider: string;
      requests: number;
      tokens: number;
      actualCredits: number;
      actualCostIls: number;
      retailCredits: number;
    }
  >;
  lastActivityAt?: string;
}

export interface ApiKeyCreditPool {
  keyId: string;
  keyLabel: string;
  provider: string;
  loadedCredits: number;
  actualSpentCredits: number;
  actualSpentIls: number;
  retailBilledCredits: number;
  retailBilledIls: number;
  requests: number;
  tokens: number;
  lastUsedAt?: string;
}

export interface PlatformUsageStat {
  provider: string;
  requests: number;
  tokens: number;
  actualCredits: number;
  actualCostIls: number;
  retailCredits: number;
  retailCostIls: number;
  lastUsedAt?: string;
}

export interface UnifiedCreditsLedger {
  totalRequests: number;
  chatAiRequests: number;
  forumFilterRequests: number;
  ttsSttRequests: number;
  voiceoverRequests?: number;
  customerServiceRequests: number;
  estimatedTokens: number;
  estimatedCostIls: number;
  actualCreditsTotal: number;
  actualCostIlsTotal: number;
  retailCreditsTotal: number;
  retailRevenueIlsTotal: number;
  retailMarkupMultiplier: number;
  userCustomBalanceIls: number;
  hasUserSetBalance: boolean;
  defaultPerSystemAllowanceIls: number;
  lastUpdated: string;
  perSystem: Record<string, UnifiedSystemCredits>;
  keyPools: Record<string, ApiKeyCreditPool>;
  byPlatform: Record<string, PlatformUsageStat>;
}

export interface SanitizedTenantCreditsSnapshot {
  totalRequests: number;
  chatAiRequests: number;
  forumFilterRequests: number;
  ttsSttRequests: number;
  voiceoverRequests?: number;
  customerServiceRequests: number;
  retailCreditsBalance: number;
  retailCreditsInEscrow: number;
  retailCreditsPurchased: number;
  retailCreditsUsed: number;
  retailCreditsSold: number;
  retailCreditsBoughtP2P: number;
  creditsExempt?: boolean;
  hasActiveAiKey?: boolean;
  lastUpdated: string;
  systemStats: {
    chatRequests: number;
    forumRequests: number;
    ttsSttRequests: number;
    voiceoverRequests?: number;
    customerServiceRequests: number;
    totalRequests: number;
    retailCreditsUsed: number;
    retailCreditsBalance: number;
    retailCreditsInEscrow: number;
    lastActivityAt?: string;
  };
}

export interface ForumSummarySnapshot {
  sys: string;
  isAuthorized: boolean;
  isTrial: boolean;
  trialClaimed: boolean;
  creditsExempt?: boolean;
  validity: string;
  daysRemaining: number;
  extensions: {
    rec?: string;
    adm?: string;
    tgtOk?: string;
    tgtPend?: string;
    arcOk?: string;
    arcNo?: string;
    sysMsg?: number;
  };
  rulesCount: number;
  rejectedCount: number;
  voices?: {
    menu?: { mode?: string; gv?: string; ev?: string };
    msg?: { mode?: string; gv?: string; ev?: string };
    rsn?: { mode?: string; gv?: string; ev?: string };
    allowedEngineMode?: string;
  };
  allowedVoiceProviders: string[];
  hasSystemAiKey: boolean;
  source?: string;
}

export interface TrackUsageMeta {
  provider?: string;
  keyId?: string;
  keyLabel?: string;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const UNIFIED_CREDITS_FILE = path.join(DATA_DIR, 'unified_credits.json');

// 1 actual credit = 0.01 ILS wholesale cost; Retail ("קרדיטים שלי") = 2x actual
export const ACTUAL_CREDIT_ILS = 0.01;
export const RETAIL_MARKUP_MULTIPLIER = 2;

const PROVIDER_ILS_PER_MILLION_TOKENS: Record<string, number> = {
  elevenlabs: 1.45,
  openai_realtime: 1.55,
  google_cloud_tts: 0.55,
  azure_speech: 0.45,
  gemini_live: 0.35,
  cohere_free: 0.25,
  mistral_free: 0.22,
  openrouter_free: 0.2,
  huggingface_free: 0.2,
  groq_free: 0.18,
  built_in: 0.27,
};

const CATEGORY_MIN_ACTUAL_CREDITS: Record<
  'chat' | 'forum' | 'tts_stt' | 'customer_service' | 'voiceover',
  number
> = {
  chat: 0.75, // => 1.5 retail credits per AI voice turn
  forum: 0.5, // => 1.0 retail credit per forum filter evaluation
  tts_stt: 0.25, // => 0.5 retail credit per TTS/STT synthesis
  customer_service: 0.6, // => 1.2 retail credits per CS chat turn
  voiceover: 1.0, // => 2.0 retail credits per AI studio voiceover production
};

const DEFAULT_STARTER_RETAIL_CREDITS = 25;

let ledger: UnifiedCreditsLedger = {
  totalRequests: 0,
  chatAiRequests: 0,
  forumFilterRequests: 0,
  ttsSttRequests: 0,
  voiceoverRequests: 0,
  customerServiceRequests: 0,
  estimatedTokens: 0,
  estimatedCostIls: 0,
  actualCreditsTotal: 0,
  actualCostIlsTotal: 0,
  retailCreditsTotal: 0,
  retailRevenueIlsTotal: 0,
  retailMarkupMultiplier: RETAIL_MARKUP_MULTIPLIER,
  userCustomBalanceIls: 0,
  hasUserSetBalance: false,
  defaultPerSystemAllowanceIls: 25,
  lastUpdated: new Date().toISOString(),
  perSystem: {},
  keyPools: {},
  byPlatform: {},
};

let ledgerLoaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function round4(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(4));
}

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function ensureSystemRecord(cleanSys: string): UnifiedSystemCredits {
  const existing = ledger.perSystem[cleanSys];
  if (existing) {
    if (typeof existing.retailCreditsBalance !== 'number') {
      existing.retailCreditsBalance = DEFAULT_STARTER_RETAIL_CREDITS;
    }
    if (typeof existing.retailCreditsPurchased !== 'number') {
      existing.retailCreditsPurchased = 0;
    }
    if (typeof existing.retailCreditsUsed !== 'number') {
      existing.retailCreditsUsed = round2((existing.actualCreditsUsed || 0) * RETAIL_MARKUP_MULTIPLIER);
    }
    if (typeof existing.retailCreditsSold !== 'number') existing.retailCreditsSold = 0;
    if (typeof existing.retailCreditsBoughtP2P !== 'number') existing.retailCreditsBoughtP2P = 0;
    if (typeof existing.retailCreditsInEscrow !== 'number') existing.retailCreditsInEscrow = 0;
    if (!existing.byProvider) existing.byProvider = {};
    if (!existing.byKeyId) existing.byKeyId = {};
    return existing;
  }
  const created: UnifiedSystemCredits = {
    chatRequests: 0,
    forumRequests: 0,
    ttsSttRequests: 0,
    customerServiceRequests: 0,
    estimatedTokens: 0,
    estimatedCostIls: 0,
    actualCreditsUsed: 0,
    actualCostIls: 0,
    retailCreditsUsed: 0,
    retailCostIls: 0,
    retailCreditsBalance: DEFAULT_STARTER_RETAIL_CREDITS,
    retailCreditsPurchased: 0,
    retailCreditsSold: 0,
    retailCreditsBoughtP2P: 0,
    retailCreditsInEscrow: 0,
    byProvider: {},
    byKeyId: {},
  };
  ledger.perSystem[cleanSys] = created;
  return created;
}

function ensureLoaded(): UnifiedCreditsLedger {
  if (ledgerLoaded) return ledger;
  ledgerLoaded = true;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(UNIFIED_CREDITS_FILE)) {
      const raw = fs.readFileSync(UNIFIED_CREDITS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const prevActualIls = Number(parsed.actualCostIlsTotal ?? parsed.estimatedCostIls) || 0;
        const prevActualCredits =
          Number(parsed.actualCreditsTotal) || round2(prevActualIls / ACTUAL_CREDIT_ILS);
        const prevRetailCredits =
          Number(parsed.retailCreditsTotal) || round2(prevActualCredits * RETAIL_MARKUP_MULTIPLIER);
        ledger = {
          totalRequests: Number(parsed.totalRequests) || 0,
          chatAiRequests: Number(parsed.chatAiRequests) || 0,
          forumFilterRequests: Number(parsed.forumFilterRequests) || 0,
          ttsSttRequests: Number(parsed.ttsSttRequests) || 0,
          voiceoverRequests: Number(parsed.voiceoverRequests) || 0,
          customerServiceRequests: Number(parsed.customerServiceRequests) || 0,
          estimatedTokens: Number(parsed.estimatedTokens) || 0,
          estimatedCostIls: Number(parsed.estimatedCostIls) || 0,
          actualCreditsTotal: prevActualCredits,
          actualCostIlsTotal: prevActualIls,
          retailCreditsTotal: prevRetailCredits,
          retailRevenueIlsTotal: Number(parsed.retailRevenueIlsTotal) || 0,
          retailMarkupMultiplier: RETAIL_MARKUP_MULTIPLIER,
          userCustomBalanceIls: Number(parsed.userCustomBalanceIls) || 0,
          hasUserSetBalance: Boolean(parsed.hasUserSetBalance),
          defaultPerSystemAllowanceIls:
            Number(parsed.defaultPerSystemAllowanceIls) || 25,
          lastUpdated: String(parsed.lastUpdated || new Date().toISOString()),
          perSystem:
            parsed.perSystem && typeof parsed.perSystem === 'object'
              ? parsed.perSystem
              : {},
          keyPools:
            parsed.keyPools && typeof parsed.keyPools === 'object'
              ? parsed.keyPools
              : {},
          byPlatform:
            parsed.byPlatform && typeof parsed.byPlatform === 'object'
              ? parsed.byPlatform
              : {},
        };
      }
    }
  } catch (err) {
    console.warn('Could not load unified_credits.json:', err);
  }
  return ledger;
}

function flushLedgerSync(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      UNIFIED_CREDITS_FILE,
      JSON.stringify(ledger, null, 2),
      'utf-8'
    );
  } catch (err) {
    console.warn('Could not persist unified_credits.json:', err);
  }
}

function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushLedgerSync();
  }, 400);
}

export function trackUnifiedAiUsage(
  category: 'chat' | 'forum' | 'tts_stt' | 'customer_service' | 'voiceover',
  tokens = 800,
  sys?: string,
  meta?: TrackUsageMeta
): void {
  ensureLoaded();
  const safeTokens = Math.max(10, Math.round(Number(tokens) || 800));
  const provider = String(meta?.provider || 'built_in').trim() || 'built_in';
  const ratePerMillion =
    PROVIDER_ILS_PER_MILLION_TOKENS[provider] ?? PROVIDER_ILS_PER_MILLION_TOKENS.built_in;

  const tokenBasedIls = (safeTokens / 1_000_000) * ratePerMillion;
  const minActualCredits = CATEGORY_MIN_ACTUAL_CREDITS[category] ?? 0.5;
  const minActualIls = minActualCredits * ACTUAL_CREDIT_ILS;

  const deltaActualIls = round4(Math.max(minActualIls, tokenBasedIls));
  const deltaActualCredits = round4(deltaActualIls / ACTUAL_CREDIT_ILS);
  const deltaRetailCredits = round4(deltaActualCredits * RETAIL_MARKUP_MULTIPLIER);
  const deltaRetailIls = round4(deltaActualIls * RETAIL_MARKUP_MULTIPLIER);

  const cleanSys = String(sys || '').replace(/\D/g, '');
  const prev = cleanSys ? ensureSystemRecord(cleanSys) : null;
  const isExempt = Boolean(prev?.creditsExempt);
  const effectiveRetailCredits = isExempt ? 0 : deltaRetailCredits;
  const effectiveRetailIls = isExempt ? 0 : deltaRetailIls;

  const nowIso = new Date().toISOString();

  ledger.totalRequests += 1;
  if (category === 'chat') ledger.chatAiRequests += 1;
  else if (category === 'forum') ledger.forumFilterRequests += 1;
  else if (category === 'customer_service') ledger.customerServiceRequests += 1;
  else if (category === 'voiceover') {
    ledger.voiceoverRequests = (ledger.voiceoverRequests || 0) + 1;
    ledger.ttsSttRequests += 1;
  } else ledger.ttsSttRequests += 1;

  ledger.estimatedTokens += safeTokens;
  ledger.actualCostIlsTotal = round4((ledger.actualCostIlsTotal || 0) + deltaActualIls);
  ledger.estimatedCostIls = ledger.actualCostIlsTotal;
  ledger.actualCreditsTotal = round2((ledger.actualCreditsTotal || 0) + deltaActualCredits);
  ledger.retailCreditsTotal = round2((ledger.retailCreditsTotal || 0) + effectiveRetailCredits);

  if (ledger.hasUserSetBalance && ledger.userCustomBalanceIls > 0) {
    ledger.userCustomBalanceIls = Math.max(
      0,
      round4(ledger.userCustomBalanceIls - deltaActualIls)
    );
  }
  ledger.lastUpdated = nowIso;

  // Platform global tracking (Super-Admin only)
  const plat = ledger.byPlatform[provider] || {
    provider,
    requests: 0,
    tokens: 0,
    actualCredits: 0,
    actualCostIls: 0,
    retailCredits: 0,
    retailCostIls: 0,
  };
  plat.requests += 1;
  plat.tokens += safeTokens;
  plat.actualCredits = round2(plat.actualCredits + deltaActualCredits);
  plat.actualCostIls = round4(plat.actualCostIls + deltaActualIls);
  plat.retailCredits = round2(plat.retailCredits + effectiveRetailCredits);
  plat.retailCostIls = round4(plat.retailCostIls + effectiveRetailIls);
  plat.lastUsedAt = nowIso;
  ledger.byPlatform[provider] = plat;

  // Per API key pool tracking (Super-Admin only)
  const keyId = String(meta?.keyId || `${provider}_pool`).trim();
  const keyLabel = String(meta?.keyLabel || provider).trim();
  const pool = ledger.keyPools[keyId] || {
    keyId,
    keyLabel,
    provider,
    loadedCredits: 0,
    actualSpentCredits: 0,
    actualSpentIls: 0,
    retailBilledCredits: 0,
    retailBilledIls: 0,
    requests: 0,
    tokens: 0,
  };
  if (keyLabel) pool.keyLabel = keyLabel;
  pool.requests += 1;
  pool.tokens += safeTokens;
  pool.actualSpentCredits = round2(pool.actualSpentCredits + deltaActualCredits);
  pool.actualSpentIls = round4(pool.actualSpentIls + deltaActualIls);
  pool.retailBilledCredits = round2(pool.retailBilledCredits + effectiveRetailCredits);
  pool.retailBilledIls = round4(pool.retailBilledIls + effectiveRetailIls);
  pool.lastUsedAt = nowIso;
  ledger.keyPools[keyId] = pool;

  if (cleanSys && prev) {
    if (category === 'chat') prev.chatRequests += 1;
    else if (category === 'forum') prev.forumRequests += 1;
    else if (category === 'customer_service') {
      prev.customerServiceRequests = (prev.customerServiceRequests || 0) + 1;
    } else if (category === 'voiceover') {
      prev.voiceoverRequests = (prev.voiceoverRequests || 0) + 1;
      prev.ttsSttRequests += 1;
    } else prev.ttsSttRequests += 1;

    prev.estimatedTokens += safeTokens;
    prev.actualCreditsUsed = round2((prev.actualCreditsUsed || 0) + deltaActualCredits);
    prev.actualCostIls = round4((prev.actualCostIls || 0) + deltaActualIls);
    prev.estimatedCostIls = prev.actualCostIls;
    if (!isExempt) {
      prev.retailCreditsUsed = round2((prev.retailCreditsUsed || 0) + effectiveRetailCredits);
      prev.retailCostIls = round4((prev.retailCostIls || 0) + effectiveRetailIls);
      prev.retailCreditsBalance = Math.max(
        0,
        round2((prev.retailCreditsBalance ?? DEFAULT_STARTER_RETAIL_CREDITS) - effectiveRetailCredits)
      );
    }
    prev.lastActivityAt = nowIso;

    const pStat = prev.byProvider![provider] || {
      requests: 0,
      tokens: 0,
      actualCredits: 0,
      actualCostIls: 0,
      retailCredits: 0,
    };
    pStat.requests += 1;
    pStat.tokens += safeTokens;
    pStat.actualCredits = round2(pStat.actualCredits + deltaActualCredits);
    pStat.actualCostIls = round4(pStat.actualCostIls + deltaActualIls);
    pStat.retailCredits = round2(pStat.retailCredits + effectiveRetailCredits);
    prev.byProvider![provider] = pStat;

    const kStat = prev.byKeyId![keyId] || {
      keyLabel,
      provider,
      requests: 0,
      tokens: 0,
      actualCredits: 0,
      actualCostIls: 0,
      retailCredits: 0,
    };
    kStat.keyLabel = keyLabel;
    kStat.requests += 1;
    kStat.tokens += safeTokens;
    kStat.actualCredits = round2(kStat.actualCredits + deltaActualCredits);
    kStat.actualCostIls = round4(kStat.actualCostIls + deltaActualIls);
    kStat.retailCredits = round2(kStat.retailCredits + effectiveRetailCredits);
    prev.byKeyId![keyId] = kStat;

    ledger.perSystem[cleanSys] = prev;
  }

  scheduleSave();
}

export function setApiKeyPoolLoadedCredits(
  keyId: string,
  loadedCredits: number,
  provider = 'gemini_live',
  keyLabel = ''
): ApiKeyCreditPool {
  ensureLoaded();
  const cleanId = String(keyId || '').trim();
  if (!cleanId) {
    throw new Error('נדרש מזהה מפתח תקין');
  }
  const existing = ledger.keyPools[cleanId] || {
    keyId: cleanId,
    keyLabel: keyLabel || cleanId,
    provider,
    loadedCredits: 0,
    actualSpentCredits: 0,
    actualSpentIls: 0,
    retailBilledCredits: 0,
    retailBilledIls: 0,
    requests: 0,
    tokens: 0,
  };
  if (keyLabel) existing.keyLabel = keyLabel;
  if (provider) existing.provider = provider;
  existing.loadedCredits = Math.max(0, round2(Number(loadedCredits) || 0));
  ledger.keyPools[cleanId] = existing;
  ledger.lastUpdated = new Date().toISOString();
  flushLedgerSync();
  return existing;
}

export function grantTenantRetailCredits(
  sys: string,
  creditsDelta: number,
  options?: {
    source?: 'purchase' | 'admin_grant' | 'p2p_buy';
    revenueIls?: number;
  }
): UnifiedSystemCredits {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) throw new Error('מספר מערכת לא תקין');
  const rec = ensureSystemRecord(cleanSys);
  const safeCredits = round2(Math.max(0, Number(creditsDelta) || 0));
  rec.retailCreditsBalance = round2((rec.retailCreditsBalance ?? 0) + safeCredits);
  if (options?.source === 'purchase') {
    rec.retailCreditsPurchased = round2((rec.retailCreditsPurchased || 0) + safeCredits);
    ledger.retailRevenueIlsTotal = round2(
      (ledger.retailRevenueIlsTotal || 0) + Math.max(0, Number(options.revenueIls) || 0)
    );
  } else if (options?.source === 'p2p_buy') {
    rec.retailCreditsBoughtP2P = round2((rec.retailCreditsBoughtP2P || 0) + safeCredits);
  }
  ledger.perSystem[cleanSys] = rec;
  ledger.lastUpdated = new Date().toISOString();
  flushLedgerSync();
  return rec;
}

export function lockTenantCreditsToEscrow(sys: string, amountCredits: number): UnifiedSystemCredits {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) throw new Error('מספר מערכת לא תקין');
  const rec = ensureSystemRecord(cleanSys);
  const safeAmt = round2(Number(amountCredits) || 0);
  if (safeAmt <= 0) throw new Error('יש לציין כמות קרדיטים חיובית למכירה.');
  const available = rec.retailCreditsBalance ?? 0;
  if (available < safeAmt) {
    throw new Error(`אין מספיק קרדיטים זמינים במערכת (זמין כעת: ${available}).`);
  }
  rec.retailCreditsBalance = round2(available - safeAmt);
  rec.retailCreditsInEscrow = round2((rec.retailCreditsInEscrow || 0) + safeAmt);
  ledger.perSystem[cleanSys] = rec;
  ledger.lastUpdated = new Date().toISOString();
  flushLedgerSync();
  return rec;
}

export function releaseEscrowCredits(
  sellerSys: string,
  buyerSys: string | null,
  amountCredits: number
): void {
  ensureLoaded();
  const cleanSeller = String(sellerSys || '').replace(/\D/g, '');
  const safeAmt = round2(Math.max(0, Number(amountCredits) || 0));
  if (cleanSeller && ledger.perSystem[cleanSeller]) {
    const sRec = ensureSystemRecord(cleanSeller);
    sRec.retailCreditsInEscrow = Math.max(0, round2((sRec.retailCreditsInEscrow || 0) - safeAmt));
    if (buyerSys) {
      sRec.retailCreditsSold = round2((sRec.retailCreditsSold || 0) + safeAmt);
    } else {
      // Cancelled -> refund to seller
      sRec.retailCreditsBalance = round2((sRec.retailCreditsBalance || 0) + safeAmt);
    }
    ledger.perSystem[cleanSeller] = sRec;
  }
  if (buyerSys) {
    grantTenantRetailCredits(buyerSys, safeAmt, { source: 'p2p_buy' });
  } else {
    ledger.lastUpdated = new Date().toISOString();
    flushLedgerSync();
  }
}

export function setUnifiedBalanceIls(
  balanceIls: number,
  options?: {
    sys?: string;
    perSystemAllowanceIls?: number;
    defaultPerSystemAllowanceIls?: number;
    retailCreditsBalance?: number;
  }
): UnifiedCreditsLedger {
  ensureLoaded();
  if (typeof balanceIls === 'number' && !Number.isNaN(balanceIls) && balanceIls >= 0) {
    ledger.userCustomBalanceIls = round2(balanceIls);
    ledger.hasUserSetBalance = true;
  }
  if (
    typeof options?.defaultPerSystemAllowanceIls === 'number' &&
    options.defaultPerSystemAllowanceIls >= 0
  ) {
    ledger.defaultPerSystemAllowanceIls = round2(options.defaultPerSystemAllowanceIls);
  }
  const cleanSys = String(options?.sys || '').replace(/\D/g, '');
  if (cleanSys) {
    const prev = ensureSystemRecord(cleanSys);
    if (typeof options?.perSystemAllowanceIls === 'number') {
      prev.creditAllowanceIls = Math.max(0, round2(options.perSystemAllowanceIls));
    }
    if (typeof options?.retailCreditsBalance === 'number' && !Number.isNaN(options.retailCreditsBalance)) {
      prev.retailCreditsBalance = Math.max(0, round2(options.retailCreditsBalance));
    }
    ledger.perSystem[cleanSys] = prev;
  }
  ledger.lastUpdated = new Date().toISOString();
  flushLedgerSync();
  return getUnifiedCreditsSnapshot(cleanSys || undefined);
}

export function isSystemCreditsExempt(sys?: string): boolean {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) return false;
  return Boolean(ledger.perSystem[cleanSys]?.creditsExempt);
}

export function setSystemCreditsExempt(sys: string, exempt: boolean): UnifiedSystemCredits {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) throw new Error('מספר מערכת לא תקין');
  const rec = ensureSystemRecord(cleanSys);
  rec.creditsExempt = Boolean(exempt);
  ledger.perSystem[cleanSys] = rec;
  ledger.lastUpdated = new Date().toISOString();
  flushLedgerSync();
  return rec;
}

export function getRetailCreditsBalance(sys?: string): number {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) return 0;
  const s = ensureSystemRecord(cleanSys);
  return round2(s.retailCreditsBalance ?? DEFAULT_STARTER_RETAIL_CREDITS);
}

export function hasSufficientRetailCredits(sys?: string, minCredits = 1): boolean {
  const cleanSys = String(sys || '').replace(/\D/g, '');
  if (!cleanSys) return false;
  if (isSystemCreditsExempt(cleanSys)) return true;
  return getRetailCreditsBalance(cleanSys) >= Math.max(0.5, Number(minCredits) || 1);
}

export function getUnifiedCreditsSnapshot(sys?: string): UnifiedCreditsLedger & {
  systemStats?: UnifiedSystemCredits & {
    totalRequests: number;
    allowanceIls: number;
    remainingAllowanceIls: number;
  };
} {
  ensureLoaded();
  const cleanSys = String(sys || '').replace(/\D/g, '');
  const copy: UnifiedCreditsLedger & {
    systemStats?: UnifiedSystemCredits & {
      totalRequests: number;
      allowanceIls: number;
      remainingAllowanceIls: number;
    };
  } = {
    ...ledger,
    perSystem: { ...ledger.perSystem },
    keyPools: { ...ledger.keyPools },
    byPlatform: { ...ledger.byPlatform },
  };
  if (cleanSys) {
    const s = ensureSystemRecord(cleanSys);
    const allowanceIls =
      typeof s.creditAllowanceIls === 'number'
        ? s.creditAllowanceIls
        : ledger.defaultPerSystemAllowanceIls;
    copy.systemStats = {
      ...s,
      totalRequests:
        s.chatRequests +
        s.forumRequests +
        s.ttsSttRequests +
        (s.customerServiceRequests || 0),
      allowanceIls,
      remainingAllowanceIls: Math.max(
        0,
        Number((allowanceIls - (s.actualCostIls ?? s.estimatedCostIls ?? 0)).toFixed(3))
      ),
    };
  }
  return copy;
}

/**
 * STRICT PRIVACY FILTER: Never returns actual costs, wholesale credit counts,
 * markup multipliers, profit margins, key pools, or underlying platform IDs to regular users.
 */
export function sanitizeCreditsForTenant(
  sys?: string,
  hasActiveAiKey = false
): SanitizedTenantCreditsSnapshot {
  const full = getUnifiedCreditsSnapshot(sys);
  const st = full.systemStats || {
    chatRequests: 0,
    forumRequests: 0,
    ttsSttRequests: 0,
    customerServiceRequests: 0,
    totalRequests: 0,
    retailCreditsUsed: 0,
    retailCreditsBalance: DEFAULT_STARTER_RETAIL_CREDITS,
    retailCreditsInEscrow: 0,
    retailCreditsPurchased: 0,
    retailCreditsSold: 0,
    retailCreditsBoughtP2P: 0,
    lastActivityAt: undefined as string | undefined,
  };
  return {
    totalRequests: st.totalRequests,
    chatAiRequests: st.chatRequests,
    forumFilterRequests: st.forumRequests,
    ttsSttRequests: st.ttsSttRequests,
    voiceoverRequests: (st as UnifiedSystemCredits).voiceoverRequests || 0,
    customerServiceRequests: st.customerServiceRequests || 0,
    retailCreditsBalance: round2(st.retailCreditsBalance ?? DEFAULT_STARTER_RETAIL_CREDITS),
    retailCreditsInEscrow: round2(st.retailCreditsInEscrow ?? 0),
    retailCreditsPurchased: round2(st.retailCreditsPurchased ?? 0),
    retailCreditsUsed: round2(st.retailCreditsUsed ?? 0),
    retailCreditsSold: round2(st.retailCreditsSold ?? 0),
    retailCreditsBoughtP2P: round2(st.retailCreditsBoughtP2P ?? 0),
    creditsExempt: Boolean(
      (st as UnifiedSystemCredits).creditsExempt ||
        (sys ? isSystemCreditsExempt(sys) : false)
    ),
    hasActiveAiKey,
    lastUpdated: full.lastUpdated,
    systemStats: {
      chatRequests: st.chatRequests,
      forumRequests: st.forumRequests,
      ttsSttRequests: st.ttsSttRequests,
      voiceoverRequests: (st as UnifiedSystemCredits).voiceoverRequests || 0,
      customerServiceRequests: st.customerServiceRequests || 0,
      totalRequests: st.totalRequests,
      retailCreditsUsed: round2(st.retailCreditsUsed ?? 0),
      retailCreditsBalance: round2(st.retailCreditsBalance ?? DEFAULT_STARTER_RETAIL_CREDITS),
      retailCreditsInEscrow: round2(st.retailCreditsInEscrow ?? 0),
      lastActivityAt: st.lastActivityAt,
    },
  };
}

// =============================================================================
// Cross-Model API Key & Summary Synchronization Bridge
// =============================================================================

type VaultLookupFn = (provider: string, sys?: string) => string[];
type VaultUpsertFn = (apiKey: string, label?: string, sys?: string) => void;
type MasterLookupFn = (sys?: string) => string[];
type MasterSetterFn = (apiKey: string, sys?: string) => void;
type ForumSummaryReaderFn = (
  sys: string
) => Promise<ForumSummarySnapshot | null> | ForumSummarySnapshot | null;

let vaultLookupFn: VaultLookupFn | null = null;
let vaultUpsertFn: VaultUpsertFn | null = null;
let masterLookupFn: MasterLookupFn | null = null;
let masterSetterFn: MasterSetterFn | null = null;
let forumSummaryReaderFn: ForumSummaryReaderFn | null = null;

export function registerVaultKeyCallbacks(
  lookup: VaultLookupFn,
  upsert: VaultUpsertFn
): void {
  vaultLookupFn = lookup;
  vaultUpsertFn = upsert;
}

export function registerMasterKeyCallbacks(
  lookup: MasterLookupFn,
  setter: MasterSetterFn
): void {
  masterLookupFn = lookup;
  masterSetterFn = setter;
}

export function registerForumSummaryReader(reader: ForumSummaryReaderFn): void {
  forumSummaryReaderFn = reader;
}

export function getVaultScopedKeys(provider: string, sys?: string): string[] {
  if (!vaultLookupFn) return [];
  try {
    return vaultLookupFn(provider, sys).filter(Boolean);
  } catch {
    return [];
  }
}

export function upsertVaultGeminiKeyFromMaster(
  apiKey: string,
  label = 'מפתח מאוחד מסונכרן (כל המודלים)',
  sys?: string
): void {
  if (!vaultUpsertFn || !apiKey?.trim()) return;
  try {
    vaultUpsertFn(apiKey.trim(), label, sys);
  } catch {}
}

export function getMasterGeminiKeys(sys?: string): string[] {
  if (!masterLookupFn) return [];
  try {
    return masterLookupFn(sys).filter(Boolean);
  } catch {
    return [];
  }
}

export function syncMasterKeyFromVault(apiKey: string, sys?: string): void {
  if (!masterSetterFn || !apiKey?.trim()) return;
  try {
    masterSetterFn(apiKey.trim(), sys);
  } catch {}
}

export async function getForumSummaryForSystem(
  sys: string
): Promise<ForumSummarySnapshot | null> {
  if (!forumSummaryReaderFn || !sys) return null;
  try {
    return await forumSummaryReaderFn(sys);
  } catch {
    return null;
  }
}
