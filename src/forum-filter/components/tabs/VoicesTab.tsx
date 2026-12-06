import React, { useState, useEffect } from 'react';
import { 
  Volume2, 
  Mic2, 
  Sparkles, 
  Play, 
  Square, 
  Radio, 
  Check, 
  User, 
  Users, 
  BellRing,
  HelpCircle,
  Sliders,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { SystemVoices, VoiceConfig, VoiceMode, VoiceRole } from '../../types';
import { GEMINI_VOICES, EDGE_VOICES } from '../../constants';

const PROVIDER_INFO: Record<VoiceMode, {
  title: string;
  desc: string;
  badgeClass: string;
  icon: any;
  iconBg: string;
  iconColor: string;
  borderColor: string;
  sampleVoiceId: string;
  sampleText: string;
}> = {
  gemini: {
    title: 'Google Gemini AI Studio HD',
    desc: 'קולות בינה מלאכותית עשירים, רהוטים וטבעיים במיוחד',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    icon: Sparkles,
    iconBg: 'bg-amber-500/15',
    iconColor: 'text-amber-300',
    borderColor: 'border-amber-400/30',
    sampleVoiceId: 'Puck',
    sampleText: 'שלום, זוהי הקראת בינה מלאכותית של גוגל ג\'מיני',
  },
  edge: {
    title: 'Edge Neural (עברית שוטפת)',
    desc: 'קולות עברית טבעיים, מהירים וחינמיים (אברי והילה)',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
    icon: Volume2,
    iconBg: 'bg-sky-500/15',
    iconColor: 'text-sky-300',
    borderColor: 'border-sky-400/30',
    sampleVoiceId: 'he-IL-AvriNeural',
    sampleText: 'שלום, זוהי הקראה טבעית בעברית של אדג\' ניורל',
  },
  yemot: {
    title: 'ימות המשיח / קול מקורי של המתקשר',
    desc: 'בהודעות מתקשרים: השמעת ההקלטה המקורית של המקליט; בתפריטים וסיבות: הקראת המערכת המובנית של ימות המשיח',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: Radio,
    iconBg: 'bg-emerald-500/15',
    iconColor: 'text-emerald-300',
    borderColor: 'border-emerald-500/30',
    sampleVoiceId: 'yemot',
    sampleText: 'הקראת טקסט מובנית של ימות המשיח',
  },
};

interface VoicesTabProps {
  voices: SystemVoices;
  sysMsg: number;
  onChangeVoice: (role: VoiceRole, config: VoiceConfig) => void;
  onChangeSysMsg: (num: number) => void;
  onChangeAllowedEngineMode?: (mode: 'all' | 'gemini_only' | 'edge_only' | 'yemot_only') => void;
  onSave: () => void;
  isSaving: boolean;
}

export const VoicesTab: React.FC<VoicesTabProps> = ({
  voices,
  sysMsg,
  onChangeVoice,
  onChangeSysMsg,
  onChangeAllowedEngineMode,
  onSave,
  isSaving,
}) => {
  const [selectedRole, setSelectedRole] = useState<VoiceRole>('menu');
  const [activeGender, setActiveGender] = useState<'all' | 'male' | 'female'>('all');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [localSysMsg, setLocalSysMsg] = useState<string>(String(sysMsg ?? 1012));

  useEffect(() => {
    setLocalSysMsg(String(sysMsg ?? 1012));
  }, [sysMsg]);

  const currentRoleVoice = voices[selectedRole] || { mode: 'yemot' };

  const currentFallbackOrder: VoiceMode[] = (currentRoleVoice.fallbackOrder && currentRoleVoice.fallbackOrder.length > 0)
    ? currentRoleVoice.fallbackOrder
    : (voices.fallbackOrder && voices.fallbackOrder.length > 0
        ? voices.fallbackOrder
        : ['gemini', 'edge', 'yemot']);

  const handleMoveFallback = (index: number, direction: 'up' | 'down') => {
    const newOrder = [...currentFallbackOrder];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newOrder.length) return;
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    onChangeVoice(selectedRole, {
      ...currentRoleVoice,
      fallbackOrder: newOrder,
    });
  };

  // Audio preview playback using real server-side TTS audio streams (Gemini HD, Edge Neural, Yemot)
  const handlePlayPreview = async (voiceId: string, text: string, mode?: VoiceMode) => {
    if (playingVoiceId === voiceId) {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      }
      setPlayingVoiceId(null);
      setCurrentAudio(null);
      return;
    }

    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }

    setPlayingVoiceId(voiceId);

    const detectedMode = mode || (
      voiceId === 'yemot'
        ? 'yemot'
        : voiceId.includes('Neural') || voiceId.includes('Avri') || voiceId.includes('Hila')
        ? 'edge'
        : 'gemini'
    );

    const audioUrl = `/api/voice-preview?mode=${encodeURIComponent(detectedMode)}&voiceId=${encodeURIComponent(voiceId)}&text=${encodeURIComponent(text)}`;
    const audio = new Audio(audioUrl);
    setCurrentAudio(audio);

    audio.onended = () => {
      setPlayingVoiceId(null);
      setCurrentAudio(null);
    };

    audio.onerror = () => {
      console.warn('Audio preview load error for:', voiceId);
      setPlayingVoiceId(null);
      setCurrentAudio(null);
    };

    try {
      await audio.play();
    } catch (err) {
      console.warn('Audio preview play error:', err);
      setPlayingVoiceId(null);
      setCurrentAudio(null);
    }
  };

  const ROLES = [
    {
      id: 'menu' as const,
      title: 'קול התפריטים וההנחיות',
      desc: 'הקול שיקריא למתקשרים את תפריטי המערכת, ההוראות והודעות הסיום.',
      icon: Radio,
    },
    {
      id: 'msg' as const,
      title: 'קול הודעות המתקשרים',
      desc: 'הקול שבו תוקראנה ההודעות המוקלטות שאושרו ופורסמו למאזינים בקו.',
      icon: Volume2,
    },
    {
      id: 'rsn' as const,
      title: 'קול הסבר סיבת הפסילה',
      desc: 'הקול שיסביר למנהל בטלפון בדיוק מדוע הודעה מסוימת נפסלה על ידי ה-AI.',
      icon: Mic2,
    },
  ];

  return (
    <div className="space-y-6 text-right">
      
      {/* Top Banner */}
      <div className="glass-card rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Volume2 className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-gold-gradient">הגדרת קולות, הקראה והודעות מערכת</h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            בחר את אופי הקול לכל תפקיד במערכת (תפריטים, הודעות מתקשרים והסבר סיבת הפסילה).
            ניתן לבחור בין קולות גוגל מקצועיים (Gemini), קולות חינמיים טבעיים (Edge) או הקראת ימות המשיח — ולסנכרן בטלפון גם מהמענה הקולי AI.
          </p>
        </div>
      </div>

      {/* Role Selector Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {ROLES.map((r) => {
          const Icon = r.icon;
          const isSelected = selectedRole === r.id;
          const config = voices[r.id];
          const modeLabel = config?.mode === 'gemini' 
            ? `גוגל סטודיו (${config.gv})` 
            : config?.mode === 'edge' 
              ? `מיקרוסופט (${config.ev ? 'מותאם' : 'אברי'})` 
              : r.id === 'msg'
                ? 'קול מקורי של המקליט'
                : 'ימות המשיח (ברירת מחדל)';

          return (
            <div
              key={r.id}
              onClick={() => setSelectedRole(r.id)}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                isSelected
                  ? 'glass-card border-amber-400/50 bg-amber-500/[0.08]'
                  : 'glass-subcard hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white">{r.title}</span>
                <div className={`p-1.5 rounded-lg ${isSelected ? 'btn-glow' : 'bg-white/[0.05] text-slate-400'}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
                {r.desc}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                <span className="text-slate-500">קול נוכחי:</span>
                <span className="font-semibold text-amber-300 glass-subcard px-2 py-0.5 rounded-lg">
                  {modeLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Voice Priority & Fallback Order Panel */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        
        {/* Exclusive Voice Engine Policy for this System */}
        <div className="p-4 glass-subcard rounded-2xl space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-white">מדיניות מנוע קול עבור מערכת זו (הגבלה בלעדית):</span>
            </div>
            <span className="text-[10px] text-slate-400">
              מאפשר לקבוע האם המערכת תשתמש אך ורק בקולות גוגל, רק חינמיים או רק ימות
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'all', title: 'הכל מותר (גוגל + חינמי + ימות)', badge: 'משולב ומומלץ', border: 'border-amber-400/50' },
              { id: 'gemini_only', title: 'רק קולות גוגל (Gemini AI בלבד)', badge: 'בלעדי גוגל HD', border: 'border-amber-400/50' },
              { id: 'edge_only', title: 'רק קולות חינמיים (Edge Neural)', badge: 'בלעדי חינמי', border: 'border-sky-400/50' },
              { id: 'yemot_only', title: 'רק הקראת ימות המשיח (TTS)', badge: 'בלעדי ימות', border: 'border-emerald-400/50' },
            ].map((opt) => {
              const currentMode = voices.allowedEngineMode || 'all';
              const isSelected = currentMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAllowedEngineMode?.(opt.id as any)}
                  className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? `bg-amber-500/12 ${opt.border}`
                      : 'glass-subcard opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] text-amber-300 font-semibold">{opt.badge}</span>
                    <input
                      type="radio"
                      name="systemAllowedEngineMode"
                      checked={isSelected}
                      onChange={() => onChangeAllowedEngineMode?.(opt.id as any)}
                      className="accent-amber-500"
                    />
                  </div>
                  <span className="text-xs font-bold text-white leading-tight">{opt.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>סדר עדיפויות ושרשרת גיבוי לקולות (Fallback Priority)</span>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-lg font-bold">
                  פעיל
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                קבע מה עדיף על מה: אם מנוע הקול הראשון אינו זמין, המערכת תעבור מיד לעדיפות הבאה.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {currentFallbackOrder.map((mode, index) => {
            const isFirst = index === 0;
            const isLast = index === currentFallbackOrder.length - 1;
            const info = PROVIDER_INFO[mode];
            const Icon = info.icon;

            return (
              <div
                key={mode}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  isFirst
                    ? 'bg-amber-500/[0.08] border-amber-400/40'
                    : 'glass-subcard'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg glass-subcard text-xs font-mono font-bold text-amber-200 shrink-0 tabular-nums">
                    {index + 1}
                  </div>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${info.iconBg} ${info.iconColor} border ${info.borderColor} shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white">{info.title}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-lg font-semibold border ${info.badgeClass}`}>
                        {index === 0 ? 'עדיפות 1 - מועדף ראשי' : index === 1 ? 'עדיפות 2 - גיבוי ראשון' : 'עדיפות 3 - גיבוי סופי'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-0.5">{info.desc}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePlayPreview(info.sampleVoiceId, info.sampleText, mode)}
                    className="px-2.5 py-1.5 rounded-lg glass-subcard hover:bg-white/[0.08] text-[11px] text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                    title={`השמע דגימה של מנוע ${info.title}`}
                  >
                    <Play className="w-3 h-3 fill-current text-amber-400" />
                    <span>שמע דוגמית</span>
                  </button>

                  <div className="flex items-center gap-1 glass-subcard p-1 rounded-lg">
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMoveFallback(index, 'up')}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition-colors cursor-pointer"
                      title="העלה עדיפות קול זה"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMoveFallback(index, 'down')}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition-colors cursor-pointer"
                      title="הורד עדיפות קול זה"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 glass-subcard rounded-xl text-[11px] text-slate-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong>הגנה רציפה:</strong> המערכת פועלת אוטומטית לפי סדר העדיפויות שנקבע. אם עדיפות 1 אינה זמינה, ההקראה עוברת מיד לקול הגיבוי ללא ניתוק שיחה.
          </span>
        </div>
      </div>

      {/* Voice Providers & Selector Card */}
      <div className="glass-card rounded-3xl p-6 space-y-6">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="text-sm font-bold text-white">
              בחירת קול עבור: <span className="text-amber-400">{ROLES.find(r => r.id === selectedRole)?.title}</span>
            </h3>
            <p className="text-xs text-slate-400">
              בחר ספק ומודל קולי ושמע דגימה חיה.
            </p>
          </div>

          {/* Gender filters */}
          <div className="flex items-center gap-1 glass-subcard p-1 rounded-xl text-xs">
            <button
              onClick={() => setActiveGender('all')}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeGender === 'all' ? 'btn-glow' : 'text-slate-400 hover:text-white'}`}
            >
              הכל
            </button>
            <button
              onClick={() => setActiveGender('male')}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeGender === 'male' ? 'btn-glow' : 'text-slate-400 hover:text-white'}`}
            >
              קולות גברים
            </button>
            <button
              onClick={() => setActiveGender('female')}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeGender === 'female' ? 'btn-glow' : 'text-slate-400 hover:text-white'}`}
            >
              קולות נשים
            </button>
          </div>
        </div>

        {/* 1. Yemot original TTS option */}
        <div
          onClick={() => onChangeVoice(selectedRole, { mode: 'yemot' })}
          className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
            currentRoleVoice.mode === 'yemot'
              ? 'bg-emerald-500/12 border-emerald-400/50'
              : 'glass-subcard hover:border-white/20'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl glass-subcard flex items-center justify-center text-slate-300">
              <Radio className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">
                  {selectedRole === 'msg'
                    ? 'קול מקורי של מי שהשאיר את ההודעה (ללא המרה לקול רובוטי)'
                    : 'הקראה של ימות המשיח (TTS מקומי)'}
                </span>
                <span className="text-[10px] glass-subcard text-slate-300 px-2 py-0.5 rounded-lg">
                  {selectedRole === 'msg' ? 'שומר את ההקלטה המקורית' : 'מובנה בימות'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {selectedRole === 'msg'
                  ? 'ההודעה המאושרת עולה לשלוחת ההשמעה בדיוק בקולו המקורי של המקליט כפי שהקליט בטלפון.'
                  : 'הקראה טלפונית סטנדרטית דרך מנוע ה-TTS של ימות המשיח. ללא תלות ברשת חיצונית.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePlayPreview('yemot', 'שלום וברכה, זוהי בדיקת קול מהטלפון בימות המשיח', 'yemot');
              }}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 flex items-center gap-1.5 transition-colors cursor-pointer border border-amber-400/30"
            >
              {playingVoiceId === 'yemot' ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current text-rose-400" />
                  <span className="text-rose-400">עצור</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>השמע דגימה מקו הטלפון</span>
                </>
              )}
            </button>

            {currentRoleVoice.mode === 'yemot' && (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                <Check className="w-4 h-4" />
                <span>נבחר כרגע</span>
              </span>
            )}
          </div>
        </div>

        {/* 2. Google Gemini Voices */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h4 className="text-xs font-bold text-slate-200">
              קולות מקצועיים של גוגל (Gemini TTS)
            </h4>
            <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-lg">
              איכות שידור גבוהה
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              ...(activeGender !== 'female' ? GEMINI_VOICES.male : []),
              ...(activeGender !== 'male' ? GEMINI_VOICES.female : []),
            ].map((v) => {
              const isChosen = currentRoleVoice.mode === 'gemini' && currentRoleVoice.gv === v.id;
              const isPlaying = playingVoiceId === v.id;

              return (
                <div
                  key={v.id}
                  onClick={() => onChangeVoice(selectedRole, { mode: 'gemini', gv: v.id })}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                    isChosen
                      ? 'bg-amber-500/12 border-amber-400/50'
                      : 'glass-subcard hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <span className="text-xs font-bold text-white block">{v.name}</span>
                      <span className="text-[11px] text-slate-400 block">{v.desc}</span>
                    </div>
                    {isChosen ? (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-white/20 shrink-0" />
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayPreview(v.id, v.preview, 'gemini');
                      }}
                      className="text-[11px] font-medium text-amber-300 hover:text-amber-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current text-rose-400" />
                          <span className="text-rose-400">עצור</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>השמע דגימה</span>
                        </>
                      )}
                    </button>
                    <span className="text-[10px] text-slate-500">Gemini HD</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Edge TTS Free Voices */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Volume2 className="w-4 h-4 text-sky-400" />
            <h4 className="text-xs font-bold text-slate-200">
              קולות חינמיים טבעיים (Edge TTS)
            </h4>
            <span className="text-[10px] bg-sky-500/15 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-lg">
              עברית שוטפת
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              ...(activeGender !== 'female' ? EDGE_VOICES.male : []),
              ...(activeGender !== 'male' ? EDGE_VOICES.female : []),
            ].map((v) => {
              const isChosen = currentRoleVoice.mode === 'edge' && (currentRoleVoice.ev === v.id || (!currentRoleVoice.ev && v.id === 'he-IL-AvriNeural'));
              const isPlaying = playingVoiceId === v.id;

              return (
                <div
                  key={v.id}
                  onClick={() => onChangeVoice(selectedRole, { mode: 'edge', ev: v.id })}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                    isChosen
                      ? 'bg-sky-500/12 border-sky-400/50'
                      : 'glass-subcard hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <span className="text-xs font-bold text-white block">{v.name}</span>
                      <span className="text-[11px] text-slate-400 block">{v.desc}</span>
                    </div>
                    {isChosen ? (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-white/20 shrink-0" />
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayPreview(v.id, v.preview, 'edge');
                      }}
                      className="text-[11px] font-medium text-sky-300 hover:text-sky-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current text-rose-400" />
                          <span className="text-rose-400">עצור</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>השמע דגימה</span>
                        </>
                      )}
                    </button>
                    <span className="text-[10px] text-slate-500">טבעי ומהיר</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* System Message ID for Recording (sysMsg) */}
      <div className="glass-card rounded-3xl p-6">
        <div className="flex items-center gap-2 mb-2">
          <BellRing className="w-5 h-5 text-amber-400" />
          <h3 className="text-sm font-bold text-white">הודעת המערכת להקלטה (sysMsg)</h3>
        </div>
        <p className="text-xs text-slate-400 max-w-2xl leading-relaxed mb-4">
          מספר הודעת המערכת המושמעת למתקשרים לפני תחילת ההקלטה (למשל: &quot;נא להקליט את הודעתכם אחרי הצליל&quot;).
          ברירת המחדל היא <strong>1012</strong>. להקראה רגילה של טקסט במקום הודעת מערכת, הגדר <strong>0</strong>.
        </p>

        <div className="max-w-xs flex items-center gap-3">
          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            placeholder="0"
            value={localSysMsg}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/\D/g, '');
              setLocalSysMsg(cleaned);
              onChangeSysMsg(cleaned === '' ? 0 : parseInt(cleaned, 10));
            }}
            className="w-36 glass-input rounded-xl px-4 py-2 text-sm font-mono tabular-nums text-center"
          />
          <span className="text-xs text-slate-400">
            {(Number(localSysMsg) || 0) > 0 ? `הודעת מערכת M${localSysMsg}` : 'הקראה קולית רגילה (0)'}
          </span>
        </div>
      </div>

      {/* Sticky Bottom Save Bar for Voices */}
      <div className="sticky bottom-4 z-20 glass-card border-amber-400/35 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">סנכרון קולות ישירות לקו הטלפון</h4>
            <p className="text-xs text-slate-300">
              לחיצה על שמירה מעדכנת את הקולות שבחרת (גוגל / Edge / ימות) באופן מיידי בכל תפריטי והודעות הקו
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="w-full sm:w-auto px-6 py-2.5 btn-glow disabled:opacity-50 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>שומר ומסנכרן לקו הטלפון...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>שמור קולות וסנכרן לקו הטלפוני</span>
            </>
          )}
        </button>
      </div>

    </div>
  );
};


