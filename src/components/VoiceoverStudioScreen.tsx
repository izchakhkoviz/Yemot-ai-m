import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Music,
  Volume2,
  Sparkles,
  Play,
  Square,
  Upload,
  RotateCcw,
  Trash2,
  Edit3,
  RefreshCw,
  CheckCircle2,
  Radio,
  Sliders,
  Disc,
  Wand2,
  Archive,
  Bell,
} from 'lucide-react';
import {
  DEFAULT_VOICES,
  MusicPresetId,
  SfxPresetId,
  TenantConfig,
  TenantStatus,
  VoiceExpressivenessLevel,
  VoiceOption,
  VoiceProviderPreference,
  VoiceoverArchiveItem,
  VoiceoverDeployTargetType,
  VoiceoverMusicMode,
  VoiceoverMusicPreset,
  VoiceoverSfxMode,
  VoiceoverSfxPreset,
  YemotSysMsgPreset,
} from '../types';
import {
  deleteVoiceoverItem,
  deployVoiceoverItem,
  fetchVoiceoverAudioBlobUrl,
  fetchVoiceoverOptions,
  generateVoiceoverItem,
  restoreVoiceoverItem,
  transcribeVoiceoverMic,
} from '../api';

interface VoiceoverStudioScreenProps {
  tenantId: string;
  token: string;
  status: TenantStatus;
  config: TenantConfig;
  onStatusRefresh: () => Promise<void>;
  onNavigateCredits?: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

const VOICE_GROUPS: Array<{ cat: VoiceOption['category']; title: string }> = [
  { cat: 'elevenlabs_male', title: '⭐ קולות פרימיום אנושיים — ElevenLabs V3 (גברים)' },
  { cat: 'elevenlabs_female', title: '⭐ קולות פרימיום אנושיים — ElevenLabs V3 (נשים)' },
  { cat: 'studio_male_a', title: '🎙️ גוגל סטודיו Chirp3-HD — גברים (סמכותי ועסקי)' },
  { cat: 'studio_male_b', title: '🎙️ גוגל סטודיו Chirp3-HD — גברים (שיחתי ולבבי)' },
  { cat: 'studio_female_a', title: '🎙️ גוגל סטודיו Chirp3-HD — נשים (ייצוגית ומקצועית)' },
  { cat: 'studio_female_b', title: '🎙️ גוגל סטודיו Chirp3-HD — נשים (דינמית וזורמת)' },
  { cat: 'openai_azure', title: '🌐 OpenAI Realtime HD & Microsoft Azure HD' },
];

export const VoiceoverStudioScreen: React.FC<VoiceoverStudioScreenProps> = ({
  tenantId,
  token,
  status,
  config,
  onStatusRefresh,
  onNavigateCredits,
  onNotify,
}) => {
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICES);
  const [musicPresets, setMusicPresets] = useState<VoiceoverMusicPreset[]>([]);
  const [sfxPresets, setSfxPresets] = useState<VoiceoverSfxPreset[]>([]);
  const [sysMsgPresets, setSysMsgPresets] = useState<YemotSysMsgPreset[]>([]);
  const [archive, setArchive] = useState<VoiceoverArchiveItem[]>([]);

  // Composer State
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [scriptText, setScriptText] = useState('');
  const [purposeDescription, setPurposeDescription] = useState('');
  const [inputSource, setInputSource] = useState<'typed' | 'mic_recorded'>('typed');

  const [voiceName, setVoiceName] = useState<string>(config.voice?.name || 'he-IL-Chirp3-HD-Orus');
  const [voiceProvider, setVoiceProvider] = useState<VoiceProviderPreference>(
    config.voice?.provider || 'auto'
  );
  const [speakingRate, setSpeakingRate] = useState<number>(config.voice?.speakingRate || 1.0);
  const [expressiveness, setExpressiveness] = useState<VoiceExpressivenessLevel>(
    config.voice?.expressiveness || 'broadcast'
  );
  const [useNikud, setUseNikud] = useState<boolean>(Boolean(config.useNikud));

  const [musicMode, setMusicMode] = useState<VoiceoverMusicMode>('auto_by_bot');
  const [musicPreset, setMusicPreset] = useState<MusicPresetId>('corporate_inspiring');
  const [musicPrompt, setMusicPrompt] = useState('');
  const [musicVolume, setMusicVolume] = useState<number>(0.24);

  const [sfxMode, setSfxMode] = useState<VoiceoverSfxMode>('auto_by_bot');
  const [introSfxPreset, setIntroSfxPreset] = useState<SfxPresetId>('chime_soft');
  const [outroSfxPreset, setOutroSfxPreset] = useState<SfxPresetId>('none');

  // Microphone recording state
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [transcribingMic, setTranscribingMic] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Active Produced Preview & Deployment State
  const [generating, setGenerating] = useState(false);
  const [activeItem, setActiveItem] = useState<VoiceoverArchiveItem | null>(null);
  const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
  const [playingArchiveId, setPlayingArchiveId] = useState<string | null>(null);
  const archiveAudioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const [deployTargetType, setDeployTargetType] = useState<VoiceoverDeployTargetType>('welcome');
  const [deployTargetExt, setDeployTargetExt] = useState<string>(
    status.yemotChatExt || config.yemotChatExt || '1'
  );
  const [deploySysMsgCode, setDeploySysMsgCode] = useState<string>('1000');
  const [deploying, setDeploying] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const cleanupRecording = useCallback(() => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    recordedChunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecording();
      if (archiveAudioRef.current) {
        archiveAudioRef.current.pause();
      }
      blobUrlsRef.current.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, [cleanupRecording]);

  const loadStudio = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const data = await fetchVoiceoverOptions(tenantId, token);
      if (Array.isArray(data.voices) && data.voices.length > 0) setVoices(data.voices);
      setMusicPresets(data.musicPresets || []);
      setSfxPresets(data.sfxPresets || []);
      setSysMsgPresets(data.sysMsgPresets || []);
      setArchive(data.archive || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'טעינת אולפן הקריינות נכשלה.');
    } finally {
      setLoadingOptions(false);
    }
  }, [tenantId, token, onNotify]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const handleToggleMicRecord = async () => {
    if (isRecordingMic) {
      setIsRecordingMic(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onNotify('error', 'הדפדפן אינו תומך בהקלטת מיקרופון. ניתן להקליד את הטקסט ישירות.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordedChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        if (blob.size < 400) {
          onNotify('error', 'ההקלטה הייתה קצרה מדי. נסה להקליט שוב.');
          return;
        }
        setTranscribingMic(true);
        try {
          const buf = await blob.arrayBuffer();
          const b64 = arrayBufferToBase64(buf);
          const res = await transcribeVoiceoverMic(tenantId, token, b64);
          if (res.text) {
            setScriptText((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
            setInputSource('mic_recorded');
            if (!title.trim()) {
              setTitle(res.text.slice(0, 40));
            }
            onNotify('success', 'ההקלטה תומללה בהצלחה והוכנסה לתסריט הקריינות!');
          } else {
            onNotify('error', 'לא זוהה דיבור ברור בהקלטה.');
          }
        } catch (err) {
          onNotify('error', err instanceof Error ? err.message : 'תמלול ההקלטה נכשל.');
        } finally {
          setTranscribingMic(false);
        }
      };

      recorder.start();
      setIsRecordingMic(true);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'לא ניתן לגשת למיקרופון (בדוק הרשאות בדפדפן).'
      );
      cleanupRecording();
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanScript = scriptText.trim();
    if (!cleanScript) {
      onNotify('error', 'יש להקליד טקסט לקריינות או להקליט הודעה במיקרופון.');
      return;
    }
    setGenerating(true);
    try {
      const res = await generateVoiceoverItem(tenantId, token, {
        id: editingId,
        title: title.trim() || cleanScript.slice(0, 42),
        scriptText: cleanScript,
        purposeDescription: purposeDescription.trim(),
        inputSource,
        voiceName,
        voiceProvider,
        speakingRate,
        expressiveness,
        useNikud,
        musicMode,
        musicPreset,
        musicPrompt: musicPrompt.trim(),
        musicVolume,
        sfxMode,
        introSfxPreset,
        outroSfxPreset,
      });
      setArchive(res.archive || []);
      setActiveItem(res.item);
      setEditingId(res.item.id);
      if (res.audioBase64) {
        setActiveAudioUrl(`data:${res.mime || 'audio/wav'};base64,${res.audioBase64}`);
      }
      onNotify('success', res.message || 'הקריינות הופקה בהצלחה ונשמרה בארכיון!');
      onStatusRefresh().catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'הפקת הקריינות נכשלה.';
      onNotify('error', msg);
      if (msg.includes('קרדיט') && onNavigateCredits) {
        onNavigateCredits();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handlePlayArchiveItem = async (item: VoiceoverArchiveItem) => {
    if (playingArchiveId === item.id) {
      if (archiveAudioRef.current) {
        archiveAudioRef.current.pause();
        archiveAudioRef.current.currentTime = 0;
      }
      setPlayingArchiveId(null);
      return;
    }

    if (archiveAudioRef.current) {
      archiveAudioRef.current.pause();
    }
    setPlayingArchiveId(item.id);
    try {
      const blobUrl = await fetchVoiceoverAudioBlobUrl(tenantId, token, item.id);
      blobUrlsRef.current.push(blobUrl);
      const audio = new Audio(blobUrl);
      archiveAudioRef.current = audio;
      audio.onended = () => setPlayingArchiveId(null);
      audio.onerror = () => setPlayingArchiveId(null);
      await audio.play();
    } catch (err) {
      setPlayingArchiveId(null);
      onNotify('error', err instanceof Error ? err.message : 'ניגון הקריינות נכשל.');
    }
  };

  const handleLoadItemForEdit = async (item: VoiceoverArchiveItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setScriptText(item.scriptText);
    setPurposeDescription(item.purposeDescription || '');
    setVoiceName(item.voiceName);
    setVoiceProvider((item.voiceProvider as VoiceProviderPreference) || 'auto');
    setSpeakingRate(item.speakingRate || 1.0);
    setExpressiveness((item.expressiveness as VoiceExpressivenessLevel) || 'broadcast');
    setMusicMode(item.musicMode);
    setMusicPreset(item.musicPreset);
    setMusicPrompt(item.musicPrompt || '');
    setMusicVolume(item.musicVolume || 0.24);
    setSfxMode(item.sfxMode);
    setIntroSfxPreset(item.introSfxPreset);
    setOutroSfxPreset(item.outroSfxPreset);
    setActiveItem(item);
    try {
      const blobUrl = await fetchVoiceoverAudioBlobUrl(tenantId, token, item.id);
      blobUrlsRef.current.push(blobUrl);
      setActiveAudioUrl(blobUrl);
    } catch {
      setActiveAudioUrl(null);
    }
    onNotify('success', `הקריינות "${item.title}" נטענה לעריכה ולהטמעה בשלוחות.`);
  };

  const handleDeploy = async () => {
    if (!activeItem) {
      onNotify('error', 'יש להפיק או לבחור קריינות מהארכיון לפני העלאה לקו.');
      return;
    }
    setDeploying(true);
    try {
      const res = await deployVoiceoverItem(tenantId, token, activeItem.id, {
        targetType: deployTargetType,
        targetExt: deployTargetExt.trim(),
        sysMsgCode: deploySysMsgCode.trim(),
      });
      setArchive(res.archive || []);
      setActiveItem(res.item);
      onNotify('success', res.message || `הקריינות הועלתה בהצלחה לנתיב ${res.remotePath}!`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'העלאת הקריינות לימות המשיח נכשלה.');
    } finally {
      setDeploying(false);
    }
  };

  const handleRestore = async (item: VoiceoverArchiveItem) => {
    setRestoringId(item.id);
    try {
      const res = await restoreVoiceoverItem(tenantId, token, item.id);
      setArchive(res.archive || []);
      if (activeItem?.id === item.id) {
        setActiveItem(res.item);
      }
      onNotify('success', res.message || 'השלוחה שוחזרה למצב הקודם בהצלחה!');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'שחזור השלוחה נכשל.');
    } finally {
      setRestoringId(null);
    }
  };

  const handleDelete = async (item: VoiceoverArchiveItem) => {
    setDeletingId(item.id);
    try {
      const res = await deleteVoiceoverItem(tenantId, token, item.id);
      setArchive(res.archive || []);
      if (activeItem?.id === item.id) {
        setActiveItem(null);
        setActiveAudioUrl(null);
      }
      if (editingId === item.id) {
        setEditingId(undefined);
      }
      onNotify('success', res.message || 'הקריינות הוסרה מהארכיון.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'מחיקת הקריינות נכשלה.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up" dir="rtl">
      {/* Studio Executive Header */}
      <section className="glass-card rounded-3xl p-6 sm:p-8 border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.08] via-[#090c14]/90 to-transparent">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-amber-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>מודל 3 ב״טלבוט · השלוחה החכמה״ · מקש 3 בשלוחה המאוחדת</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gold-gradient tracking-tight">
              מודל קריינות חכמה והלחנת מוזיקת רקע AI
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              הקלידו תסריט או הקליטו בקול, בחרו קול מתוך {voices.length} קולות אולפן, תארו לבוט את מטרת ההודעה
              וסוג המנגינה הרצוי — והעלו בלחיצה כהודעת ברוכים הבאים (M1000), הודעת מערכת או קובץ בשלוחה, כולל גיבוי ושחזור.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setTitle('');
                setScriptText('');
                setPurposeDescription('');
                setInputSource('typed');
              }}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              יצירת קריינות חדשה
            </button>
            <button
              type="button"
              onClick={loadStudio}
              disabled={loadingOptions}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOptions ? 'animate-spin text-amber-300' : ''}`} />
              <span>רענן ארכיון</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT/MAIN PANE: Composer & Production Studio */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-7 glass-card rounded-3xl p-6 sm:p-7 space-y-5 border border-white/10"
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.07]">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {editingId ? 'עריכת קריינות ויצירת גרסה משודרגת' : 'סטודיו הפקת קריינות ומוזיקה'}
              </h2>
              <p className="text-xs text-slate-400">עלות הפקה משותפת: 2 קרדיטים (חינם במערכות בדיקה)</p>
            </div>
          </div>

          {/* Title & Mic Capture Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                שם / כותרת לקריינות בארכיון
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="למשל: הודעת פתיחה הראשית לשלוחה 1"
                className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
              />
            </div>
            <div className="sm:col-span-5">
              <button
                type="button"
                onClick={handleToggleMicRecord}
                disabled={transcribingMic}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  isRecordingMic
                    ? 'bg-rose-500/25 border border-rose-400 text-rose-200 animate-pulse'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200'
                }`}
              >
                {transcribingMic ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>מתמלל הקלטה...</span>
                  </>
                ) : isRecordingMic ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    <span>עצור והכנס לתסריט</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>הקלט טקסט במיקרופון</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Script Textarea */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              תסריט הקריינות (הטקסט שיוקרא בקול האולפן)
            </label>
            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="שלום וברוכים הבאים למרכזיית טלבוט. לקבלת מענה חכם הקישו 1, לפורום המוקלט הקישו 2..."
              className="w-full px-4 py-3 text-sm glass-input rounded-2xl leading-relaxed"
            />
          </div>

          {/* Free Purpose Prompt for AI Bot */}
          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5">
              תאר באופן חופשי לבוט מה תפקיד הקריינות ולמה היא מיועדת
            </label>
            <input
              type="text"
              value={purposeDescription}
              onChange={(e) => setPurposeDescription(e.target.value)}
              placeholder="למשל: הודעת ברוכים הבאים רשמית לעסק תורני / בקשת הקלטה 1012 עם אווירה חמה ומרגיעה..."
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
            />
          </div>

          {/* Voice Selection & Prosody */}
          <div className="p-4 rounded-2xl glass-subcard space-y-3 border border-white/[0.08]">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <Volume2 className="w-4 h-4" />
              <span>בחירת קריין, סגנון ומהירות דיבור</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  בחר קריין מתוך מאגר הקולות ({voices.length})
                </label>
                <select
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold glass-input rounded-xl cursor-pointer"
                >
                  {VOICE_GROUPS.map((g) => {
                    const list = voices.filter((v) => v.category === g.cat);
                    if (list.length === 0) return null;
                    return (
                      <optgroup key={g.cat} label={g.title} className="bg-slate-950 text-amber-300">
                        {list.map((v) => (
                          <option key={v.name} value={v.name} className="bg-slate-900 text-white">
                            {v.label}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  מנוע וסגנון הגשה
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={voiceProvider}
                    onChange={(e) => setVoiceProvider(e.target.value as VoiceProviderPreference)}
                    className="w-full px-2.5 py-2 text-xs font-bold glass-input rounded-xl cursor-pointer"
                  >
                    <option value="auto" className="bg-slate-900 text-white">אוטומטי חכם</option>
                    <option value="elevenlabs" className="bg-slate-900 text-white">ElevenLabs V3</option>
                    <option value="google" className="bg-slate-900 text-white">Google Studio</option>
                    <option value="openai" className="bg-slate-900 text-white">OpenAI Audio</option>
                    <option value="azure" className="bg-slate-900 text-white">Azure HD</option>
                  </select>
                  <select
                    value={expressiveness}
                    onChange={(e) => setExpressiveness(e.target.value as VoiceExpressivenessLevel)}
                    className="w-full px-2.5 py-2 text-xs font-bold glass-input rounded-xl cursor-pointer"
                  >
                    <option value="broadcast" className="bg-slate-900 text-white">קרייני שידורי</option>
                    <option value="expressive" className="bg-slate-900 text-white">רגשי ומודגש</option>
                    <option value="natural" className="bg-slate-900 text-white">טבעי וזורם</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex-1 min-w-[200px]">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>מהירות קריינות</span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {speakingRate.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={speakingRate}
                  onChange={(e) => setSpeakingRate(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useNikud}
                  onChange={(e) => setUseNikud(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
                <span>ניקוד חכם להגייה מדויקת</span>
              </label>
            </div>
          </div>

          {/* Background Music & Sound Effects */}
          <div className="p-4 rounded-2xl glass-subcard space-y-4 border border-amber-400/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300">
                <Music className="w-4 h-4" />
                <span>מנגינת רקע והלחנה + אפקטים ותוויי כניסה/יציאה</span>
              </div>
              <span className="text-[11px] text-slate-400">איזון עוצמה חכם (Auto-Ducking)</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { id: 'auto_by_bot' as VoiceoverMusicMode, label: 'התאמה אוטומטית ע״י הבוט' },
                { id: 'preset' as VoiceoverMusicMode, label: 'בחר מנגינה ממאגר' },
                { id: 'custom_prompt' as VoiceoverMusicMode, label: 'תאר מנגינה לבוט' },
                { id: 'none' as VoiceoverMusicMode, label: 'ללא מוזיקת רקע' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMusicMode(m.id)}
                  className={`p-2.5 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                    musicMode === m.id
                      ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                      : 'bg-black/30 border-white/[0.08] text-slate-300 hover:border-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {musicMode === 'preset' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  בחר סגנון מנגינה מתוך המאגר
                </label>
                <select
                  value={musicPreset}
                  onChange={(e) => setMusicPreset(e.target.value as MusicPresetId)}
                  className="w-full px-3 py-2 text-xs font-bold glass-input rounded-xl cursor-pointer"
                >
                  {musicPresets.map((p) => (
                    <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                      {p.label} — {p.description}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {musicMode === 'custom_prompt' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  תאר לבוט איזו מנגינת רקע להלחין ולייצר מאחורי הקריין
                </label>
                <input
                  type="text"
                  value={musicPrompt}
                  onChange={(e) => setMusicPrompt(e.target.value)}
                  placeholder="למשל: נעימה חסידית שקטה ומרגשת בקצב איטי / מנגינת הייטק מודרנית נמרצת..."
                  className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
                />
              </div>
            )}

            {musicMode !== 'none' && (
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>עוצמת מנגינת הרקע מתחת לקריין</span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.08}
                  max={0.5}
                  step={0.02}
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            )}

            {/* Intro & Outro SFX */}
            <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-amber-300" />
                  צלילי פתיחה, סיום וביפ (SFX)
                </span>
                <select
                  value={sfxMode}
                  onChange={(e) => setSfxMode(e.target.value as VoiceoverSfxMode)}
                  className="px-2.5 py-1 text-[11px] font-bold glass-input rounded-lg cursor-pointer"
                >
                  <option value="auto_by_bot" className="bg-slate-900 text-white">אוטומטי לפי הקריינות</option>
                  <option value="preset" className="bg-slate-900 text-white">בחירה ידנית</option>
                  <option value="none" className="bg-slate-900 text-white">ללא אפקטים</option>
                </select>
              </div>

              {sfxMode === 'preset' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">צליל פתיחה</label>
                    <select
                      value={introSfxPreset}
                      onChange={(e) => setIntroSfxPreset(e.target.value as SfxPresetId)}
                      className="w-full px-2.5 py-1.5 text-xs font-bold glass-input rounded-lg cursor-pointer"
                    >
                      {sfxPresets.map((s) => (
                        <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">צליל סיום / ביפ</label>
                    <select
                      value={outroSfxPreset}
                      onChange={(e) => setOutroSfxPreset(e.target.value as SfxPresetId)}
                      className="w-full px-2.5 py-1.5 text-xs font-bold glass-input rounded-lg cursor-pointer"
                    >
                      {sfxPresets.map((s) => (
                        <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3.5 px-6 rounded-2xl btn-glow text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            {generating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>מפיק קריינות ומלחין מנגינת רקע באולפן...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>
                  {editingId ? 'הפק גרסה משודרגת ושמור בארכיון' : 'הפק קריינות + מנגינת רקע עכשיו'}
                </span>
              </>
            )}
          </button>
        </form>

        {/* RIGHT PANE: Live Preview, Yemot Direct Deployment & Archive */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Output Preview & Yemot Deploy */}
          <section className="glass-card rounded-3xl p-6 space-y-4 border border-amber-400/25">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2">
                <Disc className="w-5 h-5 text-amber-300" />
                <h3 className="text-base font-extrabold text-white">
                  תצוגה מקדימה והטמעה בקו ימות המשיח
                </h3>
              </div>
              {activeItem && (
                <span className="text-[11px] font-mono font-bold text-amber-300 tabular-nums">
                  {activeItem.durationSec}s
                </span>
              )}
            </div>

            {activeItem ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl glass-subcard space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-white">{activeItem.title}</span>
                    <span className="text-[10px] font-bold text-amber-300 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30">
                      {musicPresets.find((p) => p.id === activeItem.musicPreset)?.label || activeItem.musicPreset}
                    </span>
                  </div>
                  {activeItem.botDesignNote && (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {activeItem.botDesignNote}
                    </p>
                  )}
                  {activeAudioUrl && (
                    <audio controls src={activeAudioUrl} className="w-full h-10 mt-2 rounded-xl" />
                  )}
                </div>

                {/* Yemot Deployment Target Selector */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-emerald-400" />
                    <span>לאן להעלות ולהטמיע את הקריינות בקו שלך?</span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {[
                      {
                        id: 'welcome' as VoiceoverDeployTargetType,
                        title: 'הודעת ברוכים הבאים / פתיחת שלוחה (M1000)',
                        desc: 'מחליף את הודעת המערכת של ימות המשיח בכניסה לשלוחה או לתפריט הראשי.',
                      },
                      {
                        id: 'system_msg' as VoiceoverDeployTargetType,
                        title: 'הודעת מערכת מותאמת (M0000 / M1012 / M1021)',
                        desc: 'מועלית כהודעת תפריט, הודעה לפני הקלטה (1012) או הודעת סיום.',
                      },
                      {
                        id: 'playfile' as VoiceoverDeployTargetType,
                        title: 'העלאה לשלוחת השמעת קבצים (000 / 001...)',
                        desc: 'מגדיר שלוחה להשמעה ומעלה אליה את הקובץ המוגמר בצורה מסודרת.',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeployTargetType(opt.id)}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          deployTargetType === opt.id
                            ? 'bg-emerald-500/12 border-emerald-400/50 text-white'
                            : 'bg-black/30 border-white/[0.07] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="font-bold text-xs">{opt.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">
                        מספר שלוחת יעד (או / לראשית)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={deployTargetExt}
                        onChange={(e) => setDeployTargetExt(e.target.value)}
                        placeholder="1 או /"
                        className="w-full px-3 py-2 glass-input rounded-xl font-mono text-left"
                      />
                    </div>

                    {deployTargetType === 'system_msg' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          קוד הודעת מערכת (למשל 0000 / 1012)
                        </label>
                        <select
                          value={deploySysMsgCode}
                          onChange={(e) => setDeploySysMsgCode(e.target.value)}
                          className="w-full px-3 py-2 glass-input rounded-xl font-mono cursor-pointer"
                        >
                          {sysMsgPresets.map((sm) => (
                            <option key={sm.code} value={sm.code} className="bg-slate-900 text-white">
                              {sm.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDeploy}
                      disabled={deploying}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {deploying ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>מעלה לשלוחה בימות המשיח...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          <span>הטמע ישירות בימות המשיח (עם גיבוי)</span>
                        </>
                      )}
                    </button>

                    {activeItem.deployedRemotePath && (
                      <button
                        type="button"
                        onClick={() => handleRestore(activeItem)}
                        disabled={restoringId === activeItem.id}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{restoringId === activeItem.id ? 'משחזר...' : 'שחזר למצב הקודם'}</span>
                      </button>
                    )}
                  </div>

                  {activeItem.deployedRemotePath && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        מותקן כעת בנתיב <strong className="font-mono" dir="ltr">{activeItem.deployedRemotePath}</strong>
                        {activeItem.hadPreviousBackup
                          ? ' (הקובץ הקודם נשמר בגיבוי לשחזור)'
                          : ' (ברירת המחדל של ימות המשיח תושב בלחיצה על שחזר)'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl glass-subcard text-center space-y-2 text-xs text-slate-400">
                <Sliders className="w-7 h-7 text-amber-400/60 mx-auto" />
                <div className="font-bold text-slate-200">הפק קריינות ראשונה או בחר מהארכיון</div>
                <p>
                  מייד לאחר ההפקה תוכל להאזין לתוצאה המשולבת עם מוזיקת הרקע ולהטמיע אותה ישירות בשלוחות ימות המשיח.
                </p>
              </div>
            )}
          </section>

          {/* Voiceover Archive */}
          <section className="glass-card rounded-3xl p-6 space-y-4 border border-white/10">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-extrabold text-white">
                  ארכיון הקריינות והטמעות הקו ({archive.length})
                </h3>
              </div>
            </div>

            {archive.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                עדיין לא נוצרו קריינות במערכת זו.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {archive.map((item) => {
                  const isPlaying = playingArchiveId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                        activeItem?.id === item.id
                          ? 'bg-amber-500/10 border-amber-400/45'
                          : 'glass-subcard border-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {item.voiceLabel} ·{' '}
                            <span className="font-mono tabular-nums">{item.durationSec}s</span>
                          </div>
                        </div>
                        {item.deployedRemotePath && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-mono shrink-0" dir="ltr">
                            {item.deployedRemotePath}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePlayArchiveItem(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer"
                        >
                          {isPlaying ? (
                            <>
                              <Square className="w-3 h-3 fill-current text-rose-400" />
                              <span>עצור</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              <span>האזן</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleLoadItemForEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-[11px] font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>ערוך והטמע</span>
                        </button>

                        {item.deployedRemotePath && (
                          <button
                            type="button"
                            onClick={() => handleRestore(item)}
                            disabled={restoringId === item.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{restoringId === item.id ? 'משחזר...' : 'שחזר קודם'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold cursor-pointer mr-auto"
                          title="מחק מהארכיון"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
