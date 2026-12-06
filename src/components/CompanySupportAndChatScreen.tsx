import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Send,
  Inbox,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  RefreshCw,
  MessageSquarePlus,
  Headphones,
} from 'lucide-react';
import { CompanySupportMessage, GlobalCompanyCsConfig } from '../types';
import {
  fetchCompanyCsInfo,
  fetchSupportMessages,
  sendCompanyCsChat,
  sendSupportMessage,
} from '../api';

interface CompanySupportAndChatScreenProps {
  tenantId: string;
  token: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CompanySupportAndChatScreen: React.FC<CompanySupportAndChatScreenProps> = ({
  tenantId,
  token,
  onNotify,
}) => {
  const [csInfo, setCsInfo] = useState<GlobalCompanyCsConfig | null>(null);
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'model'; text: string }>>(
    []
  );
  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [messages, setMessages] = useState<CompanySupportMessage[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingInbox(true);
    try {
      const [infoRes, msgRes] = await Promise.all([
        fetchCompanyCsInfo(),
        fetchSupportMessages(tenantId, token),
      ]);
      setCsInfo(infoRes);
      setMessages(msgRes.messages || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'טעינת מרכז התמיכה נכשלה.');
    } finally {
      setLoadingInbox(false);
    }
  }, [tenantId, token, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = question.trim();
    if (!clean || chatLoading) return;
    const nextHistory: Array<{ role: 'user' | 'model'; text: string }> = [
      ...chatHistory,
      { role: 'user', text: clean },
    ];
    setChatHistory(nextHistory);
    setQuestion('');
    setChatLoading(true);
    try {
      const res = await sendCompanyCsChat(tenantId, token, clean, chatHistory);
      setChatHistory([...nextHistory, { role: 'model', text: res.reply }]);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'נציג שירות הלקוחות לא זמין כרגע.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendSupportMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) {
      onNotify('error', 'יש לכתוב את תוכן הפנייה.');
      return;
    }
    setSendingMsg(true);
    try {
      const res = await sendSupportMessage(tenantId, token, {
        senderName: senderName.trim() || undefined,
        senderPhone: senderPhone.trim() || undefined,
        subject: subject.trim() || 'פנייה מהאתר',
        message: body.trim(),
      });
      setMessages(res.messages || []);
      setSubject('');
      setBody('');
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'שליחת ההודעה נכשלה.');
    } finally {
      setSendingMsg(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Executive Banner */}
      <section className="glass-card rounded-3xl p-6 border border-amber-400/25 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/10 to-transparent border border-amber-400/40 text-amber-300 flex items-center justify-center">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gold-gradient">
              שירות לקוחות חכם ופניות ישירות להנהלת החברה
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              צ׳אט שירות לקוחות מיידי על החברה + השארת הודעות אישיות והאזנה לתשובות מההנהלה (מסונכרן גם לשלוחה הטלפונית 5 ו-6)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loadingInbox}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
          <span>רענן הודעות</span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANE: Global Company Customer Service AI Chat */}
        <section className="lg:col-span-6 glass-card rounded-3xl p-6 border border-white/10 flex flex-col gap-4 h-full">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">
                  {csInfo?.companyName || 'ימות AI'} — נציג שירות לקוחות AI
                </h2>
                <p className="text-[11px] text-slate-400">
                  {csInfo?.tagline || 'מענה אוטומטי מהיר על שירותי החברה והתפעול'}
                </p>
              </div>
            </div>
          </div>

          {csInfo && (
            <div className="p-3.5 rounded-2xl glass-subcard text-xs space-y-1.5">
              {csInfo.supportHours && (
                <div className="text-slate-300">
                  <strong className="text-amber-300">שעות פעילות:</strong> {csInfo.supportHours}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                {csInfo.contactPhone && (
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Phone className="w-3 h-3 text-amber-400" />
                    {csInfo.contactPhone}
                  </span>
                )}
                {csInfo.contactEmail && (
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Mail className="w-3 h-3 text-amber-400" />
                    {csInfo.contactEmail}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Chat Thread */}
          <div className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto space-y-3 p-3.5 rounded-2xl bg-black/40 border border-white/[0.06]">
            {csInfo?.greetingText && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-xs text-slate-100 leading-relaxed max-w-[90%]">
                <div className="text-[10px] font-bold text-amber-300 mb-1">נציג השירות</div>
                {csInfo.greetingText}
              </div>
            )}

            {chatHistory.map((turn, i) => (
              <div
                key={i}
                className={`p-3 rounded-2xl text-xs leading-relaxed max-w-[88%] ${
                  turn.role === 'user'
                    ? 'mr-auto bg-white/[0.08] border border-white/15 text-white'
                    : 'ml-auto bg-amber-500/12 border border-amber-400/30 text-slate-100'
                }`}
              >
                <div className="text-[10px] font-bold text-amber-300 mb-1">
                  {turn.role === 'user' ? 'אתה' : 'נציג החברה'}
                </div>
                <div className="whitespace-pre-wrap">{turn.text}</div>
              </div>
            ))}

            {chatLoading && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/20 text-xs text-amber-200 max-w-[60%]">
                מקליד תשובה...
              </div>
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="שאל כל שאלה על החברה, החבילות, השלוחה או התמיכה..."
              className="flex-1 px-4 py-3 rounded-xl glass-input text-xs"
            />
            <button
              type="submit"
              disabled={chatLoading || !question.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>שלח</span>
            </button>
          </form>
        </section>

        {/* RIGHT PANE: Isolated Direct Support Inbox & Company Replies */}
        <section className="lg:col-span-6 space-y-6">
          {/* Leave Message to Company */}
          <form
            onSubmit={handleSendSupportMessage}
            className="glass-card rounded-3xl p-6 border border-white/10 space-y-4"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3">
              <MessageSquarePlus className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="text-base font-extrabold text-white">השארת הודעה להנהלת החברה</h2>
                <p className="text-[11px] text-slate-400">
                  התשובה שתקליד הנהלת החברה תופיע כאן וגם תוקרא בקול בשלוחה 6 של מערכת זו בלבד
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">שם הפונה</label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="השם שלך (אופציונלי)"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">טלפון לחזרה</label>
                <input
                  type="text"
                  dir="ltr"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="050-0000000"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">נושא הפנייה</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="לדוגמה: בקשה להגדלת מכסה / שאלה טכנית"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">תוכן ההודעה *</label>
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="כתוב כאן את ההודעה להנהלת החברה..."
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs leading-relaxed"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingMsg}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingMsg ? 'שולח פנייה...' : 'שלח הודעה להנהלת החברה'}</span>
              </button>
            </div>
          </form>

          {/* Tenant-Isolated Company Messages & Replies */}
          <div className="glass-card rounded-3xl p-6 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Inbox className="w-4 h-4 text-amber-400" />
                הודעות ותשובות מהחברה עבור מערכת זו ({messages.length})
              </h3>
            </div>

            {messages.length === 0 ? (
              <div className="p-6 rounded-2xl bg-black/30 border border-white/[0.06] text-center text-xs text-slate-400">
                עדיין לא נשלחו פניות ממערכת זו. ניתן לשלוח הודעה כאן או להשאיר הודעה קולית בשלוחה 6.
              </div>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto pl-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl glass-subcard border border-white/[0.08] space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            m.status === 'replied'
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                              : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                          }`}
                        >
                          {m.status === 'replied' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              נענתה מהחברה
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3" />
                              ממתינה למענה
                            </>
                          )}
                        </span>
                        <span className="font-bold text-white">{m.subject}</span>
                        <span className="text-[10px] text-slate-400">
                          ({m.source === 'phone' ? 'שלוחה טלפונית' : 'מהאתר'})
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {new Date(m.createdAt).toLocaleString('he-IL')}
                      </span>
                    </div>

                    <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {m.message}
                    </p>

                    {m.adminReply && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-extrabold text-emerald-300">
                            תשובת הנהלת החברה (מוקראת גם בשלוחה 6):
                          </span>
                          {m.repliedAt && (
                            <span className="text-slate-400 font-mono">
                              {new Date(m.repliedAt).toLocaleString('he-IL')}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-100 whitespace-pre-wrap leading-relaxed">
                          {m.adminReply}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
