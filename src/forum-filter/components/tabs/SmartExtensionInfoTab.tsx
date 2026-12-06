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
      <div className="glass-card rounded-3xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-gold-gradient">פרטי שלוחת הסינון החכמה בקיצור</h2>
          </div>
          
          <div className="flex items-center gap-2">
            {apiKey ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
                <Key className="w-3.5 h-3.5" />
                <span>מופעל עם מפתח API אישי למערכת</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>מאומת באמצעות סיסמה בלבד (ללא מפתח)</span>
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
          כאן מרוכזים כל פרטי החיבור של השלוחה החכמה למערכת ימות המשיח מספר <strong className="text-amber-200 font-mono tabular-nums">{sys}</strong>.
          ההגדרות כוללות את כתובת השרת המאוחד ואת פרמטרי ההמתנה הנחוצים לקובץ <code className="text-amber-300 font-mono">ext.ini</code>.
        </p>

        {/* System & Unified Server Info Tag */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
          <div>
            <span className="text-slate-500 font-sans ml-1">כתובת השרת המאוחד:</span>
            <span className="text-amber-300">{cleanBase}</span>
          </div>
          {apiKey && (
            <div className="max-w-md truncate">
              <span className="text-slate-500 font-sans ml-1">מפתח API:</span>
              <span className="text-amber-200">{apiKey}</span>
            </div>
          )}
        </div>
      </div>

      {/* API Endpoints Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Recording Extension API Link */}
        <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              שלוחת הקלטה {system.s.rec && system.s.rec !== '0' ? `(שלוחה ${system.s.rec})` : '(טרם הוגדרה)'}
            </span>
            <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-lg font-mono">
              /rec/
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            הקוד המדויק להדבקה בקובץ <code className="text-amber-300 font-mono">ext.ini</code> בשלוחת ההקלטה:
          </p>

          <div className="relative glass-subcard p-3 rounded-xl font-mono text-xs text-emerald-300 text-left whitespace-pre overflow-x-auto" dir="ltr">
            {recExtIni}
            <button
              onClick={() => copyToClipboard(recExtIni, 'rec-ini')}
              className="absolute right-2 top-2 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[11px] font-sans flex items-center gap-1 transition-colors border border-white/15 cursor-pointer"
            >
              {copiedKey === 'rec-ini' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedKey === 'rec-ini' ? 'הועתק!' : 'העתק ext.ini'}</span>
            </button>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block mb-1">כתובת ה-api_link בלבד:</span>
            <div className="relative glass-subcard rounded-lg p-2 font-mono text-[11px] text-amber-200 break-all pl-14 text-left" dir="ltr">
              {recApiLink}
              <button
                onClick={() => copyToClipboard(recApiLink, 'rec-link')}
                className="absolute right-1.5 top-1.5 px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 text-[10px] font-sans flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedKey === 'rec-link' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                <span>העתק</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Management Extension API Link */}
        <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              שלוחת ניהול סינון טלפונית {system.s.adm && system.s.adm !== '0' ? `(שלוחה ${system.s.adm})` : '(טרם הוגדרה)'}
            </span>
            <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-lg font-mono">
              /admin/
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            הקוד המדויק להדבקה בקובץ <code className="text-amber-300 font-mono">ext.ini</code> בשלוחת ניהול הסינון:
          </p>

          <div className="relative glass-subcard p-3 rounded-xl font-mono text-xs text-emerald-300 text-left whitespace-pre overflow-x-auto" dir="ltr">
            {adminExtIni}
            <button
              onClick={() => copyToClipboard(adminExtIni, 'adm-ini')}
              className="absolute right-2 top-2 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[11px] font-sans flex items-center gap-1 transition-colors border border-white/15 cursor-pointer"
            >
              {copiedKey === 'adm-ini' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedKey === 'adm-ini' ? 'הועתק!' : 'העתק ext.ini'}</span>
            </button>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block mb-1">כתובת ה-api_link בלבד:</span>
            <div className="relative glass-subcard rounded-lg p-2 font-mono text-[11px] text-amber-200 break-all pl-14 text-left" dir="ltr">
              {adminApiLink}
              <button
                onClick={() => copyToClipboard(adminApiLink, 'adm-link')}
                className="absolute right-1.5 top-1.5 px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 text-[10px] font-sans flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedKey === 'adm-link' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                <span>העתק</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Target Extensions Summary */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold text-white">סטטוס שלוחות היעד במערכת</h3>
        </div>
        <p className="text-[11px] text-slate-400">
          שלוחות אלו מוגדרות כשלוחות השמעה (playfile) בימות המשיח, אליהן מועברים הקבצים שאושרו או הועברו לביקורת. אם שלוחה מוגדרת כ-<strong>0</strong>, היא אינה פעילה ולא תותקן.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 glass-subcard rounded-xl">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת השמעה ראשית (אושר)</span>
            <span className="text-sm font-mono font-bold text-emerald-400 tabular-nums">
              {system.s.tgtOk === '0' || !system.s.tgtOk ? '0 (לא מוגדרת)' : `שלוחה ${system.s.tgtOk}`}
            </span>
          </div>

          <div className="p-3 glass-subcard rounded-xl">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת המתנה לאישור</span>
            <span className="text-sm font-mono font-bold text-amber-400 tabular-nums">
              {system.s.tgtPend === '0' || !system.s.tgtPend ? '0 (לא מוגדרת)' : `שלוחה ${system.s.tgtPend}`}
            </span>
          </div>

          <div className="p-3 glass-subcard rounded-xl">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת ארכיון הודעות שאושרו</span>
            <span className="text-sm font-mono font-bold text-amber-200 tabular-nums">
              {system.s.arcOk === '0' || !system.s.arcOk ? '0 (לא מוגדרת)' : `שלוחה ${system.s.arcOk}`}
            </span>
          </div>

          <div className="p-3 glass-subcard rounded-xl">
            <span className="text-[10px] text-slate-500 block mb-0.5">שלוחת ארכיון הודעות שנפסלו</span>
            <span className="text-sm font-mono font-bold text-rose-400 tabular-nums">
              {system.s.arcNo === '0' || !system.s.arcNo ? '0 (לא מוגדרת)' : `שלוחה ${system.s.arcNo}`}
            </span>
          </div>
        </div>
      </div>

      {/* Phone Menu Keypad Guide */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-amber-400" />
          <h3 className="text-sm font-bold text-white">מקשי הטלפון בשלוחת ניהול הסינון (שלוחה {system.s.adm && system.s.adm !== '0' ? system.s.adm : '8'})</h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          כשאתה מתקשר לשלוחת הניהול הטלפונית במערכת, אלו המקשים הזמינים בתפריט הקולי:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            { key: '1', title: 'שמיעת הכללים', desc: 'הקראת רשימת הכללים' },
            { key: '2', title: 'הקלטת כלל חדש', desc: 'אמירת הוראה חופשית' },
            { key: '3', title: 'מחיקת כלל', desc: 'הקשת מספר כלל למחיקה' },
            { key: '4', title: 'שינוי כלל', desc: 'הקלטת נוסח חדש לכלל' },
            { key: '7', title: 'הסבר מפורט', desc: 'הסבר ה-AI על כלל ספציפי' },
            { key: '8', title: 'סיכום הסינון', desc: 'השמעת סיכום כולל של הקו' },
            { key: '5', title: 'איפוס הגדרות', desc: 'איפוס כל הכללים' },
            { key: '9', title: 'יציאה וסיום', desc: 'ניתוק השיחה' },
          ].map((k) => (
            <div key={k.key} className="p-3 rounded-xl glass-subcard">
              <span className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-300 font-bold font-mono tabular-nums flex items-center justify-center mb-1.5">
                {k.key}
              </span>
              <span className="font-semibold text-white block">{k.title}</span>
              <span className="text-[11px] text-slate-400">{k.desc}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};


