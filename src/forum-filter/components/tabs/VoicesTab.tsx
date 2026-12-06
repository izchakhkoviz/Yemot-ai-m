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
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    icon: Sparkles,
    iconBg: 'bg-purple-950/40',
    iconColor: 'text-purple-400',
    borderColor: 'border-purple-500/30',
    sampleVoiceId: 'Puck',
    sampleText: 'שלום, זוהי הקראת בינה מלאכותית של גוגל ג\'מיני',
  },
  edge: {
    title: 'Edge Neural (עברית שוטפת)',
    desc: 'קולות עברית טבעיים, מהירים וחינמיים (אברי והילה)',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    icon: Volume2,
    iconBg: 'bg-cyan-950/40',
    iconColor: 'text-cyan-400',
    borderColor: 'border-cyan-500/30',
    sampleVoiceId: 'he-IL-AvriNeural',
    sampleText: 'שלום, זוהי הקראה טבעית בעברית של אדג\' ניורל',
  },
  yemot: {
    title: 'ימות המשיח (הקראה מובנית)',
    desc: 'מנוע הקראת המערכת המובנה במרכזייה (תמיד זמין ללא תלות ברשת)',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: Radio,
    iconBg: 'bg-emerald-950/40',
    iconColor: 'text-emerald-400',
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
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Volume2 className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xl font-bold text-white">הגדרת קולות, הקראה והודעות מערכת</h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            בחר את אופי הקול לכל תפקיד במערכת (תפריטים, הודעות מתקשרים והסבר סיבת הפסילה).
            ניתן לבחור בין קולות גוגל מקצועיים (Gemini), קולות חינמיים טבעיים (Edge) או הקראת ימות המשיח.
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
            ? `גוגל (${config.gv})` 
            : config?.mode === 'edge' 
              ? `חינמי (${config.ev ? 'מותאם' : 'אברי'})` 
              : 'ימות המשיח';

          return (
            <div
              key={r.id}
              onClick={() => setSelectedRole(r.id)}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                isSelected
                  ? 'bg-indigo-950/40 border-indigo-500 shadow-lg shadow-indigo-950/50'
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white">{r.title}</span>
                <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
                {r.desc}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                <span className="text-slate-500">קול נוכחי:</span>
                <span className="font-semibold text-indigo-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                  {modeLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Voice Priority & Fallback Order Panel (סדר עדיפויות לקולות) */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950/20 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        
        {/* Exclusive Voice Engine Policy for this System */}
        <div className="p-4 bg-slate-950/90 border border-indigo-500/30 rounded-xl space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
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
              { id: 'all', title: 'הכל מותר (גוגל + חינמי + ימות)', badge: 'משולב ומומלץ', border: 'border-indigo-500/40' },
              { id: 'gemini_only', title: 'רק קולות גוגל (Gemini AI בלבד)', badge: 'בלעדי גוגל HD', border: 'border-purple-500/50' },
              { id: 'edge_only', title: 'רק קולות חינמיים (Edge Neural)', badge: 'בלעדי חינמי', border: 'border-cyan-500/50' },
              { id: 'yemot_only', title: 'רק הקראת ימות המשיח (TTS)', badge: 'בלעדי ימות', border: 'border-emerald-500/50' },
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
                      ? `bg-indigo-950/50 ${opt.border} shadow-sm shadow-indigo-900/30`
                      : 'bg-slate-900/50 border-slate-800 hover:border-slate-700 opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] text-indigo-300 font-semibold">{opt.badge}</span>
                    <input
                      type="radio"
                      name="systemAllowedEngineMode"
                      checked={isSelected}
                      onChange={() => onChangeAllowedEngineMode?.(opt.id as any)}
                      className="accent-indigo-500"
                    />
                  </div>
                  <span className="text-xs font-bold text-white leading-tight">{opt.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>סדר עדיפויות ושרשרת גיבוי לקולות (Fallback Priority)</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                  פעיל
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                קבע מה עדיף על מה: אם מנוע הקול הראשון אינו זמין (עומס מכסות או שגיאה), המערכת תעבור מיד לעדיפות הבאה.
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
                    ? 'bg-indigo-950/40 border-indigo-500/50 shadow-md'
                    : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-800 text-xs font-mono font-bold text-slate-200 border border-slate-700 shrink-0">
                    {index + 1}
                  </div>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${info.iconBg} ${info.iconColor} border ${info.borderColor} shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{info.title}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${info.badgeClass}`}>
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
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[11px] text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700/80"
                    title={`השמע דגימה של מנוע ${info.title}`}
                  >
                    <Play className="w-3 h-3 fill-current text-indigo-400" />
                    <span>שמע דוגמית</span>
                  </button>

                  <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-lg">
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMoveFallback(index, 'up')}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors cursor-pointer"
                      title="העלה עדיפות קול זה (הפוך לקודם בשרשרת)"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMoveFallback(index, 'down')}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors cursor-pointer"
                      title="הורד עדיפות קול זה (הפוך לגיבוי הבא)"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl text-[11px] text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong>הגנה רציפה:</strong> המערכת פועלת אוטומטית לפי סדר העדיפויות שנקבע. אם עדיפות 1 אינה זמינה (עומס או מכסה), השיחה לא תנותק וההקראה תתבצע מיד בקול הגיבוי שנקבע.
          </span>
        </div>
      </div>

      {/* Voice Providers & Selector Card */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-bold text-white">
              בחירת קול עבור: <span className="text-indigo-400">{ROLES.find(r => r.id === selectedRole)?.title}</span>
            </h3>
            <p className="text-xs text-slate-400">
              בחר ספק ומודל קולי ושמע דגימה חיה.
            </p>
          </div>

          {/* Gender filters */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setActiveGender('all')}
              className={`px-3 py-1 rounded-lg transition-colors ${activeGender === 'all' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-white'}`}
            >
              הכל
            </button>
            <button
              onClick={() => setActiveGender('male')}
              className={`px-3 py-1 rounded-lg transition-colors ${activeGender === 'male' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-white'}`}
            >
              קולות גברים
            </button>
            <button
              onClick={() => setActiveGender('female')}
              className={`px-3 py-1 rounded-lg transition-colors ${activeGender === 'female' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-white'}`}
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
              ? 'bg-indigo-600/15 border-indigo-500 shadow-sm'
              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
              <Radio className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">הקראה של ימות המשיח (TTS מקומי)</span>
                <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded">מובנה בימות</span>
              </div>
              <p className="text-xs text-slate-400">
                הקראה טלפונית סטנדרטית דרך מנוע ה-TTS של ימות המשיח. ללא תלות ברשת חיצונית.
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
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/40 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer border border-indigo-500/30"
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
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h4 className="text-xs font-bold text-slate-200">
              קולות מקצועיים של גוגל (Gemini TTS)
            </h4>
            <span className="text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full">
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
                      ? 'bg-indigo-600/20 border-indigo-500 shadow-md'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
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
                      <div className="w-5 h-5 rounded-full border border-slate-700 shrink-0" />
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayPreview(v.id, v.preview, 'gemini');
                      }}
                      className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 transition-colors"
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
            <Volume2 className="w-4 h-4 text-cyan-400" />
            <h4 className="text-xs font-bold text-slate-200">
              קולות חינמיים טבעיים (Edge TTS)
            </h4>
            <span className="text-[10px] bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-full">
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
                      ? 'bg-cyan-600/20 border-cyan-500 shadow-md'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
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
                      <div className="w-5 h-5 rounded-full border border-slate-700 shrink-0" />
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayPreview(v.id, v.preview, 'edge');
                      }}
                      className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors"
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
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <BellRing className="w-5 h-5 text-indigo-400" />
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
            className="w-36 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-100 font-mono text-center focus:outline-none focus:border-indigo-500 transition-colors"
          />
          <span className="text-xs text-slate-400">
            {(Number(localSysMsg) || 0) > 0 ? `הודעת מערכת M${localSysMsg}` : 'הקראה קולית רגילה (0)'}
          </span>
        </div>
      </div>

      {/* Sticky Bottom Save Bar for Voices */}
      <div className="sticky bottom-4 z-20 bg-slate-900/95 backdrop-blur-md border border-indigo-500/40 rounded-2xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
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
          className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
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


