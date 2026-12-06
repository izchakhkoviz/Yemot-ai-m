import React, { useState, useEffect } from 'react';
import { 
  X, 
  CreditCard, 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Building2, 
  Smartphone, 
  Calendar, 
  User, 
  Check, 
  ArrowLeft,
  Clock
} from 'lucide-react';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  sys: string;
  secret: string;
  onPaymentSuccess: (details: { daysAdded: number; validity: string }) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  sys,
  secret,
  onPaymentSuccess,
}) => {
  const [plan, setPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<'paybox' | 'card' | 'bit' | 'bank'>('paybox');
  const [paymentSettings, setPaymentSettings] = useState<any>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);

  // Form Fields
  const [systemName, setSystemName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expMonth, setExpMonth] = useState('');
  const [expYear, setExpYear] = useState('');
  const [cvv, setCvv] = useState('');
  const [holderId, setHolderId] = useState('');
  const [holderName, setHolderName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [payboxCode, setPayboxCode] = useState('');

  // Processing & Feedback
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingNotice(null);
    setIsLoadingSettings(true);

    fetch('/api/payment/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.settings) {
          setPaymentSettings(data.settings);
          if (data.settings.allowPaybox) {
            setPaymentMethod('paybox');
          } else if (data.settings.allowCreditCard) {
            setPaymentMethod('card');
          } else if (data.settings.allowBit) {
            setPaymentMethod('bit');
          } else if (data.settings.allowBankTransfer) {
            setPaymentMethod('bank');
          }
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingSettings(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const monthlyPrice = paymentSettings?.monthlyPriceIls || 60;
  const yearlyPrice = paymentSettings?.yearlyPriceIls || 600;
  const currentPrice = plan === 'yearly' ? yearlyPrice : monthlyPrice;

  // Format card number with spaces (4 digits groups)
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.replace(/(\d{4})/g, '$1 ').trim();
    setCardNumber(formatted);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!systemName.trim()) {
      setErrorMsg('חובה לציין את שם המערכת בעת התשלום וההרשמה');
      return;
    }

    const cleanCard = cardNumber.replace(/\D/g, '');
    if (paymentMethod === 'card') {
      if (cleanCard.length < 15 || cleanCard.length > 16) {
        setErrorMsg('נא להזין מספר כרטיס אשראי תקין (15-16 ספרות)');
        return;
      }
      if (!expMonth || !expYear) {
        setErrorMsg('נא לבחור חודש ושנת תוקף');
        return;
      }
      if (cvv.length < 3) {
        setErrorMsg('נא להזין 3 ספרות בגב הכרטיס (CVV)');
        return;
      }
      if (holderId.replace(/\D/g, '').length < 8) {
        setErrorMsg('נא להזין מספר תעודת זהות תקין');
        return;
      }
    }

    setIsProcessing(true);
    try {
      const res = await fetch('/api/payment/process', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys,
          secret,
          plan,
          paymentMethod,
          systemName: systemName.trim(),
          cardDetails: paymentMethod === 'card' ? {
            cardNumber: cleanCard,
            expMonth,
            expYear,
            cvv,
            holderId: holderId.replace(/\D/g, ''),
            holderName: holderName.trim(),
          } : undefined,
          payerName: holderName.trim() || systemName.trim(),
          payerPhone: payerPhone.replace(/\D/g, '') || undefined,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setSuccessMsg(data.message || 'התשלום בוצע בהצלחה והמערכת הופעלה!');
        setTimeout(() => {
          onPaymentSuccess({
            daysAdded: data.daysAdded || (plan === 'yearly' ? 365 : 30),
            validity: data.validity || `נותרו ${data.daysAdded || 30} ימים`,
          });
          onClose();
        }, 1800);
      } else {
        setErrorMsg(data.error || 'שגיאה בעיבוד התשלום');
      }
    } catch (err: any) {
      setErrorMsg('שגיאת תקשורת: ' + (err?.message || 'שגיאה כללית'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayboxConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!systemName.trim()) {
      setErrorMsg('חובה לציין את שם המערכת בעת התשלום וההרשמה');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetch('/api/payment/confirm-paybox', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sys,
          plan,
          systemName: systemName.trim(),
          payboxCode: payboxCode.trim(),
          payerName: holderName.trim() || systemName.trim(),
          payerPhone: payerPhone.replace(/\D/g, '') || undefined,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        if (data.verified) {
          setSuccessMsg(data.message || 'תשלום הפייבוקס אומת בהצלחה והמערכת הופעלה!');
          setPendingNotice(null);
          setTimeout(() => {
            onPaymentSuccess({
              daysAdded: data.daysAdded || (plan === 'yearly' ? 365 : 30),
              validity: data.validity || `נותרו ${data.daysAdded || 30} ימים`,
            });
            onClose();
          }, 2000);
        } else if (data.pendingApproval) {
          setPendingNotice(data.message || 'בקשת ההפעלה נרשמה בהצלחה וממתינה לאימות קוד האישור מול אפליקציית פייבוקס.');
          setSuccessMsg(null);
        }
      } else {
        setErrorMsg(data.error || 'שגיאה באישור תשלום פייבוקס');
      }
    } catch (err: any) {
      setErrorMsg('שגיאת תקשורת: ' + (err?.message || 'שגיאה כללית'));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-2 sm:p-4 bg-black/80 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center animate-in fade-in" dir="rtl">
      <div className="glass-card border border-amber-500/25 rounded-2xl sm:rounded-3xl max-w-lg w-full shadow-2xl relative flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] my-auto overflow-hidden text-right">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-3.5 sm:p-5 shrink-0 bg-black/40">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl btn-glow flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-base font-bold text-gold-gradient flex items-center gap-1.5 flex-wrap">
                <span>תשלום מנוי והרשאה מאוחדת</span>
                <span className="text-[9px] sm:text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 sm:px-2 py-0.5 rounded-full font-bold">
                  מאובטח 256-Bit
                </span>
              </h3>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">
                מערכת <span className="font-mono tabular-nums">{sys}</span> | הפעלה מיידית של שני המודלים בקו
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 sm:p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0 mr-1 sm:mr-2"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-3 sm:p-5 space-y-3 sm:space-y-4 overscroll-contain flex-1">

          {/* Plan Selector */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setPlan('monthly')}
              className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-right transition-all cursor-pointer relative ${
                plan === 'monthly'
                  ? 'bg-amber-500/12 border-amber-400 text-white shadow-lg shadow-amber-500/10'
                  : 'glass-subcard text-slate-300 hover:border-amber-500/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold block">מנוי חודשי</span>
                {plan === 'monthly' && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
              </div>
              <div className="mt-1 sm:mt-2 tabular-nums">
                <span className="text-lg sm:text-xl font-black text-white">{monthlyPrice} ₪</span>
                <span className="text-[10px] sm:text-[11px] text-slate-400 mr-1">/ 30 ימים</span>
              </div>
              <span className="text-[9px] sm:text-[10px] text-amber-300 block mt-0.5 sm:mt-1 truncate">חידוש גמיש ללא התחייבות</span>
            </button>

            <button
              type="button"
              onClick={() => setPlan('yearly')}
              className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-right transition-all cursor-pointer relative ${
                plan === 'yearly'
                  ? 'bg-gradient-to-br from-amber-500/20 to-emerald-500/10 border-amber-400 text-white shadow-lg shadow-amber-500/15'
                  : 'glass-subcard text-slate-300 hover:border-amber-500/30'
              }`}
            >
              <span className="absolute -top-2 left-2 sm:left-3 btn-glow text-[8px] sm:text-[9px] px-1.5 sm:px-2 py-0.5 rounded-full">
                חסכון 17%
              </span>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold block">מנוי שנתי מוזל</span>
                {plan === 'yearly' && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
              </div>
              <div className="mt-1 sm:mt-2 tabular-nums">
                <span className="text-lg sm:text-xl font-black text-white">{yearlyPrice} ₪</span>
                <span className="text-[10px] sm:text-[11px] text-slate-400 mr-1">/ 365 ימים</span>
              </div>
              <span className="text-[9px] sm:text-[10px] text-emerald-300 block mt-0.5 sm:mt-1 truncate">שנה מלאה בראש שקט</span>
            </button>
          </div>

          {/* Required System Name Field */}
          <div className="glass-subcard border border-amber-500/35 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 space-y-1.5">
            <label className="block text-xs font-bold text-amber-300 flex items-center justify-between flex-wrap gap-1">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>שם המערכת / שם הקו:</span>
              </span>
              <span className="text-[9px] sm:text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-black">
                חובה בהרשמה ובתשלום *
              </span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={systemName}
                onChange={(e) => setSystemName(e.target.value)}
                placeholder="למשל: קו שיעורי תורה ומוסר / פורום בית כנסת"
                className="w-full glass-input rounded-xl px-3 py-2 sm:py-2.5 text-xs font-medium"
              />
            </div>
            <span className="text-[10px] text-slate-400 block">
              נא לציין את שם הקו כדי שההרשאה תירשם על שמו במאגר המרכזי של המערכות.
            </span>
          </div>

          {/* Payment Methods Tabs */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 p-1 bg-black/50 rounded-xl border border-white/10 text-xs">
            {paymentSettings?.allowPaybox !== false && (
              <button
                type="button"
                onClick={() => setPaymentMethod('paybox')}
                className={`py-1.5 sm:py-2 px-2 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer text-xs ${
                  paymentMethod === 'paybox'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-white font-bold'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>פייבוקס (PayBox)</span>
              </button>
            )}

            {paymentSettings?.allowCreditCard !== false && (
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-1.5 sm:py-2 px-2 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer text-xs ${
                  paymentMethod === 'card'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-white font-bold'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>כרטיס אשראי</span>
              </button>
            )}

            {paymentSettings?.allowBit && (
              <button
                type="button"
                onClick={() => setPaymentMethod('bit')}
                className={`py-1.5 sm:py-2 px-2 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer text-xs ${
                  paymentMethod === 'bit'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-white font-bold'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>ביט (Bit)</span>
              </button>
            )}

            {paymentSettings?.allowBankTransfer && (
              <button
                type="button"
                onClick={() => setPaymentMethod('bank')}
                className={`py-1.5 sm:py-2 px-2 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer text-xs ${
                  paymentMethod === 'bank'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-white font-bold'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>העברה בנקאית</span>
              </button>
            )}
          </div>

          {/* Method 0: PayBox Group Payment */}
          {paymentMethod === 'paybox' && (
            <form onSubmit={handlePayboxConfirm} className="space-y-3 sm:space-y-4 animate-in fade-in">
              <div className="p-3 sm:p-4 glass-subcard border border-amber-500/35 rounded-xl sm:rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>תשלום מאובטח בקבוצת PayBox</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-amber-200 bg-amber-500/20 px-2 py-0.5 rounded-md font-bold">
                    {currentPrice} ₪ לתשלום
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  ניתן לשלם באמצעות <strong>כל כרטיס אשראי ישראלי</strong> (ויזה, ישראכרט, מאסטרקארד, מקס) או יתרת פייבוקס - גם דרך הדפדפן ללא צורך בהורדת האפליקציה.
                </p>

                {paymentSettings?.payboxLink ? (
                  <a
                    href={paymentSettings.payboxLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 sm:py-3 btn-glow text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>מעבר לתשלום {currentPrice} ₪ בפייבוקס ↗</span>
                  </a>
                ) : (
                  <div className="p-2.5 bg-amber-950/40 border border-amber-500/30 rounded-xl text-xs text-amber-200">
                    <span>מנהל המערכת טרם הזין קישור קבוצה ישיר. פנה למנהל לקבלת קישור לתשלום בפייבוקס.</span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 sm:space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    קוד אישור עסקה מפייבוקס / 4 ספרות אחרונות של הטלפון המשלם:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={payboxCode}
                      onChange={(e) => setPayboxCode(e.target.value)}
                      placeholder="למשל: מספר אישור מפייבוקס או 4 ספרות טלפון"
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs"
                    />
                    <Check className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    שם המשלם (אופציונלי):
                  </label>
                  <input
                    type="text"
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="שם בעל המערכת / המשלם"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Error & Success Feedback */}
              {errorMsg && (
                <div className="p-2.5 sm:p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-2.5 sm:p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {pendingNotice && (
                <div className="p-3 bg-amber-950/70 border border-amber-500/50 rounded-xl text-xs text-amber-200 flex items-start gap-2.5 animate-in fade-in">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-white block">בקשת ההרשאה נרשמה בהצלחה וממתינה לאימות</span>
                    <p className="text-[11px] text-amber-200/90 leading-relaxed">{pendingNotice}</p>
                    <span className="text-[10px] text-amber-300/80 block mt-1">המערכת תופעל ברגע שמנהל המערכת יאשר את קבלת התשלום בפייבוקס.</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-2.5 sm:py-3 btn-glow disabled:opacity-50 text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    <span>מאמת תשלום ומפעיל הרשאה אוטומטית...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>אישור תשלום והפעלת המערכת מיידית</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Method 1: Credit Card Form */}
          {paymentMethod === 'card' && (
            <form onSubmit={handleSubmitPayment} className="space-y-2.5 sm:space-y-3.5 animate-in fade-in">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  מספר כרטיס אשראי:
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={cardNumber}
                    onChange={handleCardNumberChange}
                    placeholder="0000 0000 0000 0000"
                    dir="ltr"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono tabular-nums"
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    תוקף (חודש / שנה):
                  </label>
                  <div className="grid grid-cols-2 gap-1" dir="ltr">
                    <select
                      value={expMonth}
                      onChange={(e) => setExpMonth(e.target.value)}
                      required
                      className="glass-input rounded-xl px-1.5 py-2 text-xs"
                    >
                      <option value="">חודש</option>
                      {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>

                    <select
                      value={expYear}
                      onChange={(e) => setExpYear(e.target.value)}
                      required
                      className="glass-input rounded-xl px-1.5 py-2 text-xs"
                    >
                      <option value="">שנה</option>
                      {Array.from({ length: 10 }, (_, i) => String(26 + i)).map((y) => (
                        <option key={y} value={y}>20{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    קוד אבטחה (CVV):
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))}
                    placeholder="3 ספרות בגב"
                    dir="ltr"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    תעודת זהות של בעל הכרטיס:
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={9}
                    value={holderId}
                    onChange={(e) => setHolderId(e.target.value.replace(/\D/g, ''))}
                    placeholder="9 ספרות"
                    dir="ltr"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    שם מלא של בעל הכרטיס:
                  </label>
                  <input
                    type="text"
                    required
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="ישראל ישראלי"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Security Badge with Provider */}
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 glass-subcard p-2 sm:p-2.5 rounded-xl">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>סליקה מוצפנת ומאובטחת (SSL / PCI-DSS)</span>
                </span>
                <span className="text-slate-400 font-medium">
                  {paymentSettings?.provider === 'yemot_pay' ? 'ימות המשיח Pay' :
                   paymentSettings?.provider === 'nedarim_plus' ? 'נדרים פלוס' :
                   paymentSettings?.provider === 'tranzila' ? 'טרנזילה' :
                   paymentSettings?.provider === 'meshulam' ? 'משולם' : 'סליקה מאובטחת'}
                </span>
              </div>

              {errorMsg && (
                <div className="p-2.5 sm:p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-2.5 sm:p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-2.5 sm:py-3 btn-glow disabled:opacity-50 text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    <span>מעבד תשלום ומפעיל הרשאה אוטומטית...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>שלם {currentPrice} ₪ והפעל הרשאה מיידית</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Method 2: Bit Payment Information */}
          {paymentMethod === 'bit' && (
            <div className="p-3.5 glass-subcard rounded-xl sm:rounded-2xl space-y-3 text-xs animate-in fade-in">
              <div className="flex items-center gap-2 text-amber-300 font-bold border-b border-white/10 pb-2">
                <Smartphone className="w-4 h-4" />
                <span>תשלום מהיר באפליקציית ביט (Bit)</span>
              </div>

              <p className="text-slate-300 leading-relaxed text-[11px]">
                העבר את הסכום המדויק (<strong>{currentPrice} ₪</strong>) באמצעות אפליקציית Bit למספר הטלפון שלהלן.
                <strong> חובה לרשום בהערות את מספר מערכת ימות המשיח שלך ({sys})</strong>.
              </p>

              <div className="p-2.5 bg-black/50 border border-white/10 rounded-xl flex items-center justify-between font-mono">
                <span className="text-slate-400 text-xs">טלפון להעברה בביט:</span>
                <span className="text-sm font-bold text-white tracking-wider tabular-nums">
                  {paymentSettings?.bankDetails?.phoneForBit || '050-0000000'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSubmitPayment}
                disabled={isProcessing}
                className="w-full py-2.5 btn-glow text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>ביצעתי העברה ב-Bit – הפעל את המערכת</span>
              </button>
            </div>
          )}

          {/* Method 3: Direct Bank Transfer Information */}
          {paymentMethod === 'bank' && (
            <div className="p-3.5 glass-subcard rounded-xl sm:rounded-2xl space-y-2.5 text-xs animate-in fade-in">
              <div className="flex items-center gap-2 text-emerald-400 font-bold border-b border-white/10 pb-2">
                <Building2 className="w-4 h-4" />
                <span>פרטי חשבון בנק להעברה ישירה</span>
              </div>

              <p className="text-slate-300 leading-relaxed text-[11px]">
                ניתן לבצע העברה בנקאית של <strong>{currentPrice} ₪</strong> ישירות לחשבון הבנק המוגדר של מנהל הפלטפורמה:
              </p>

              <div className="bg-black/50 border border-white/10 rounded-xl p-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">שם הבנק:</span>
                  <span className="font-bold text-white">{paymentSettings?.bankDetails?.bankName || 'בנק הפועלים (12)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">מספר סניף:</span>
                  <span className="font-bold text-white font-mono tabular-nums">{paymentSettings?.bankDetails?.branchNumber || '680'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">מספר חשבון:</span>
                  <span className="font-bold text-emerald-400 font-mono text-xs tabular-nums">{paymentSettings?.bankDetails?.accountNumber || '123456'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">שם המוטב:</span>
                  <span className="font-bold text-white">{paymentSettings?.bankDetails?.accountHolder || 'מנהל המערכת'}</span>
                </div>
              </div>

              <p className="text-[10px] text-amber-300/80">
                * יש לציין את מספר המערכת ({sys}) בתיאור ההעברה הבנקאית.
              </p>

              <button
                type="button"
                onClick={handleSubmitPayment}
                disabled={isProcessing}
                className="w-full py-2.5 btn-glow text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>ביצעתי העברה בנקאית – הפעל את המערכת</span>
              </button>
            </div>
          )}

        </div>

        {/* Fixed Security Footer */}
        <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 py-2 sm:py-2.5 px-3 sm:px-4 bg-black/50 border-t border-white/10 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>סליקה מאובטחת וחיבור מיידי לקו ימות המשיח (ללא חשיפת פרטיך)</span>
        </div>

      </div>
    </div>
  );
};


