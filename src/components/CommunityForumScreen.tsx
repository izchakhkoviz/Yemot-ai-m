import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  MessageSquare,
  Star,
  ThumbsUp,
  Search,
  Plus,
  Send,
  Trophy,
  Pin,
  LogIn,
  UserPlus,
  LogOut,
  Phone,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { ForumPost, ForumTopicConfig, ForumUserPublic } from '../types';
import {
  createForumTopicPost,
  fetchForumPosts,
  loginForumAccount,
  rateForumTopicPost,
  registerForumAccount,
  replyToForumTopicPost,
} from '../api';

interface CommunityForumScreenProps {
  tenantId: string;
  token: string;
  forumUser: ForumUserPublic | null;
  forumToken: string;
  onForumAuthChange: (user: ForumUserPublic | null, sessionToken: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CommunityForumScreen: React.FC<CommunityForumScreenProps> = ({
  tenantId,
  token,
  forumUser,
  forumToken,
  onForumAuthChange,
  onNotify,
}) => {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [topics, setTopics] = useState<ForumTopicConfig[]>([]);
  const [leaderboard, setLeaderboard] = useState<ForumUserPublic[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'newest' | 'top_rated' | 'most_active'>('newest');

  // Auth box state
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null);
  const [authUsername, setAuthUsername] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Composer state
  const [showComposer, setShowComposer] = useState(false);
  const [postTopicId, setPostTopicId] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);

  // Replies & Ratings
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyFor, setSendingReplyFor] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchForumPosts({
        topicId: selectedTopicId || undefined,
        search: searchQuery.trim() || undefined,
        sort: sortMode,
      });
      setPosts(res.posts || []);
      setTopics(res.topics || []);
      setLeaderboard(res.leaderboard || []);
      if (!postTopicId && res.topics && res.topics.length > 0) {
        setPostTopicId(res.topics[0].id);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'טעינת הפורום נכשלה.');
    } finally {
      setLoading(false);
    }
  }, [selectedTopicId, searchQuery, sortMode, postTopicId, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPosts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadPosts]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUsername.trim() || !authPassword) {
      onNotify('error', 'יש להזין שם משתמש וסיסמה.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        const res = await registerForumAccount(
          {
            username: authUsername.trim(),
            displayName: authDisplayName.trim() || undefined,
            password: authPassword,
          },
          { tenantId, token }
        );
        onForumAuthChange(res.user, res.sessionToken);
        onNotify('success', `נרשמת לפורום בהצלחה, ${res.user.displayName}!`);
      } else {
        const res = await loginForumAccount({
          username: authUsername.trim(),
          password: authPassword,
        });
        onForumAuthChange(res.user, res.sessionToken);
        onNotify('success', `ברוך הבא לפורום, ${res.user.displayName}!`);
      }
      setAuthPassword('');
      setAuthMode(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'פעולת ההתחברות נכשלה.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forumToken) {
      setAuthMode('login');
      onNotify('error', 'יש להתחבר או להירשם לפורום כדי לפרסם נושא חדש.');
      return;
    }
    setCreatingPost(true);
    try {
      const res = await createForumTopicPost(forumToken, {
        topicId: postTopicId || topics[0]?.id || 'general',
        title: postTitle.trim(),
        body: postBody.trim(),
      });
      setPosts((prev) => [res.post, ...prev]);
      setPostTitle('');
      setPostBody('');
      setShowComposer(false);
      onNotify('success', res.message);
      loadPosts();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'פרסום הנושא נכשל.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleReplySubmit = async (postId: string) => {
    if (!forumToken) {
      setAuthMode('login');
      onNotify('error', 'יש להתחבר לפורום כדי להגיב.');
      return;
    }
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    setSendingReplyFor(postId);
    try {
      const res = await replyToForumTopicPost(forumToken, postId, text);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
      setExpandedPostIds((prev) => ({ ...prev, [postId]: true }));
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'שליחת התגובה נכשלה.');
    } finally {
      setSendingReplyFor(null);
    }
  };

  const handleRate = async (postId: string, payload: { stars?: number; toggleUpvote?: boolean }) => {
    if (!forumToken) {
      setAuthMode('login');
      onNotify('error', 'יש להתחבר לפורום כדי לדרג.');
      return;
    }
    try {
      const res = await rateForumTopicPost(forumToken, postId, payload);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'הדירוג נכשל.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Account Bar */}
      <section className="glass-card rounded-3xl p-6 border border-amber-400/25 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/10 to-transparent border border-amber-400/40 text-amber-300 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gold-gradient">
              פורום קהילת המשתמשים — אתר וטלפון
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              דיונים מקצועיים, טיפים, שאלות, דירוגי כוכבים וחיבור ישיר לפורום הקולי בשלוחה 8
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {forumUser ? (
            <>
              <div className="px-3.5 py-2 rounded-xl glass-subcard border border-amber-400/30 text-xs flex items-center gap-2">
                <span className="font-extrabold text-amber-300">{forumUser.displayName}</span>
                <span className="text-slate-400 font-mono">@{forumUser.username}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono tabular-nums text-[11px] font-bold">
                  {forumUser.reputation} מוניטין
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowComposer((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-glow text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{showComposer ? 'סגור עורך' : 'נושא חדש'}</span>
              </button>
              <button
                type="button"
                onClick={() => onForumAuthChange(null, '')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-slate-300 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>התנתק</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'login' ? null : 'login')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-xs font-bold text-white cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                <span>התחברות לפורום</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'register' ? null : 'register')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-glow text-xs font-extrabold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>הרשמה מהירה לפורום</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Inline Auth Form */}
      {authMode && !forumUser && (
        <form
          onSubmit={handleAuthSubmit}
          className="glass-card rounded-3xl p-6 border border-amber-400/40 space-y-4 max-w-xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white">
              {authMode === 'register'
                ? 'פתיחת פרופיל משתמש בפורום'
                : 'התחברות לחשבון הפורום שלך'}
            </h2>
            <button
              type="button"
              onClick={() => setAuthMode(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              סגור
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                שם משתמש (באנגלית/מספרים) *
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder="david_yemot"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
              />
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  שם תצוגה בקהילה
                </label>
                <input
                  type="text"
                  value={authDisplayName}
                  onChange={(e) => setAuthDisplayName(e.target.value)}
                  placeholder="דוד כהן"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
                />
              </div>
            )}

            <div className={authMode === 'register' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-bold text-slate-300 mb-1">סיסמה *</label>
              <input
                type="password"
                dir="ltr"
                required
                minLength={4}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="לפחות 4 תווים"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}
              className="text-xs text-amber-300 hover:underline cursor-pointer"
            >
              {authMode === 'register'
                ? 'כבר יש לך חשבון? לחץ להתחברות'
                : 'אין לך עדיין חשבון? הירשם כעת'}
            </button>

            <button
              type="submit"
              disabled={authBusy}
              className="px-5 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {authBusy ? 'מאמת...' : authMode === 'register' ? 'צור חשבון והיכנס' : 'התחבר'}
            </button>
          </div>
        </form>
      )}

      {/* New Post Composer */}
      {showComposer && forumUser && (
        <form
          onSubmit={handleCreatePost}
          className="glass-card rounded-3xl p-6 border border-amber-400/40 space-y-4"
        >
          <h2 className="text-base font-extrabold text-white">פתיחת דיון / שאלה חדשה בפורום</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">קטגוריה / נושא</label>
              <select
                value={postTopicId}
                onChange={(e) => setPostTopicId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs font-bold"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1">כותרת הדיון *</label>
              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="לדוגמה: טיפ מנצח להגדרת תסריט מכירה טלפוני..."
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">תוכן ההודעה *</label>
            <textarea
              rows={4}
              required
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="שתף את הקהילה בניסיון שלך, שאל שאלה או הצע רעיון..."
              className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="px-4 py-2.5 rounded-xl bg-white/[0.04] text-slate-300 text-xs font-bold cursor-pointer"
            >
              ביטול
            </button>
            <button
              type="submit"
              disabled={creatingPost}
              className="px-5 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {creatingPost ? 'מפרסם...' : 'פרסם נושא בפורום'}
            </button>
          </div>
        </form>
      )}

      {/* Topics Filter + Search + Sort */}
      <div className="glass-card rounded-2xl p-4 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedTopicId('')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              selectedTopicId === ''
                ? 'btn-glow'
                : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            כל הנושאים
          </button>
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTopicId(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                selectedTopicId === t.id
                  ? 'btn-glow'
                  : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש בדיונים, מחברים ותגובות..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl glass-input text-xs"
            />
          </div>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as 'newest' | 'top_rated' | 'most_active')}
            className="px-3.5 py-2.5 rounded-xl glass-input text-xs font-bold"
          >
            <option value="newest">מיון: הכי חדש</option>
            <option value="top_rated">מיון: מדורגים גבוה</option>
            <option value="most_active">מיון: הכי פעילים בתגובות</option>
          </select>
          <button
            type="button"
            onClick={loadPosts}
            className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 cursor-pointer"
            title="רענן פורום"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Content + Leaderboard Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {posts.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center text-xs text-slate-400">
              לא נמצאו פוסטים תואמים. הירשם או פתח נושא חדש ראשון!
            </div>
          ) : (
            posts.map((post) => {
              const expanded = Boolean(expandedPostIds[post.id]);
              const userUpvoted = forumUser ? post.upvotedBy?.includes(forumUser.id) : false;
              const myRating = forumUser ? post.ratings?.[forumUser.id] || 0 : 0;

              return (
                <article
                  key={post.id}
                  className={`glass-card rounded-3xl p-5 sm:p-6 border space-y-4 ${
                    post.pinned ? 'border-amber-400/45' : 'border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold">
                            <Pin className="w-3 h-3" />
                            נעוץ
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-amber-200 font-bold">
                          {post.topicLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          {post.source === 'phone' ? (
                            <Phone className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Globe className="w-3 h-3 text-sky-400" />
                          )}
                          {post.source === 'phone' ? 'שלוחה טלפונית' : 'אתר'}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-white">{post.title}</h3>

                      <div className="text-xs text-slate-400">
                        מאת <strong className="text-amber-300">{post.authorDisplayName}</strong> (
                        <span className="font-mono">@{post.authorUsername}</span>) ·{' '}
                        {new Date(post.createdAt).toLocaleString('he-IL')}
                      </div>
                    </div>

                    {/* Rating & Upvote Pill */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRate(post.id, { toggleUpvote: true })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          userUpvoted
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-white/[0.04] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span className="font-mono tabular-nums">{post.upvotes}</span>
                      </button>

                      <div className="px-3 py-1.5 rounded-xl glass-subcard flex items-center gap-1.5 text-xs">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span className="font-extrabold text-white font-mono tabular-nums">
                          {post.averageRating ? post.averageRating.toFixed(1) : '—'}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          ({post.ratingsCount})
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {post.body}
                  </p>

                  {/* Interactive Stars & Reply Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
                    <div className="flex items-center gap-1 text-xs">
                      <span className="text-slate-400 ml-1">דרג נושא:</span>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleRate(post.id, { stars: s })}
                          className="p-0.5 cursor-pointer"
                          title={`דרג ${s} כוכבים`}
                        >
                          <Star
                            className={`w-4 h-4 transition-colors ${
                              s <= (myRating || Math.round(post.averageRating || 0))
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-600 hover:text-amber-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPostIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {post.replies.length} תגובות {expanded ? '(הסתר)' : '(הצג והגב)'}
                      </span>
                    </button>
                  </div>

                  {/* Threaded Replies */}
                  {expanded && (
                    <div className="pt-3 border-t border-white/[0.06] space-y-3">
                      {post.replies.map((r) => (
                        <div
                          key={r.id}
                          className="p-3.5 rounded-2xl glass-subcard border border-white/[0.06] text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <div className="font-bold text-amber-300">
                              {r.authorDisplayName}{' '}
                              <span className="text-slate-500 font-mono">@{r.authorUsername}</span>
                              <span className="text-slate-500 mr-1.5">
                                ({r.source === 'phone' ? 'מהטלפון' : 'מהאתר'})
                              </span>
                            </div>
                            <span className="text-slate-500 font-mono">
                              {new Date(r.createdAt).toLocaleString('he-IL')}
                            </span>
                          </div>
                          <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                            {r.body}
                          </p>
                        </div>
                      ))}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={replyDrafts[post.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder={
                            forumUser
                              ? 'כתוב תגובה לדיון...'
                              : 'התחבר למעלה כדי להוסיף תגובה...'
                          }
                          className="flex-1 px-3.5 py-2.5 rounded-xl glass-input text-xs"
                        />
                        <button
                          type="button"
                          disabled={sendingReplyFor === post.id}
                          onClick={() => handleReplySubmit(post.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-glow text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{sendingReplyFor === post.id ? '...' : 'הגב'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Reputation Leaderboard Sidebar */}
        <aside className="lg:col-span-4 glass-card rounded-3xl p-5 border border-amber-400/25 space-y-4">
          <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-extrabold text-white">מובילי הקהילה והמוניטין</h2>
          </div>

          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-400">המובילים הראשונים יופיעו מיד לאחר ההרשמה.</p>
          ) : (
            <div className="space-y-2.5">
              {leaderboard.map((u, idx) => (
                <div
                  key={u.id}
                  className="p-3 rounded-xl glass-subcard flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-300 font-mono font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="truncate">
                      <div className="font-bold text-white truncate">{u.displayName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        @{u.username} · {u.postsCount} נושאים
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-extrabold text-emerald-300 tabular-nums shrink-0">
                    {u.reputation}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-[11px] text-slate-200 leading-relaxed space-y-1">
            <div className="font-bold text-amber-300">גישה טלפונית מלאה (שלוחה 8):</div>
            <p>
              כל נושא, תגובה ודירוג בפורום מסונכרן בזמן אמת גם עם פורום המשתמשים הקולי שבשלוחה 8
              במערכת ימות המשיח!
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
