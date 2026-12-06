import React, { useState, useEffect } from 'react';
import { Smartphone, Download, Share2, Check, X, ExternalLink, ShieldCheck, HelpCircle, Sparkles, AlertCircle, Info, Layers, CheckCircle2 } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt: any;
  onInstalled?: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt,
  onInstalled,
}) => {
  const [copied, setCopied] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [activeView, setActiveView] = useState<'direct-app' | 'google-play-info'>('direct-app');

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    const isApp = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    setIsStandalone(!!isApp);
  }, []);

  if (!isOpen) return null;

  // Use the public shared URL if available, else current origin
  const currentUrl = window.location.origin.includes('localhost')
    ? 'https://ais-pre-hsifrefx4pjc6z7f5t6bhd-86322311923.europe-west2.run.app'
    : window.location.origin;

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        if (onInstalled) onInstalled();
        onClose();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200" dir="rtl">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-indigo-900/70 via-purple-900/50 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center p-1.5 shadow-lg shadow-indigo-600/20">
              <img src="/icon-192.png" alt="לוגו אפליקציה" className="w-full h-full object-contain rounded-xl" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">התקנה כאפליקציה בסמארטפון</h3>
              <p className="text-xs text-slate-300">אפליקציה מלאה עם סמל מיוחד במסך הבית (לא סתם קיצור דרך)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Switcher */}
        <div className="p-2.5 bg-slate-950/70 border-b border-slate-800 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveView('direct-app')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeView === 'direct-app'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>התקנה מהירה עם סמל מיוחד</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('google-play-info')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeView === 'google-play-info'
                ? 'bg-slate-800 text-emerald-300 border border-emerald-500/40 shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Info className="w-4 h-4 text-emerald-400" />
            <span>הסבר חנות Google Play & APK</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">

          {activeView === 'direct-app' && (
            <div className="space-y-4">
              
              {/* App Identity Banner */}
              <div className="p-4 bg-slate-950/80 border border-indigo-500/30 rounded-2xl flex items-center gap-4">
                <div className="relative">
                  <img src="/icon-192.png" alt="לוגו האפליקציה" className="w-14 h-14 rounded-2xl shadow-xl shadow-indigo-600/30 border border-white/20 shrink-0" />
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center text-[10px] shadow">
                    ✓
                  </span>
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-white">שלוחה חכמה - ימות המשיח</h4>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    גרסה רשמית עצמאית: מותקנת כאפליקציה אמיתית לכל דבר עם <strong>הסמל המיוחד</strong> ברשימת האפליקציות של הטלפון.
                  </p>
                </div>
              </div>

              {/* Install Button if deferredPrompt is active */}
              {deferredPrompt && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleNativeInstall}
                    className="w-full py-4 px-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold rounded-2xl text-sm shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                  >
                    <Download className="w-5 h-5" />
                    <span>לחץ כאן להתקנת האפליקציה בטלפון עכשיו</span>
                  </button>
                  <p className="text-[11px] text-center text-emerald-400">
                    ✓ לחיצה פותחת את התקנת האפליקציה הרשמית באנדרואיד
                  </p>
                </div>
              )}

              {/* Step by step guide to get REAL app (not shortcut) */}
              <div className="p-4 bg-slate-950/90 border border-slate-800 rounded-2xl space-y-3">
                <h5 className="text-xs font-bold text-indigo-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>איך מתקינים כאפליקציה נפרדת (ולא קיצור דרך):</span>
                </h5>

                <ol className="text-xs text-slate-300 space-y-3 leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600/40 text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                    <div>
                      <strong className="text-white block">פתחו את הקישור ישירות בדפדפן כרום (Chrome):</strong>
                      <span className="text-slate-400 text-[11px]">
                        חשוב: אל תפתחו מתוך וואטסאפ או תצוגה פנימית, אלא ישירות ב-Chrome בסמארטפון.
                      </span>
                    </div>
                  </li>

                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600/40 text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                    <div>
                      <strong className="text-white block">לחצו על 3 הנקודות (⋮) בראש הדפדפן:</strong>
                      <span className="text-slate-400 text-[11px]">
                        בחרו באפשרות <strong className="text-emerald-400">"התקן אפליקציה" (Install App)</strong> — שימו לב לבחור <strong>"התקן"</strong> ולא סתם קיצור דרך!
                      </span>
                    </div>
                  </li>

                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-600/40 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                    <div>
                      <strong className="text-white block">סיימתם! האפליקציה תופיע בטלפון:</strong>
                      <span className="text-slate-400 text-[11px]">
                        האפליקציה תותקן כאפליקציה עצמאית ברשימת האפליקציות עם הסמל המיוחד שלה, ללא שורת כתובת וללא תלות בדפדפן.
                      </span>
                    </div>
                  </li>
                </ol>
              </div>

              {/* Direct Link to open on mobile */}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">קישור לפתיחה בכרום בסמארטפון:</span>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">הועתק ללוח!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>העתק קישור</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={currentUrl}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-indigo-300 font-mono focus:outline-none"
                  />
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
                    title="פתח"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

            </div>
          )}

          {activeView === 'google-play-info' && (
            <div className="space-y-4 text-xs">
              
              {/* Google Play Error Explanation */}
              <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-2xl space-y-2 text-slate-300">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>מדוע גוגל פליי כותב "הפריט לא נמצא"?</span>
                </div>
                <p className="leading-relaxed text-xs">
                  חנות Google Play מציגה אפליקציות <strong>רק לאחר שמעלים את קובץ האפליקציה (AAB) לחשבון המפתח ב-Google Play Console</strong> וגוגל מאשרת אותה.
                </p>
                <p className="leading-relaxed text-xs text-slate-400">
                  כל עוד לא העליתם את החבילה לחשבון הגוגל פליי שלכם, החנות כותבת "הפריט לא נמצא".
                </p>
              </div>

              {/* How to publish to Google Play */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                <h5 className="font-bold text-white text-xs flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span>איך מעלים לחנות Google Play ב-2 שלבים:</span>
                </h5>
                <ol className="text-xs text-slate-300 space-y-2 leading-relaxed">
                  <li>
                    <strong>1. הורידו את חבילת הפרויקט המוכנה:</strong>
                    <div className="pt-2">
                      <a
                        href="/api/android/download-project"
                        download="yemot-smart-android-googleplay.zip"
                        className="py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs inline-flex items-center gap-2 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>הורד פרויקט אנדרואיד מלא לחנות גוגל פליי (ZIP)</span>
                      </a>
                    </div>
                  </li>
                  <li className="pt-1">
                    <strong>2. העלו ל-Google Play Console:</strong>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      פתחו את הפרויקט ב-Android Studio, לחצו Build Signed Bundle, והעלו את הקובץ לחשבון המפתח שלכם ב-Google Play.
                    </p>
                  </li>
                </ol>
              </div>

              {/* Online APK Generator via PWABuilder */}
              <div className="p-4 bg-indigo-950/40 border border-indigo-500/30 rounded-2xl space-y-2.5">
                <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>רוצים קובץ APK ישיר להתקנה בלחיצה אחת?</span>
                </div>
                <p className="text-slate-400 text-xs leading-relaxed">
                  ניתן להשתמש בכלי הרשמי של מיקרוסופט וגוגל (PWABuilder) שמייצר קובץ APK חתום ישירות מהכתובת:
                </p>
                <a
                  href={`https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(currentUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <span>פתח את PWABuilder ליצירת קובץ APK ישיר</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            {isStandalone ? 'פועל במצב אפליקציה מלא' : 'גרסה מותאמת לכל סמארטפון'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            סגור
          </button>
        </div>

      </div>
    </div>
  );
};


