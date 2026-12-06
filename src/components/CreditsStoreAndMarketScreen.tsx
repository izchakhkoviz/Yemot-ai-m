import React, { useState, useEffect, useCallback } from 'react';
import {
  Coins,
  Calculator,
  ShoppingBag,
  ArrowLeftRight,
  CreditCard,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Receipt,
  Plus,
  RefreshCw,
  Building2,
  X,
  AlertCircle,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  CreditEstimateResult,
  CreditMarketplaceListing,
  CreditPackage,
  CreditPurchaseRecord,
  TenantStatus,
  UnifiedCreditsSummary,
} from '../types';
import {
  buyMarketplaceOffer,
  cancelMarketplaceOffer,
  confirmMarketplaceOfferRelease,
  createMarketplaceOffer,
  estimateCreditUsage,
  fetchCreditPackages,
  fetchCreditWallet,
  fetchMarketplaceListings,
  markMarketplaceOfferPaid,
  purchaseCreditPackageApi,
} from '../api';

interface CreditsStoreAndMarketScreenProps {
  tenantId: string;
  token: string;
  status: TenantStatus;
  onStatusRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type SubView = 'store' | 'marketplace';

const PAYMENT_METHOD_LABELS: Record<CreditMarketplaceListing['paymentMethod'], string> = {
  bank_transfer: 'העברה בנקאית',
  bit: 'ביט (Bit)',
  paybox: 'פייבוקס (PayBox)',
  bank_and_bit: 'העברה בנקאית או ביט',
};

const LISTING_STATUS_META: Record<
  CreditMarketplaceListing['status'],
  { label: string; badgeClass: string }
> = {
  open: {
    label: 'פתוח לרכישה',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
  },
  awaiting_transfer: {
    label: 'שמור לקונה — ממתין להעברה',
    badgeClass: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
  },
  transfer_marked: {
    label: 'התשלום דווח — ממתין לאישור מוכר',
    badgeClass: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
  },
  completed: {
    label: 'הושלם והקרדיטים הועברו',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200',
  },
  cancelled: {
    label: 'בוטל — הוחזר למוכר',
    badgeClass: 'bg-slate-800 border-slate-700 text-slate-400',
  },
};

export const CreditsStoreAndMarketScreen: React.FC<CreditsStoreAndMarketScreenProps> = ({
  tenantId,
  token,
  status,
  onStatusRefresh,
  onNotify,
}) => {
  const [subView, setSubView] = useState<SubView>('store');
  const [loading, setLoading] = useState(true);

  const [wallet, setWallet] = useState<UnifiedCreditsSummary | undefined>(status.unifiedCredits);
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [purchases, setPurchases] = useState<CreditPurchaseRecord[]>([]);
  const [listings, setListings] = useState<CreditMarketplaceListing[]>([]);

  // Estimator state
  const [voiceMinutes, setVoiceMinutes] = useState(120);
  const [forumMessages, setForumMessages] = useState(150);
  const [ttsGenerations, setTtsGenerations] = useState(60);
  const [csTurns, setCsTurns] = useState(40);
  const [estimate, setEstimate] = useState<CreditEstimateResult | null>(null);
  const [estimating, setEstimating] = useState(false);

  // Checkout Modal State
  const [checkoutPkg, setCheckoutPkg] = useState<CreditPackage | null>(null);
  const [payMethod, setPayMethod] = useState<'credit_card' | 'bit' | 'paybox'>('credit_card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolderName, setCardHolderName] = useState('');
  const [purchasing, setPurchasing] = useState(false);

  // P2P Sell Form State
  const [showSellForm, setShowSellForm] = useState(false);
  const [sellCreditsAmount, setSellCreditsAmount] = useState(500);
  const [sellPriceIls, setSellPriceIls] = useState(14);
  const [sellMethod, setSellMethod] =
    useState<CreditMarketplaceListing['paymentMethod']>('bank_and_bit');
  const [sellAccountOwner, setSellAccountOwner] = useState('');
  const [sellBankName, setSellBankName] = useState('');
  const [sellBankBranch, setSellBankBranch] = useState('');
  const [sellBankAccount, setSellBankAccount] = useState('');
  const [sellBitPhone, setSellBitPhone] = useState('');
  const [sellNotes, setSellNotes] = useState('');
  const [creatingOffer, setCreatingOffer] = useState(false);

  // P2P Action State
  const [marketFilter, setMarketFilter] = useState<'all' | 'open' | 'mine'>('all');
  const [buyerPhoneDraft, setBuyerPhoneDraft] = useState('');
  const [transferRefDrafts, setTransferRefDrafts] = useState<Record<string, string>>({});
  const [busyListingId, setBusyListingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pkgRes, walletRes, marketRes] = await Promise.all([
        fetchCreditPackages(),
        fetchCreditWallet(tenantId, token),
        fetchMarketplaceListings(tenantId, token),
      ]);
      setPackages(pkgRes.packages || []);
      setWallet(walletRes.credits);
      setPurchases(walletRes.purchases || []);
      setListings(marketRes.listings || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'טעינת נתוני הקרדיטים נכשלה.');
    } finally {
      setLoading(false);
    }
  }, [tenantId, token, onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    let active = true;
    setEstimating(true);
    const timer = setTimeout(() => {
      estimateCreditUsage({
        voiceMinutes,
        forumMessages,
        ttsGenerations,
        csTurns,
      })
        .then((res) => {
          if (active) setEstimate(res.estimate);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setEstimating(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [voiceMinutes, forumMessages, ttsGenerations, csTurns]);

  const mySys = (status.id || tenantId).replace(/\D/g, '') || status.id || tenantId;
  const availableBalance = Math.max(0, Math.round(wallet?.retailCreditsBalance ?? 0));
  const escrowBalance = Math.max(0, Math.round(wallet?.retailCreditsInEscrow ?? 0));
  const usedBalance = Math.max(0, Math.round(wallet?.retailCreditsUsed ?? 0));
  const purchasedBalance = Math.max(0, Math.round(wallet?.retailCreditsPurchased ?? 0));

  const formatCardNumberInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPkg) return;
    setPurchasing(true);
    try {
      const res = await purchaseCreditPackageApi(tenantId, token, {
        packageId: checkoutPkg.id,
        paymentMethod: payMethod,
        cardNumber: payMethod === 'credit_card' ? cardNumber.replace(/\s+/g, '') : undefined,
        cardExpiry: payMethod === 'credit_card' ? cardExpiry : undefined,
        cardCvv: payMethod === 'credit_card' ? cardCvv : undefined,
        cardHolderName: payMethod === 'credit_card' ? cardHolderName : undefined,
      });
      setWallet(res.credits);
      setPurchases(res.purchases);
      setCheckoutPkg(null);
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setCardHolderName('');
      onNotify('success', res.message);
      onStatusRefresh().catch(() => {});
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'התשלום נכשל.');
    } finally {
      setPurchasing(false);
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingOffer(true);
    try {
      const res = await createMarketplaceOffer(tenantId, token, {
        creditsAmount: Number(sellCreditsAmount),
        askingPriceIls: Number(sellPriceIls),
        paymentMethod: sellMethod,
        accountOwnerName: sellAccountOwner,
        bankName: sellBankName,
        bankBranch: sellBankBranch,
        bankAccount: sellBankAccount,
        bitPhone: sellBitPhone,
        notes: sellNotes,
      });
      setListings(res.listings);
      setWallet(res.credits);
      setShowSellForm(false);
      setSellNotes('');
      onNotify('success', res.message);
      onStatusRefresh().catch(() => {});
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'פרסום ההצעה נכשל.');
    } finally {
      setCreatingOffer(false);
    }
  };

  const handleReserveOffer = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      const res = await buyMarketplaceOffer(tenantId, token, listingId, buyerPhoneDraft);
      setListings(res.listings);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'שמירת העסקה נכשלה.');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleMarkPaid = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      const res = await markMarketplaceOfferPaid(
        tenantId,
        token,
        listingId,
        transferRefDrafts[listingId] || ''
      );
      setListings(res.listings);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'דיווח ההעברה נכשל.');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleConfirmRelease = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      const res = await confirmMarketplaceOfferRelease(tenantId, token, listingId);
      setListings(res.listings);
      setWallet(res.credits);
      onNotify('success', res.message);
      onStatusRefresh().catch(() => {});
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'שחרור הקרדיטים נכשל.');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleCancelListing = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      const res = await cancelMarketplaceOffer(tenantId, token, listingId);
      setListings(res.listings);
      setWallet(res.credits);
      onNotify('success', res.message);
      onStatusRefresh().catch(() => {});
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'ביטול ההצעה נכשל.');
    } finally {
      setBusyListingId(null);
    }
  };

  const filteredListings = listings.filter((item) => {
    if (marketFilter === 'open') return item.status === 'open';
    if (marketFilter === 'mine') return item.sellerSys === mySys || item.buyerSys === mySys;
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Executive Wallet Summary */}
      <section className="glass-card rounded-3xl p-6 sm:p-8 border border-amber-400/25 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/10 to-transparent border border-amber-400/40 text-amber-300 flex items-center justify-center">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gold-gradient">
                ארנק הקרדיטים, מחשבון צריכה וזירת מסחר P2P
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                יתרת הקרדיטים שלך משמשת את כל שלושת המודלים (מענה קולי AI + סינון פורומים + קריינות חכמה) בצורה מאוחדת
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('store')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                subView === 'store'
                  ? 'btn-glow'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/10'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>רכישת חבילות ומחשבון</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('marketplace')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                subView === 'marketplace'
                  ? 'btn-glow'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/10'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>מסחר בקרדיטים ({listings.filter((l) => l.status === 'open').length})</span>
            </button>

            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 cursor-pointer"
              title="רענן נתונים"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {(status.governance?.creditsExempt ||
          status.unifiedCredits?.creditsExempt ||
          wallet?.creditsExempt) && (
          <div className="p-4 rounded-2xl bg-emerald-950/35 border border-emerald-400/40 text-emerald-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-extrabold text-emerald-200">
                  מערכת בדיקה חופשית — פטורה מקרדיטים ע״י המנהל הראשי
                </div>
                <div className="text-emerald-200/80 mt-0.5">
                  מערכת זו מוגדרת לצורכי בדיקה ושימוש חופשי: שיחות ה-AI וסינון הפורומים פועלים ללא הפחתה מיתרת הקרדיטים.
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold shrink-0">
              פטור מלא פעיל
            </span>
          </div>
        )}

        {/* 4 Balance KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl glass-subcard border border-amber-400/25">
            <div className="text-xs text-slate-400">יתרת קרדיטים זמינה</div>
            <div className="text-2xl font-extrabold text-amber-300 font-mono tabular-nums mt-1">
              {availableBalance.toLocaleString('he-IL')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">קרדיטים מוכנים לשימוש ומכירה</div>
          </div>

          <div className="p-4 rounded-2xl glass-subcard">
            <div className="text-xs text-slate-400">קרדיטים נעולים בנאמנות (Escrow)</div>
            <div className="text-2xl font-extrabold text-sky-300 font-mono tabular-nums mt-1">
              {escrowBalance.toLocaleString('he-IL')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">שמורים בהצעות מכירה פעילות</div>
          </div>

          <div className="p-4 rounded-2xl glass-subcard">
            <div className="text-xs text-slate-400">קרדיטים שנוצלו במודלים</div>
            <div className="text-2xl font-extrabold text-white font-mono tabular-nums mt-1">
              {usedBalance.toLocaleString('he-IL')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">מענה קולי, סינון פורומים וקולות</div>
          </div>

          <div className="p-4 rounded-2xl glass-subcard">
            <div className="text-xs text-slate-400">סה״כ קרדיטים שנרכשו</div>
            <div className="text-2xl font-extrabold text-emerald-300 font-mono tabular-nums mt-1">
              {purchasedBalance.toLocaleString('he-IL')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">רכישות ישירות + עסקאות P2P</div>
          </div>
        </div>
      </section>

      {subView === 'store' && (
        <>
          {/* Credits Consumption Estimator */}
          <section className="glass-card rounded-3xl p-6 sm:p-7 border border-white/10 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    מחשבון הערכת צריכת קרדיטים חודשית
                  </h2>
                  <p className="text-xs text-slate-400">
                    גרור את המחוונים כדי לחשב מראש כמה קרדיטים המודלים שלך יצרכו ואיזו חבילה משתלמת לך
                  </p>
                </div>
              </div>
              {estimating && (
                <span className="text-[11px] text-amber-300 font-bold">מחשב הערכה...</span>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-200">דקות שיחה במודל מענה קולי AI</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {voiceMinutes.toLocaleString('he-IL')} דקות
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2500}
                    step={10}
                    value={voiceMinutes}
                    onChange={(e) => setVoiceMinutes(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-200">הודעות לסינון במודל הפורומים</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {forumMessages.toLocaleString('he-IL')} הודעות
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5000}
                    step={25}
                    value={forumMessages}
                    onChange={(e) => setForumMessages(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-200">הפקות קול ותשדירי TTS</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {ttsGenerations.toLocaleString('he-IL')} הפקות
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={10}
                    value={ttsGenerations}
                    onChange={(e) => setTtsGenerations(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-200">שיחות צ׳אט שירות לקוחות</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {csTurns.toLocaleString('he-IL')} פניות
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={10}
                    value={csTurns}
                    onChange={(e) => setCsTurns(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 p-5 rounded-2xl glass-subcard border border-amber-400/30 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">צריכה חודשית משוערת</span>
                  <span className="text-2xl font-extrabold text-gold-gradient font-mono tabular-nums">
                    {(estimate?.totalCredits ?? 0).toLocaleString('he-IL')} קרדיטים
                  </span>
                </div>

                {estimate && (
                  <>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                        <span className="text-slate-400 block">מענה קולי:</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {estimate.voiceCredits.toLocaleString('he-IL')} קרדיטים
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                        <span className="text-slate-400 block">סינון פורומים:</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {estimate.forumCredits.toLocaleString('he-IL')} קרדיטים
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                        <span className="text-slate-400 block">הפקות קול TTS:</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {estimate.ttsCredits.toLocaleString('he-IL')} קרדיטים
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                        <span className="text-slate-400 block">שירות לקוחות:</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {estimate.csCredits.toLocaleString('he-IL')} קרדיטים
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-between gap-3">
                      <div className="text-xs">
                        <div className="text-amber-300 font-bold">חבילה מומלצת עבורך:</div>
                        <div className="text-white font-extrabold mt-0.5">
                          {estimate.recommendedPackage.name} (₪{estimate.recommendedPackage.priceIls})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCheckoutPkg(estimate.recommendedPackage)}
                        className="px-4 py-2 rounded-xl btn-glow text-xs cursor-pointer shrink-0"
                      >
                        לרכישה
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Purchasable Credit Packages Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                חבילות קרדיטים לטעינה מיידית (תשלום מאובטח בכרטיס אשראי / ביט / פייבוקס)
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {packages.map((pkg, idx) => {
                const isRecommended = estimate?.recommendedPackage?.id === pkg.id || idx === 1;
                const totalCreds = pkg.credits + pkg.bonusCredits;
                return (
                  <div
                    key={pkg.id}
                    className={`glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                      isRecommended ? 'border-amber-400/50' : 'border-white/10'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-white">{pkg.name}</h3>
                          <p className="text-[11px] text-slate-400 mt-0.5">{pkg.subtitle}</p>
                        </div>
                        {isRecommended && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold shrink-0">
                            מומלץ
                          </span>
                        )}
                      </div>

                      <div className="pt-2 border-t border-white/[0.06]">
                        <div className="text-3xl font-extrabold text-gold-gradient font-mono tabular-nums">
                          ₪{pkg.priceIls}
                        </div>
                        <div className="text-xs font-bold text-slate-200 mt-1 font-mono tabular-nums">
                          {totalCreds.toLocaleString('he-IL')} קרדיטים
                          {pkg.bonusCredits > 0 && (
                            <span className="text-emerald-300 font-bold mr-1">
                              (+{pkg.bonusCredits.toLocaleString('he-IL')} בונוס)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-[11px] text-slate-300 pt-1">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>כ-{pkg.estimatedVoiceMinutes.toLocaleString('he-IL')} דקות מענה קולי AI</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>או כ-{pkg.estimatedForumFilters.toLocaleString('he-IL')} הודעות סינון פורומים</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{pkg.recommendedFor}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCheckoutPkg(pkg)}
                      className="w-full py-2.5 px-4 rounded-xl btn-glow text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>רכוש חבילה כעת</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Purchase History */}
          {purchases.length > 0 && (
            <section className="glass-card rounded-3xl p-6 border border-white/10 space-y-4">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" />
                היסטוריית רכישות וקבלות במערכת זו ({purchases.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {purchases.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl glass-subcard flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{p.packageName}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        קבלה #{p.receiptNumber} ·{' '}
                        {new Date(p.createdAt).toLocaleString('he-IL')}
                        {p.cardLast4 ? ` · אשראי ****${p.cardLast4}` : ''}
                      </div>
                    </div>
                    <div className="text-left font-mono tabular-nums">
                      <div className="font-extrabold text-emerald-300">
                        +{p.creditsGranted.toLocaleString('he-IL')} קרדיטים
                      </div>
                      <div className="text-[11px] text-amber-300">₪{p.priceIls}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {subView === 'marketplace' && (
        <section className="space-y-5">
          {/* Marketplace Header & Sell CTA */}
          <div className="glass-card rounded-3xl p-6 border border-amber-400/25 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                זירת מסחר P2P בין משתמשים עם הגנת נאמנות (Escrow)
              </h2>
              <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                משתמשים שנותרו להם קרדיטים יכולים להעמיד אותם למכירה כאן או דרך השלוחה הטלפונית (שלוחה 7). עם פרסום המודעה הקרדיטים ננעלים אוטומטית בנאמנות, הקונה מעביר תשלום ישירות לחשבון הבנק / ביט שלך, ולאחר שתאשר שקיבלת את הכסף — הקרדיטים משתחררים לחשבונו מיד.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSellForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl btn-glow text-xs font-extrabold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showSellForm ? 'סגור טופס מכירה' : 'הצע קרדיטים למכירה'}</span>
            </button>
          </div>

          {/* Sell Offer Form */}
          {showSellForm && (
            <form
              onSubmit={handleCreateOffer}
              className="glass-card rounded-3xl p-6 border border-amber-400/40 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-extrabold text-white">
                  פרסום הצעת מכירת קרדיטים (יתרה זמינה למכירה: {availableBalance.toLocaleString('he-IL')})
                </h3>
                <span className="text-[11px] text-amber-300 font-bold flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  ננעל בנאמנות עד השלמה/ביטול
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    כמות קרדיטים למכירה *
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={Math.max(50, availableBalance)}
                    required
                    dir="ltr"
                    value={sellCreditsAmount}
                    onChange={(e) => setSellCreditsAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    מחיר מבוקש (בש״ח) *
                  </label>
                  <input
                    type="number"
                    min={5}
                    step={0.5}
                    required
                    dir="ltr"
                    value={sellPriceIls}
                    onChange={(e) => setSellPriceIls(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    אמצעי תשלום מועדף לקבלת הכסף
                  </label>
                  <select
                    value={sellMethod}
                    onChange={(e) =>
                      setSellMethod(e.target.value as CreditMarketplaceListing['paymentMethod'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-bold"
                  >
                    <option value="bank_and_bit">העברה בנקאית או ביט (מומלץ)</option>
                    <option value="bank_transfer">העברה בנקאית בלבד</option>
                    <option value="bit">ביט (Bit) בלבד</option>
                    <option value="paybox">פייבוקס (PayBox)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    שם בעל החשבון המלא *
                  </label>
                  <input
                    type="text"
                    required
                    value={sellAccountOwner}
                    onChange={(e) => setSellAccountOwner(e.target.value)}
                    placeholder="ישראל ישראלי"
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    שם הבנק / מס׳ בנק
                  </label>
                  <input
                    type="text"
                    value={sellBankName}
                    onChange={(e) => setSellBankName(e.target.value)}
                    placeholder="למשל: פועלים (12)"
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    סניף וחשבון בנק
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={sellBankBranch}
                      onChange={(e) => setSellBankBranch(e.target.value)}
                      placeholder="סניף"
                      className="w-full px-3 py-2.5 rounded-xl glass-input text-xs font-mono"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={sellBankAccount}
                      onChange={(e) => setSellBankAccount(e.target.value)}
                      placeholder="מס׳ חשבון"
                      className="w-full px-3 py-2.5 rounded-xl glass-input text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    טלפון לביט / פייבוקס
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={sellBitPhone}
                    onChange={(e) => setSellBitPhone(e.target.value)}
                    placeholder="050-0000000"
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="text"
                  value={sellNotes}
                  onChange={(e) => setSellNotes(e.target.value)}
                  placeholder="הערה אופציונלית לקונה (זמינות לאישור מהיר וכו׳)..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl glass-input text-xs"
                />
                <button
                  type="submit"
                  disabled={creatingOffer || availableBalance < 50}
                  className="px-6 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {creatingOffer ? 'נועל בנאמנות ומפרסם...' : 'פרסם הצעת מכירה בנאמנות'}
                </button>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(
                [
                  { id: 'all', label: `כל העסקאות (${listings.length})` },
                  {
                    id: 'open',
                    label: `פתוחות לקנייה (${listings.filter((l) => l.status === 'open').length})`,
                  },
                  {
                    id: 'mine',
                    label: `העסקאות שלי (${
                      listings.filter((l) => l.sellerSys === mySys || l.buyerSys === mySys).length
                    })`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMarketFilter(f.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    marketFilter === f.id
                      ? 'btn-glow'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">טלפון לחזרה בעסקאות שארכוש:</span>
              <input
                type="text"
                dir="ltr"
                value={buyerPhoneDraft}
                onChange={(e) => setBuyerPhoneDraft(e.target.value)}
                placeholder="050-0000000"
                className="w-32 px-2.5 py-1.5 rounded-lg glass-input text-xs font-mono"
              />
            </div>
          </div>

          {/* Listings Grid */}
          {filteredListings.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-xs text-slate-400">
              אין כרגע הצעות מכירה מתאימות. ניתן להעלות הצעת מכירה חדשה בכל עת.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredListings.map((item) => {
                const isSeller = item.sellerSys === mySys;
                const isBuyer = item.buyerSys === mySys;
                const meta = LISTING_STATUS_META[item.status];
                const isBusy = busyListingId === item.id;

                return (
                  <div
                    key={item.id}
                    className="glass-card rounded-2xl p-5 border border-white/10 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {new Date(item.createdAt).toLocaleDateString('he-IL')}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-3">
                        <div>
                          <div className="text-xl font-extrabold text-amber-300 font-mono tabular-nums">
                            {item.creditsAmount.toLocaleString('he-IL')} קרדיטים
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">
                            מוכר: <strong className="text-white">{item.sellerName}</strong>{' '}
                            <span dir="ltr" className="text-slate-500 font-mono text-[11px]">
                              ({item.sellerSys})
                            </span>
                          </div>
                        </div>

                        <div className="text-left">
                          <div className="text-2xl font-extrabold text-white font-mono tabular-nums">
                            ₪{item.askingPriceIls}
                          </div>
                          <div className="text-[11px] text-emerald-300 font-mono tabular-nums">
                            ₪{item.pricePer100CreditsIls} ל-100 קרדיטים
                          </div>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl glass-subcard text-xs space-y-1">
                        <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                          <Building2 className="w-3.5 h-3.5" />
                          <span>אמצעי תשלום: {PAYMENT_METHOD_LABELS[item.paymentMethod]}</span>
                        </div>
                        {(isBuyer || isSeller || item.status === 'open') && (
                          <div className="text-[11px] text-slate-300 space-y-0.5 pt-1">
                            <div>בעל החשבון: {item.accountOwnerName}</div>
                            {(isBuyer || isSeller) && item.bankAccount && (
                              <div dir="ltr" className="font-mono text-emerald-300 text-right">
                                בנק: {item.bankName || '—'} · סניף {item.bankBranch || '—'} · חשבון{' '}
                                {item.bankAccount}
                              </div>
                            )}
                            {(isBuyer || isSeller) && item.bitPhone && (
                              <div dir="ltr" className="font-mono text-sky-300 text-right">
                                ביט / פייבוקס: {item.bitPhone}
                              </div>
                            )}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-[11px] text-slate-400 pt-1">הערה: {item.notes}</div>
                        )}
                        {item.transferReference && (
                          <div className="text-[11px] text-sky-300 font-mono pt-1">
                            אסמכתא שדווחה: {item.transferReference}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
                      {item.status === 'open' && !isSeller && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReserveOffer(item.id)}
                          className="flex-1 py-2.5 px-4 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? 'שומר עסקה...' : 'שריין ורכוש בהעברה ישירה'}
                        </button>
                      )}

                      {item.status === 'awaiting_transfer' && isBuyer && (
                        <div className="w-full flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={transferRefDrafts[item.id] || ''}
                            onChange={(e) =>
                              setTransferRefDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="מס׳ אסמכתא / 4 ספרות (אופציונלי)"
                            className="flex-1 px-3 py-2 rounded-xl glass-input text-xs"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleMarkPaid(item.id)}
                            className="px-4 py-2 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {isBusy ? 'מעדכן...' : 'ביצעתי העברה למוכר'}
                          </button>
                        </div>
                      )}

                      {(item.status === 'awaiting_transfer' || item.status === 'transfer_marked') &&
                        isSeller && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmRelease(item.id)}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {isBusy
                              ? 'משחרר קרדיטים...'
                              : 'אשר שהכסף התקבל ושחרר קרדיטים לקונה'}
                          </button>
                        )}

                      {((isSeller && (item.status === 'open' || item.status === 'awaiting_transfer')) ||
                        (isBuyer && item.status === 'awaiting_transfer')) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCancelListing(item.id)}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          בטל עסקה
                        </button>
                      )}

                      {item.status === 'awaiting_transfer' && !isBuyer && !isSeller && (
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          העסקה שמורה לקונה אחר כרגע
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Checkout Modal */}
      {checkoutPkg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md glass-card rounded-3xl p-6 border border-amber-400/35 space-y-5 relative">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-gold-gradient">
                  טעינת {checkoutPkg.name}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                  {(checkoutPkg.credits + checkoutPkg.bonusCredits).toLocaleString('he-IL')}{' '}
                  קרדיטים · לתשלום ₪{checkoutPkg.priceIls}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPkg(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchase} className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPayMethod('credit_card')}
                  className={`p-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 cursor-pointer ${
                    payMethod === 'credit_card'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-black/40 border-white/10 text-slate-400'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>כרטיס אשראי</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('bit')}
                  className={`p-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 cursor-pointer ${
                    payMethod === 'bit'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-black/40 border-white/10 text-slate-400'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>ביט (Bit)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('paybox')}
                  className={`p-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 cursor-pointer ${
                    payMethod === 'paybox'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-black/40 border-white/10 text-slate-400'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>פייבוקס</span>
                </button>
              </div>

              {payMethod === 'credit_card' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      שם מלא על הכרטיס
                    </label>
                    <input
                      type="text"
                      required
                      value={cardHolderName}
                      onChange={(e) => setCardHolderName(e.target.value)}
                      placeholder="ישראל ישראלי"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      מספר כרטיס אשראי
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                      placeholder="4580 0000 0000 0000"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono text-left"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        תוקף (MM/YY)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        inputMode="numeric"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                        placeholder="12/28"
                        className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">CVV</label>
                      <input
                        type="password"
                        dir="ltr"
                        required
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="123"
                        className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono text-left"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-slate-200 leading-relaxed flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    אישור מיידי באמצעות {payMethod === 'bit' ? 'אפליקציית Bit' : 'PayBox'} על סך{' '}
                    <strong className="text-amber-300">₪{checkoutPkg.priceIls}</strong> — הקרדיטים
                    ייזקפו אוטומטית לחשבונך מיד לאחר האישור.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={purchasing}
                className="w-full py-3 px-5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {purchasing
                  ? 'מאמת ומטעין קרדיטים...'
                  : `אשר תשלום ₪${checkoutPkg.priceIls} וטען ${(
                      checkoutPkg.credits + checkoutPkg.bonusCredits
                    ).toLocaleString('he-IL')} קרדיטים`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
