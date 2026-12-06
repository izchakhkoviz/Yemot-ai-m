import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Plus, 
  Trash2, 
  Edit3, 
  Sparkles, 
  TestTube, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Bell, 
  HelpCircle,
  FileCheck,
  RotateCcw,
  ListFilter,
  Check,
  Send,
  Inbox,
  ArrowRight,
  Volume2,
  Play,
  Square,
  Phone,
  LayoutList,
  Columns,
  Loader2,
  AlertCircle,
  Save
} from 'lucide-react';
import { FilterRule, RuleKind, SimulationResult, RejectedItem, SystemData } from '../../types';

interface FilterRulesTabProps {
  system: SystemData;
  rules: FilterRule[];
  rejectedItems: RejectedItem[];
  onAddRule: (rule: FilterRule) => void;
  onUpdateRule: (index: number, rule: FilterRule) => void;
  onDeleteRule: (index: number) => void;
  onResetRules: () => void;
  onApproveRejected: (item: RejectedItem) => Promise<boolean>;
  onDeleteRejected: (item: RejectedItem) => Promise<boolean>;
  onSave: () => void;
  isSaving: boolean;
}

const KIND_CONFIG: Record<RuleKind, { label: string; badgeClass: string; desc: string; icon: any }> = {
  topic: {
    label: 'נושא הקו',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    desc: 'מגדיר במה הקו עוסק. הודעות שאינן קשורות לנושא זה ייפסלו אוטומטית (אלא אם יש היתר).',
    icon: ListFilter
  },
  block: {
    label: 'איסור וחסימה',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    desc: 'תוכן שאסור לפרסם בשום אופן (כגון: לשון הרע, פוליטיקה, שמות אנשים, מספרי טלפון). תמיד פוסל!',
    icon: ShieldAlert
  },
  allow: {
    label: 'היתר מיוחד',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    desc: 'היתר מפורש לנושא ספציפי (למשל: זמני תפילות). אינו עוקף כלל חסימה!',
    icon: CheckCircle2
  },
  notify: {
    label: 'צינתוק / התראה',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    desc: 'שליחת צלצול (צינתוק) לרשימת תפוצה של מנהלים כאשר מתפרסמת הודעה העונה לתנאי.',
    icon: Bell
  }
};

export const FilterRulesTab: React.FC<FilterRulesTabProps> = ({
  system,
  rules,
  rejectedItems,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onResetRules,
  onApproveRejected,
  onDeleteRejected,
  onSave,
  isSaving,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'rules' | 'ai-add' | 'simulate' | 'rejected'>('rules');
  const [filterFilterKind, setFilterFilterKind] = useState<RuleKind | 'all'>('all');
  const [viewMode, setViewMode] = useState<'detailed' | 'compact'>('detailed');
  const [playingRuleId, setPlayingRuleId] = useState<string | null>(null);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);

  const handlePlayRuleSpeech = (ruleId: string, textToSpeak: string) => {
    if (playingRuleId === ruleId && currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
      setPlayingRuleId(null);
      return;
    }

    if (currentAudio) {
      currentAudio.pause();
    }

    const audio = new Audio(`/api/voice-preview?mode=edge&voiceId=he-IL-AvriNeural&text=${encodeURIComponent(textToSpeak)}`);
    audio.play().catch(console.error);
    setCurrentAudio(audio);
    setPlayingRuleId(ruleId);

    audio.onended = () => {
      setPlayingRuleId(null);
      setCurrentAudio(null);
    };
    audio.onerror = () => {
      setPlayingRuleId(null);
      setCurrentAudio(null);
    };
  };

  // AI Rule generation state
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiParsedRules, setAiParsedRules] = useState<FilterRule[]>([]);

  // Manual rule modal / form
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [manualKind, setManualKind] = useState<RuleKind>('block');
  const [manualText, setManualText] = useState('');
  const [manualDetail, setManualDetail] = useState('');
  const [manualList, setManualList] = useState('1');
  const [manualWhen, setManualWhen] = useState('');
  const [showManualModal, setShowManualModal] = useState(false);

  // Simulation state
  const [simulationText, setSimulationText] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  // Action processing state
  const [processingRejId, setProcessingRejId] = useState<string | null>(null);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [deleteRejItem, setDeleteRejItem] = useState<any | null>(null);
  const [aiParseError, setAiParseError] = useState<string | null>(null);
  const [aiParseSuccess, setAiParseSuccess] = useState<string | null>(null);

  // 1. Handle AI Parse
  const handleAiParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;

    setIsAiParsing(true);
    setAiParsedRules([]);
    setAiParseError(null);
    setAiParseSuccess(null);
    try {
      const res = await fetch('/api/ai/parse-rule', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ 
          prompt: aiPrompt,
          sys: system?.sys,
          apiKey: system?.apiKey
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.rules) && data.rules.length > 0) {
        setAiParsedRules(data.rules.map((r: any, idx: number) => ({
          id: `ai-${Date.now()}-${idx}`,
          k: r.kind || 'block',
          t: r.text || '',
          d: r.detail || '',
          l: r.list,
          w: r.when,
        })));
        setAiParseSuccess(`אותרו בהצלחה ${data.rules.length} כללי סינון על ידי מודל הבינה המלאכותית!`);
      } else {
        setAiParseError(data.error || 'לא זוהו כללים מוגדרים. נסה לנסח שוב את ההוראה.');
      }
    } catch (err: any) {
      console.error(err);
      setAiParseError('שגיאה בתקשורת עם שירות ה-AI: ' + (err?.message || 'שגיאת רשת'));
    } finally {
      setIsAiParsing(false);
    }
  };

  const handleApplyAiRule = (rule: FilterRule) => {
    if (rules.length >= 40) {
      setLimitNotice('ניתן להגדיר עד 40 כללי סינון לכל היותר');
      return;
    }
    onAddRule(rule);
    setAiParsedRules((prev) => prev.filter((r) => r !== rule));
    setAiParseSuccess(`כלל הסינון נוסף בהצלחה לרשימת הכללים הפעילים!`);
    setTimeout(() => setAiParseSuccess(null), 4000);
  };

  const handleApplyAllAiRules = (andSave = false) => {
    if (rules.length + aiParsedRules.length > 40) {
      setLimitNotice('ניתן להגדיר עד 40 כללי סינון לכל היותר');
      return;
    }
    aiParsedRules.forEach((rule) => {
      onAddRule(rule);
    });
    const count = aiParsedRules.length;
    setAiParsedRules([]);
    setAiParseSuccess(`נוספו בהצלחה ${count} כללים לרשימת הכללים הפעילים!`);
    if (andSave) {
      setTimeout(() => onSave(), 150);
    }
  };

  // 2. Handle Manual Rule Save
  const handleSaveManualRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;

    const newRule: FilterRule = {
      id: editingIndex !== null ? rules[editingIndex]?.id || String(Date.now()) : String(Date.now()),
      k: manualKind,
      t: manualText.trim(),
      d: manualDetail.trim() || undefined,
      l: manualKind === 'notify' ? manualList.trim() || '1' : undefined,
      w: manualKind === 'notify' ? manualWhen.trim() || 'all' : undefined,
    };

    if (editingIndex !== null) {
      onUpdateRule(editingIndex, newRule);
    } else {
      if (rules.length >= 40) {
        setLimitNotice('ניתן להגדיר עד 40 כללי סינון לכל היותר');
        return;
      }
      onAddRule(newRule);
    }

    setShowManualModal(false);
    setEditingIndex(null);
    setManualText('');
    setManualDetail('');
  };

  const handleOpenEdit = (index: number) => {
    const r = rules[index];
    if (!r) return;
    setEditingIndex(index);
    setManualKind(r.k);
    setManualText(r.t);
    setManualDetail(r.d || '');
    setManualList(r.l || '1');
    setManualWhen(r.w || '');
    setShowManualModal(true);
  };

  const handleOpenCreate = () => {
    setEditingIndex(null);
    setManualKind('block');
    setManualText('');
    setManualDetail('');
    setManualList('1');
    setManualWhen('');
    setShowManualModal(true);
  };

  // 3. Handle Message Simulation
  const handleSimulateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulationText.trim()) return;

    setIsSimulating(true);
    setSimResult(null);
    setSimError(null);
    try {
      const res = await fetch('/api/ai/simulate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messageText: simulationText,
          rules,
          sys: system?.sys,
          apiKey: system?.apiKey,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setSimResult(data.result);
      } else {
        setSimError(data.error || 'בדיקת ההודעה בסימולטור נכשלה.');
      }
    } catch (err: any) {
      console.error(err);
      setSimError('שגיאה בתקשורת עם השרת: ' + (err?.message || 'שגיאת רשת'));
    } finally {
      setIsSimulating(false);
    }
  };

  const filteredRules = filterFilterKind === 'all'
    ? rules
    : rules.filter((r) => r.k === filterFilterKind);

  return (
    <div className="space-y-6 text-right">
      
      {/* Top Banner */}
      <div className="glass-card border border-amber-500/20 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-gold-gradient">שלוחת הגדרות הסינון (AI וכללים)</h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            נהל את כללי הסינון של המערכת שלך (נושא הקו, חסימות והיתרים).
            כל הודעה מוקלטת מנותחת בזמן אמת על ידי מודל שפה, ותאושר או תיפסל לפי הכללים המוגדרים כאן.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-glow text-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>הוסף כלל סינון</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveSubTab('rules')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition-all shrink-0 cursor-pointer ${
            activeSubTab === 'rules'
              ? 'btn-glow font-extrabold'
              : 'glass-subcard text-slate-400 hover:text-amber-200 font-semibold'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>כללי סינון פעילים (<span className="tabular-nums">{rules.length}/40</span>)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('ai-add')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition-all shrink-0 cursor-pointer ${
            activeSubTab === 'ai-add'
              ? 'btn-glow font-extrabold'
              : 'glass-subcard text-slate-400 hover:text-amber-200 font-semibold'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${activeSubTab === 'ai-add' ? '' : 'text-amber-400'}`} />
          <span>הוספת כלל חכם בעברית חופשית (AI)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('simulate')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition-all shrink-0 cursor-pointer ${
            activeSubTab === 'simulate'
              ? 'btn-glow font-extrabold'
              : 'glass-subcard text-slate-400 hover:text-amber-200 font-semibold'
          }`}
        >
          <TestTube className={`w-3.5 h-3.5 ${activeSubTab === 'simulate' ? '' : 'text-cyan-400'}`} />
          <span>סימולטור בדיקת הודעה חיה</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rejected')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition-all shrink-0 cursor-pointer ${
            activeSubTab === 'rejected'
              ? 'btn-glow font-extrabold'
              : 'glass-subcard text-slate-400 hover:text-amber-200 font-semibold'
          }`}
        >
          <Inbox className={`w-3.5 h-3.5 ${activeSubTab === 'rejected' ? '' : 'text-rose-400'}`} />
          <span>הודעות שנפסלו / ממתינות (<span className="tabular-nums">{rejectedItems.length}</span>)</span>
        </button>
      </div>

      {/* 1. Sub-Tab: Active Rules */}
      {activeSubTab === 'rules' && (
        <div className="space-y-4">
          
          {/* Filters & Actions bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 glass-subcard p-3.5 rounded-2xl text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto no-scrollbar">
              <span className="text-slate-400 ml-1 shrink-0">סינון לפי סוג:</span>
              <button
                onClick={() => setFilterFilterKind('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${filterFilterKind === 'all' ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40 font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                הכל ({rules.length})
              </button>
              <button
                onClick={() => setFilterFilterKind('topic')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${filterFilterKind === 'topic' ? 'bg-blue-500/20 text-blue-200 border border-blue-500/40 font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                נושא ({rules.filter(r => r.k === 'topic').length})
              </button>
              <button
                onClick={() => setFilterFilterKind('block')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${filterFilterKind === 'block' ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                איסור ({rules.filter(r => r.k === 'block').length})
              </button>
              <button
                onClick={() => setFilterFilterKind('allow')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${filterFilterKind === 'allow' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                היתר ({rules.filter(r => r.k === 'allow').length})
              </button>
              <button
                onClick={() => setFilterFilterKind('notify')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${filterFilterKind === 'notify' ? 'bg-purple-500/20 text-purple-200 border border-purple-500/40 font-bold' : 'text-slate-400 hover:text-white'}`}
              >
                צינתוק ({rules.filter(r => r.k === 'notify').length})
              </button>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {/* View Mode Toggle: Detailed Telephony View vs Compact */}
              <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('detailed')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'detailed'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/35 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="תצוגה מפורטת ומורחבת כמו בפלטפורמה הקולית בטלפון"
                >
                  <Columns className="w-3.5 h-3.5" />
                  <span>פירוט מלא (כמו בטלפון)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('compact')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'compact'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/35 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="תצוגה מקוצרת"
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span>מקוצר</span>
                </button>
              </div>

              {rules.length > 0 && (
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer text-xs px-2 py-1 rounded-lg hover:bg-rose-500/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>איפוס</span>
                </button>
              )}
            </div>
          </div>

          {/* Rules List */}
          {filteredRules.length === 0 ? (
            <div className="glass-subcard border border-dashed border-amber-500/25 rounded-2xl p-12 text-center">
              <ShieldAlert className="w-12 h-12 text-amber-400/50 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-white mb-1">אין כללי סינון פעילים</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
                כאשר אין כללים, כל הודעה מוקלטת תאושר ותפורסם כברירת מחדל.
                הוסף כללים ידנית או בעזרת הבינה המלאכותית.
              </p>
              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 btn-glow rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>הוסף כלל ראשון</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredRules.map((rule, idx) => {
                const originalIndex = rules.indexOf(rule);
                const conf = KIND_CONFIG[rule.k] || KIND_CONFIG.block;
                const isPlayingThis = playingRuleId === (rule.id || String(originalIndex));

                // Text that the telephone extension actually reads out
                const spokenText = rule.spokenText || `הגדרה מספר ${originalIndex + 1}. ${conf.label}. ${rule.t}. פירוט: ${rule.d || ''}`;
                const decisionRule = rule.decisionRule || (
                  rule.k === 'topic' 
                    ? 'בדיקת שייכות לנושא: הודעה שלא קשורה לנושא הקו תיפסל, אלא אם קיים כלל היתר מפורש.'
                    : rule.k === 'block'
                    ? 'איסור מוחלט: גובר תמיד על כל היתר. כל אזכור או תוכן התואם לאיסור זה פוסל את ההודעה אוטומטית.'
                    : rule.k === 'allow'
                    ? 'היתר חריג: מאפשר פרסום תוכן זה גם אם אינו נושא הקו הרגיל (אך איסור מפורש תמיד גובר עליו).'
                    : `התרעה וצינתוק: הפעלת רשימת תפוצה ${rule.l || '1'} באופן אוטומטי באישור הודעה.`
                );

                if (viewMode === 'compact') {
                  return (
                    <div
                      key={rule.id || idx}
                      className="glass-card glass-card-hover rounded-2xl p-4 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 font-bold text-xs shrink-0 mt-0.5 tabular-nums">
                          {originalIndex + 1}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${conf.badgeClass}`}>
                              {conf.label}
                            </span>
                            <span className="text-sm font-bold text-white truncate">{rule.t}</span>
                          </div>
                          {rule.d && <p className="text-xs text-slate-400 truncate">{rule.d}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                        <button
                          type="button"
                          onClick={() => handlePlayRuleSpeech(rule.id || String(originalIndex), spokenText)}
                          className={`p-2 rounded-xl text-xs font-semibold border flex items-center gap-1 transition-all cursor-pointer ${
                            isPlayingThis
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : 'bg-white/5 text-slate-300 hover:text-amber-200 border-white/10 hover:border-amber-500/30'
                          }`}
                          title="האזן להקראת הכלל בטלפון"
                        >
                          {isPlayingThis ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                        </button>
                        <button
                          onClick={() => handleOpenEdit(originalIndex)}
                          className="p-2 text-slate-400 hover:text-amber-200 bg-white/5 border border-white/10 rounded-xl transition-colors text-xs cursor-pointer"
                          title="ערוך כלל"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteRule(originalIndex)}
                          className="p-2 text-slate-400 hover:text-rose-400 bg-white/5 border border-white/10 hover:border-rose-500/30 rounded-xl transition-colors text-xs cursor-pointer"
                          title="מחק כלל"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                // Detailed Telephony Voice View (תצוגה מפורטת כמו בפלטפורמה הקולית)
                return (
                  <div
                    key={rule.id || idx}
                    className="glass-card glass-card-hover rounded-2xl p-5 transition-all space-y-4"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-300 font-bold text-xs shrink-0 tabular-nums">
                          #{originalIndex + 1}
                        </div>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border shadow-sm ${conf.badgeClass}`}>
                          {conf.label}
                        </span>
                        <h4 className="text-sm font-bold text-white">{rule.t}</h4>
                        
                        {rule.source === 'phone' && (
                          <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            <span>הוגדר בשלוחה הקולית בקו</span>
                          </span>
                        )}

                        {rule.k === 'notify' && (
                          <span className="text-[10px] bg-purple-500/15 text-purple-300 px-2.5 py-0.5 rounded-lg border border-purple-500/30 font-semibold">
                            רשימת צינתוק: {rule.l || '1'} {rule.w ? `• תנאי: ${rule.w}` : ''}
                          </span>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {/* Play spoken audio button */}
                        <button
                          type="button"
                          onClick={() => handlePlayRuleSpeech(rule.id || String(originalIndex), spokenText)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                            isPlayingThis
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-500/35'
                          }`}
                          title="האזן להקראה בדיוק כפי שהיא מושמעת למנהל בקו הטלפון"
                        >
                          {isPlayingThis ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                          <span>{isPlayingThis ? 'עצור שמע' : 'האזן להקראה הטלפונית'}</span>
                        </button>

                        <button
                          onClick={() => handleOpenEdit(originalIndex)}
                          className="p-2 text-slate-400 hover:text-amber-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          title="ערוך כלל"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">ערוך</span>
                        </button>

                        <button
                          onClick={() => onDeleteRule(originalIndex)}
                          className="p-2 text-slate-400 hover:text-rose-400 bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 rounded-xl transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          title="מחק כלל"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">מחק</span>
                        </button>
                      </div>
                    </div>

                    {/* Detailed Voice Platform Breakdown */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      
                      {/* Box 1: Spoken text on phone */}
                      <div className="p-3.5 rounded-xl glass-subcard space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-slate-300">
                          <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>נוסח ההקראה המלא במענה הטלפוני:</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed bg-black/50 p-2.5 rounded-lg border border-white/10 font-sans">
                          &quot;{spokenText}&quot;
                        </p>
                      </div>

                      {/* Box 2: AI Moderation Policy */}
                      <div className="p-3.5 rounded-xl glass-subcard space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-slate-300">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                          <span>מדיניות והחלטת מודל הבינה המלאכותית:</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed bg-black/50 p-2.5 rounded-lg border border-white/10">
                          {decisionRule}
                        </p>
                        {rule.d && (
                          <div className="text-[11px] text-slate-400 pt-1">
                            <strong>הנחיה פרטנית:</strong> {rule.d}
                          </div>
                        )}
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* 2. Sub-Tab: AI Natural Language Add */}
      {activeSubTab === 'ai-add' && (
        <div className="glass-card border border-amber-500/20 rounded-2xl p-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-gold-gradient">הוספת כללי סינון בעברית חופשית (AI)</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              כתוב בדיוק כמו שהיית אומר בטלפון לשלוחת הניהול של השלוחה החכמה.
              הבינה המלאכותית תפענח את הבקשה שלך ותמיר אותה לכללי סינון מובנים (נושא הקו, איסור, היתר או צינתוק).
            </p>
          </div>

          <form onSubmit={handleAiParse} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                תאר את ההוראה בעברית:
              </label>
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="למשל: אני רוצה לאסור לחלוטין כל דיבור על פוליטיקה או בחירות, אבל מותר להודיע על שעות תפילה בבית הכנסת, וכשמישהו מודיע על לוויה דחופה שיישלח צינתוק לרשימה 1"
                className="w-full glass-input rounded-xl p-3.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors leading-relaxed"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="submit"
                disabled={isAiParsing || !aiPrompt.trim()}
                className="px-5 py-2.5 btn-glow disabled:opacity-50 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                {isAiParsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>מפענח ומנתח הוראה ב-AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>נתח והמר לכללי סינון</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Feedback messages */}
          {aiParseSuccess && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2 font-medium animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{aiParseSuccess}</span>
            </div>
          )}

          {aiParseError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2 font-medium animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{aiParseError}</span>
            </div>
          )}

          {/* AI Results */}
          {aiParsedRules.length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <h4 className="text-xs font-bold text-slate-200">
                  אותרו <span className="tabular-nums text-amber-300">{aiParsedRules.length}</span> כללים מהוראתך:
                </h4>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleApplyAllAiRules(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>הוסף את כל {aiParsedRules.length} הכללים לרשימה</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyAllAiRules(true)}
                    disabled={isSaving}
                    className="px-3.5 py-1.5 rounded-xl btn-glow text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>הוסף ושמור מיידית בימות המשיח</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {aiParsedRules.map((rule, i) => {
                  const conf = KIND_CONFIG[rule.k] || KIND_CONFIG.block;

                  return (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl glass-subcard flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${conf.badgeClass}`}>
                            {conf.label}
                          </span>
                          <span className="text-xs font-bold text-white">{rule.t}</span>
                        </div>
                        {rule.d && (
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {rule.d}
                          </p>
                        )}
                        {rule.k === 'notify' && (
                          <span className="text-[10px] text-purple-300 block mt-1">
                            רשימת צינתוק: {rule.l || '1'} | תנאי: {rule.w || 'הכל'}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyAiRule(rule)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>אשר והוסף לרשימה</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Sub-Tab: Live Simulator */}
      {activeSubTab === 'simulate' && (
        <div className="glass-card border border-amber-500/20 rounded-2xl p-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <TestTube className="w-5 h-5 text-cyan-400" />
              <h3 className="text-sm font-bold text-gold-gradient">סימולטור בדיקת הודעה חיה</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              הקלד או הדבק טקסט של הודעה לדוגמה (כפי שתומללה מקול המתקשר) ובדוק כיצד ה-AI יסווג אותה
              לפי <span className="tabular-nums text-amber-300 font-bold">{rules.length}</span> כללי הסינון הפעילים כעת במערכת שלך.
            </p>
          </div>

          <form onSubmit={handleSimulateMessage} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                תוכן ההודעה המוקלטת לבדיקה:
              </label>
              <textarea
                rows={3}
                value={simulationText}
                onChange={(e) => setSimulationText(e.target.value)}
                placeholder="למשל: שלום רב, היום בשעה שש יתקיים שיעור בנושא הלכות שבת בבית המדרש ברחוב ירושלים"
                className="w-full glass-input rounded-xl p-3.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={isSimulating || !simulationText.trim()}
              className="px-5 py-2.5 btn-glow disabled:opacity-50 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              {isSimulating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>מריץ בדיקת סינון מול AI...</span>
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4" />
                  <span>בדוק הודעה בסימולטור</span>
                </>
              )}
            </button>
          </form>

          {/* Simulation Error Card */}
          {simError && (
            <div className="p-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{simError}</span>
            </div>
          )}

          {/* Simulation Output Card */}
          {simResult && (
            <div className={`p-5 rounded-2xl border animate-in fade-in space-y-3 ${
              simResult.approved
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-rose-500/10 border-rose-500/40'
            }`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  {simResult.approved ? (
                    <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center">
                      <XCircle className="w-5 h-5" />
                    </div>
                  )}
                  <span className={`text-base font-bold ${simResult.approved ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {simResult.approved ? 'ההודעה אושרה להשמעה בקו!' : 'ההודעה נפסלה על ידי הסינון!'}
                  </span>
                </div>

                <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border font-mono tabular-nums ${
                  simResult.approved
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}>
                  {simResult.approved ? 'מועברת לשלוחה ' + system.s.tgtOk : 'מועברת לארכיון פסולים ' + system.s.arcNo}
                </span>
              </div>

              {/* Rejection reason spoken to manager */}
              {!simResult.approved && simResult.reason && (
                <div className="bg-black/50 p-3.5 rounded-xl border border-rose-500/30">
                  <span className="text-[11px] font-bold text-rose-300 block mb-1">
                    הסבר הפסילה המושמע למנהל (בקול הסבר הפסילה שנבחר):
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed font-sans">
                    &quot;{simResult.reason}&quot;
                  </p>
                </div>
              )}

              {/* Notify alerts */}
              {simResult.notify && simResult.notify.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-purple-300 bg-purple-500/15 p-2.5 rounded-xl border border-purple-500/30">
                  <Bell className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>
                    מופעל צינתוק התראה למנהל ברשימות מספר: {simResult.notify.join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Sub-Tab: Rejected Items Queue */}
      {activeSubTab === 'rejected' && (
        <div className="space-y-4">
          <div className="glass-subcard p-4 rounded-2xl">
            <h3 className="text-sm font-bold text-white mb-1">הודעות ממתינות לאישור / שנפסלו</h3>
            <p className="text-xs text-slate-400">
              הודעות שסומנו על ידי הסינון החכם ונשמרות בקובץ <code className="text-amber-300 font-mono">smart_rej.tts</code>.
              תוכל לאשר אותן ידנית (ולהעלותן מידית לשלוחת היעד המאושרת <span className="font-mono text-amber-300 tabular-nums">{system.s.tgtOk}</span>) או למחוק אותן.
            </p>
          </div>

          {rejectedItems.length === 0 ? (
            <div className="glass-subcard border border-dashed border-white/15 rounded-2xl p-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
              <p className="text-xs text-slate-300 font-medium">אין כרגע הודעות ממתינות או פסולות במערכת.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rejectedItems.map((item) => (
                <div
                  key={item.id}
                  className="glass-card rounded-2xl p-4.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-rose-300 bg-rose-500/15 px-2.5 py-0.5 rounded-lg border border-rose-500/30">
                        נפסלה על ידי ה-AI
                      </span>
                      {item.callerPhone && (
                        <span className="text-xs text-slate-300 font-mono tabular-nums">
                          מתקשר: {item.callerPhone}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(item.at).toLocaleString('he-IL')}
                    </span>
                  </div>

                  {/* Transcript */}
                  <div className="bg-black/50 p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-slate-400 block mb-0.5">תמלול ההודעה המוקלטת:</span>
                    <p className="text-xs text-slate-100 leading-relaxed font-sans">
                      &quot;{item.x}&quot;
                    </p>
                  </div>

                  {/* Rejection Reason */}
                  {item.rsn && (
                    <div className="text-xs text-rose-300/90 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/25">
                      <strong>סיבת הפסילה:</strong> {item.rsn}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={async () => {
                        setProcessingRejId(item.id);
                        await onApproveRejected(item);
                        setProcessingRejId(null);
                      }}
                      disabled={processingRejId === item.id}
                      className="px-3.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 disabled:opacity-50 text-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{processingRejId === item.id ? 'מעביר...' : `אשר ופרסם לשלוחה ${system.s.tgtOk}`}</span>
                    </button>

                    <button
                      onClick={() => setDeleteRejItem(item)}
                      disabled={processingRejId === item.id}
                      className="px-3 py-1.5 bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 hover:text-rose-300 text-slate-400 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>מחק</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Manual Add / Edit Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="glass-card border border-amber-500/25 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-bold text-gold-gradient text-base">
                {editingIndex !== null ? 'עריכת כלל סינון' : 'הוספת כלל סינון חדש'}
              </h3>
              <button
                onClick={() => setShowManualModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveManualRule} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  סוג הכלל:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['topic', 'block', 'allow', 'notify'] as RuleKind[]).map((k) => {
                    const c = KIND_CONFIG[k];
                    return (
                      <button
                        type="button"
                        key={k}
                        onClick={() => setManualKind(k)}
                        className={`p-2 rounded-xl text-xs font-semibold border transition-all text-center cursor-pointer ${
                          manualKind === k
                            ? `${c.badgeClass} border-current shadow-sm`
                            : 'glass-subcard text-slate-400 hover:text-white'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-slate-400 mt-1.5 block">
                  {KIND_CONFIG[manualKind]?.desc}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  הוראת הכלל (משפט קצר וברור):
                </label>
                <input
                  type="text"
                  required
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="לדוגמה: איסור מוחלט על לשון הרע ופוליטיקה"
                  className="w-full glass-input rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  פירוט נוסף והסבר (אופציונלי):
                </label>
                <textarea
                  rows={2}
                  value={manualDetail}
                  onChange={(e) => setManualDetail(e.target.value)}
                  placeholder="הסבר ל-AI כיצד לאכוף כלל זה עם דוגמה קצרה..."
                  className="w-full glass-input rounded-xl p-3 text-xs text-slate-100 focus:outline-none"
                />
              </div>

              {manualKind === 'notify' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      רשימת צינתוק (מספר או שם):
                    </label>
                    <input
                      type="text"
                      value={manualList}
                      onChange={(e) => setManualList(e.target.value)}
                      placeholder="1"
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none text-center font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      תנאי צינתוק:
                    </label>
                    <input
                      type="text"
                      value={manualWhen}
                      onChange={(e) => setManualWhen(e.target.value)}
                      placeholder="הודעה דחופה (או ריק לכל הודעה)"
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl text-xs bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 btn-glow rounded-xl text-xs cursor-pointer"
                >
                  {editingIndex !== null ? 'שמור שינויים' : 'הוסף כלל'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Rules Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="glass-card border border-rose-500/30 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-right">
            <div className="flex items-center gap-2 text-rose-400">
              <RotateCcw className="w-5 h-5" />
              <h3 className="font-bold text-white text-base">איפוס ומחיקת כל כללי הסינון</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              האם אתה בטוח שברצונך לאפס ולמחוק את כל <span className="font-mono font-bold tabular-nums">{rules.length}</span> כללי הסינון במערכת <span className="font-mono text-amber-300 tabular-nums">{system.sys}</span>? פעולה זו אינה ניתנת לביטול.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetRules();
                  setShowResetConfirm(false);
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                כן, אפס את כל הכללים
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Rejected Item Confirmation Modal */}
      {deleteRejItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="glass-card border border-rose-500/30 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-right">
            <div className="flex items-center gap-2 text-rose-400">
              <Trash2 className="w-5 h-5" />
              <h3 className="font-bold text-white text-base">מחיקת הודעה שנפסלה</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              האם למחוק לצמיתות את ההודעה שנפסלה?
            </p>
            <div className="p-3 bg-black/50 rounded-xl border border-white/10 text-xs text-slate-400 font-mono" dir="ltr">
              {deleteRejItem.f}
            </div>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setDeleteRejItem(null)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteRejItem;
                  setDeleteRejItem(null);
                  setProcessingRejId(target.id);
                  await onDeleteRejected(target);
                  setProcessingRejId(null);
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                מחק לצמיתות
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Limit Notice Toast */}
      {limitNotice && (
        <div className="fixed bottom-6 left-6 z-50 glass-card border border-amber-500/40 text-amber-200 text-xs px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{limitNotice}</span>
          <button
            onClick={() => setLimitNotice(null)}
            className="text-amber-400 hover:text-white p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

    </div>
  );
};


