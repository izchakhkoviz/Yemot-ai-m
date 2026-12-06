import React, { useState } from 'react';
import { 
  FileText, 
  Copy, 
  Check, 
  Server, 
  PhoneCall, 
  Code2, 
  ShieldCheck, 
  Terminal, 
  HelpCircle,
  ExternalLink,
  Cpu,
  Layers,
  Key,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { SystemData } from '../../types';
import { DEFAULT_WORKER_URL } from '../../constants';

interface SmartExtensionInfoTabProps {
  system: SystemData;
}

export const SmartExtensionInfoTab: React.FC<SmartExtensionInfoTabProps> = ({
  system,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanBase = (system.workerUrl || DEFAULT_WORKER_URL).replace(/\/+$/, '');
  const sys = system.sys;
  const pw = system.pw || 'סיסמה';
  const apiKey = system.apiKey;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const buildApiLink = (endpoint: string) => {
    return apiKey
      ? `${cleanBase}/${endpoint}/${sys}/${pw}/${apiKey}`
      : `${cleanBase}/${endpoint}/${sys}/${pw}`;
  };

  const buildExtIni = (endpoint: string, title: string) => {
    return `# ${title}
type=api
api_link=${buildApiLink(endpoint)}
api_wait_answer_music_on_hold=yes
`;
  };

  const recApiLink = buildApiLink('rec');
  const adminApiLink = buildApiLink('admin');
  const recExtIni = buildExtIni('rec', 'שלוחת הקלטה חכמה');
  const adminExtIni = buildExtIni('admin', 'שלוחת ניהול סינון טלפונית');

  return (
    <div className="space-y-6 text-right">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xl font-bold text-white">פרטי השלוחה החכמה בקיצור</h2>
          </div>
          
          <div className="flex items-center gap-2">
            {apiKey ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
                <Key className="w-3.5 h-3.5" />
                <span>מופעל עם מפתח API אישי למערכת</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>מאומת באמצעות סיסמה בלבד (ללא מפתח)</span>
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
          כאן מרוכזים כל פרטי החיבור של השלוחה החכמה למערכת ימות המשיח מספר <strong className="text-slate-200 font-mono">{sys}</strong>.
          ההגדרות כוללות את כתובת ה-Worker של המערכת ואת כל פרמטרי ה-Music on Hold הנחוצים לקובץ <code className="text-indigo-300 font-mono">ext.ini</code>.
        </p>

        {/* System & Worker Info Tag */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
          <div>
            <span className="text-slate-500 font-sans ml-1">שרת Worker:</span>
            <span className="text-indigo-300">{cleanBase}</span>
          </div>
          {apiKey && (
            <div className="max-w-md truncate">
              <span className="text-slate-500 font-sans ml-1">מפתח API:</span>
              <span className="text-amber-300">{apiKey}</span>
            </div>
          )}
        </div>
      </div>

      {/* API Endpoints Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Recording Extension API Link */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              שלוחת הקלטה {system.s.rec && system.s.rec !== '0' ? `(שלוחה ${system.s.rec})` : '(טרם הוגדרה)'}
            </span>
            <span className="text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full font-mono">
              /rec/
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            הקוד המדויק להדבקה בקובץ <code className="text-indigo-300 font-mono">ext.ini</code> בשלוחת ההקלטה:
          </p>

          <div className="relative bg-slate-950 p-3 rounded-xl border border-slate-800/80 font-mono text-xs text-emerald-400 text-left whitespace-pre overflow-x-auto" dir="ltr">
            {recExtIni}
            <button
              onClick={() => copyToClipboard(recExtIni, 'rec-ini')}
              className="absolute right-2 top-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-sans flex items-center gap-1 transition-colors border border-slate-700"
            >
              {copiedKey === 'rec-ini' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedKey === 'rec-ini' ? 'הועתק!' : 'העתק ext.ini'}</span>
            </button>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block mb-1">כתובת ה-api_link בלבד:</span>
            <div className="relative bg-slate-950/70 border border-slate-800/80 rounded-lg p-2 font-mono text-[11px] text-indigo-300 break-all pl-14 text-left" dir="ltr">
              {recApiLink}
              <button
                onClick={() => copyToClipboard(recApiLink, 'rec-link')}
                className="absolute right-1.5 top-1.5 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-sans flex items-center gap-1 transition-colors"
              >
                {copiedKey === 'rec-link' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                <span>העתק</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Management Extension API Link */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              שלוחת ניהול סינון טלפונית {system.s.adm && system.s.adm !== '0' ? `(שלוחה ${system.s.adm})` : '(טרם הוגדרה)'}
            </span>
            <span className="text-[10px] bg-purple-500/15 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-mono">
              /admin/
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            הקוד המדויק להדבקה בקובץ <code className="text-purple-300 font-mono">ext.ini</code> בשלוחת ניהול הסינון:
          </p>

          <div className="relative bg-slate-950 p-3 rounded-xl border border-slate-800/80 font-mono text-xs text-emerald-400 text-left whitespace-pre overflow-x-auto" dir="ltr">
            {adminExtIni}
            <button
              onClick={() => copyToClipboard(adminExtIni, 'adm-ini')}
              className="absolute right-2 top-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-sans flex items-center gap-1 transition-colors border border-slate-700"
            >
              {copiedKey === 'adm-ini' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedKey === 'adm-ini' ? 'הועתק!' : 'העתק ext.ini'}</span>
            </button>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block mb-1">כתובת ה-api_link בלבד:</span>
            <div className="relative bg-slate-950/70 border border-slate-800/80 rounded-lg p-2 font-mono text-[11px] text-purple-300 break-all pl-14 text-left" dir="ltr">
              {adminApiLink}
              <button
                onClick={() => copyToClipboard(adminApiLink, 'adm-link')}
                className="absolute right-1.5 top-1.5 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-sans flex items-center gap-1 transition-colors"
              >
                {copiedKey === 'adm-link' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                <span>העתק</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Target Extensions Summary */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-400" />
          <h3 className="text-xs font-bold text-white">סטטוס שלוחות היעד במערכת</h3>
        </div>
        <p className="text-[11px] text-slate-400">
          שלוחות אלו מוגדרות כשלוחות השמעה (playfile) בימות המשיח, אליהן מועברים הקבצים שאושרו או הועברו לביקורת. אם שלוחה מוגדרת כ-<strong>0</strong>, היא אינה פעילה ולא תותקן.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת השמעה ראשית (אושר)</span>
            <span className="text-sm font-mono font-bold text-emerald-400">
              {system.s.tgtOk === '0' || !system.s.tgtOk ? '0 (לא מוגדרת)' : `שלוחה ${system.s.tgtOk}`}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת המתנה לאישור</span>
            <span className="text-sm font-mono font-bold text-amber-400">
              {system.s.tgtPend === '0' || !system.s.tgtPend ? '0 (לא מוגדרת)' : `שלוחה ${system.s.tgtPend}`}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת ארכיון הודעות שאושרו</span>
            <span className="text-sm font-mono font-bold text-cyan-400">
              {system.s.arcOk === '0' || !system.s.arcOk ? '0 (לא מוגדרת)' : `שלוחה ${system.s.arcOk}`}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת ארכיון הודעות שנפסלו</span>
            <span className="text-sm font-mono font-bold text-rose-400">
              {system.s.arcNo === '0' || !system.s.arcNo ? '0 (לא מוגדרת)' : `שלוחה ${system.s.arcNo}`}
            </span>
          </div>
        </div>
      </div>

      {/* Phone Menu Keypad Guide */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-indigo-400" />
          <h3 className="text-sm font-bold text-white">מקשי הטלפון בשלוחת ניהול הסינון (שלוחה {system.s.adm && system.s.adm !== '0' ? system.s.adm : '8'})</h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          כשאתה מתקשר לשלוחת הניהול הטלפונית במערכת, אלו המקשים הזמינים בתפריט הקולי:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">1</span>
            <span className="font-semibold text-white block">שמיעת הכללים</span>
            <span className="text-[11px] text-slate-400">הקראת רשימת הכללים</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">2</span>
            <span className="font-semibold text-white block">הקלטת כלל חדש</span>
            <span className="text-[11px] text-slate-400">אמירת הוראה חופשית</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">3</span>
            <span className="font-semibold text-white block">מחיקת כלל</span>
            <span className="text-[11px] text-slate-400">הקשת מספר כלל למחיקה</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">4</span>
            <span className="font-semibold text-white block">שינוי כלל</span>
            <span className="text-[11px] text-slate-400">הקלטת נוסח חדש לכלל</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">7</span>
            <span className="font-semibold text-white block">הסבר מפורט</span>
            <span className="text-[11px] text-slate-400">הסבר ה-AI על כלל ספציפי</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">8</span>
            <span className="font-semibold text-white block">סיכום הסינון</span>
            <span className="text-[11px] text-slate-400">השמעת סיכום כולל של הקו</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">5</span>
            <span className="font-semibold text-white block">איפוס הגדרות</span>
            <span className="text-[11px] text-slate-400">איפוס כל הכללים</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold flex items-center justify-center mb-1">9</span>
            <span className="font-semibold text-white block">יציאה וסיום</span>
            <span className="text-[11px] text-slate-400">ניתוק השיחה</span>
          </div>
        </div>
      </div>

    </div>
  );
};


