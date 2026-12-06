import React from 'react';
import { Shield, ShieldCheck, Save, LogOut, CheckCircle2, AlertCircle, RefreshCw, Layers, Server, Lock, Share2 } from 'lucide-react';
import { SystemData } from '../types';
import { ForumLogo } from './ForumLogo';

interface HeaderProps {
  system: SystemData | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onSave: () => void;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenConnectionTest: () => void;
  onOpenPermissions: () => void;
  isPermissionsUnlocked: boolean;
  onShareLink?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  system,
  onOpenLogin,
  onLogout,
  onSave,
  isSaving,
  hasUnsavedChanges,
  activeTab,
  setActiveTab,
  onRefresh,
  isRefreshing,
  onOpenConnectionTest,
  onOpenPermissions,
  isPermissionsUnlocked,
  onShareLink,
}) => {
  return (
    <header className="bg-slate-900/90 backdrop-blur-md border-b border-slate-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand for שלוחת ניהול פורומים */}
          <ForumLogo size="sm" subtitle="בימות המשיח" />

          {/* Center Tabs Navigation */}
          {system && (
            <nav className="hidden md:flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab('extensions')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === 'extensions'
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                ⚙️ ניהול שלוחות והתקנה
              </button>
              <button
                onClick={() => setActiveTab('voices')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === 'voices'
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                🎙️ קולות והקראה
              </button>
              <button
                onClick={() => setActiveTab('filter')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === 'filter'
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                🛡️ הגדרות הסינון ו-AI
              </button>
              <button
                onClick={() => setActiveTab('info')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === 'info'
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                🔌 פרטי השלוחה בקיצור
              </button>
            </nav>
          )}

          {/* Action buttons & Account (Scrollable horizontally if needed on smaller screens) */}
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto scroll-touch no-scrollbar py-1 shrink-0 max-w-[68%] sm:max-w-none">
            
            {/* Connection Test Button ("בדיקה") - Always visible and accessible on all screens */}
            {system && (
              <button
                type="button"
                onClick={onOpenConnectionTest}
                title="בדוק חיבור לשרתי ימות המשיח"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-300 hover:text-white rounded-xl text-xs font-bold border border-cyan-500/30 transition-all cursor-pointer shadow-sm shrink-0"
              >
                <Server className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>בדיקה</span>
              </button>
            )}

            {/* Share Link Button */}
            {onShareLink && (
              <button
                type="button"
                onClick={onShareLink}
                title="שיתוף / העתקת קישור המערכת לפתיחה בדפדפן"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-300 hover:text-white rounded-xl text-xs font-bold border border-indigo-500/40 transition-all cursor-pointer shadow-sm shrink-0"
              >
                <Share2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="hidden sm:inline">שיתוף קישור</span>
              </button>
            )}

            {system ? (
              <>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  title="רענן נתונים מימות המשיח"
                  className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
                </button>

                {/* Discreet subtle lock trigger - disguised with no label */}
                <button
                  type="button"
                  onClick={onOpenPermissions}
                  className="p-1 sm:p-1.5 text-slate-600 hover:text-slate-400 rounded-lg transition-colors cursor-pointer shrink-0 opacity-40 hover:opacity-100"
                >
                  <Lock className="w-3 h-3 text-slate-500" />
                </button>

                {/* Save button */}
                <button
                  type="button"
                  onClick={onSave}
                  disabled={isSaving}
                  className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold shadow transition-all shrink-0 ${
                    hasUnsavedChanges
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white animate-pulse'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{isSaving ? 'שומר...' : hasUnsavedChanges ? 'שמור שינויים' : 'נשמר בימות'}</span>
                  <span className="sm:hidden">{hasUnsavedChanges ? 'שמור' : 'נשמר'}</span>
                </button>

                {/* System Badge */}
                <div className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-800 px-2 sm:px-2.5 py-1.5 rounded-xl shrink-0">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <div className="flex flex-col text-right leading-none">
                    <span className="text-[9px] text-slate-400">קו:</span>
                    <span className="text-[11px] sm:text-xs font-bold text-white tracking-wider font-mono">
                      {system.sys}
                    </span>
                  </div>
                  {system.isDemo && (
                    <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1 py-0.2 rounded border border-amber-500/30">
                      דמו
                    </span>
                  )}
                </div>

                {/* Prominent Switch System / Logout Button */}
                <button
                  type="button"
                  onClick={onLogout}
                  title="החלף חיבור למערכת ימות המשיח אחרת (התנתקות)"
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-rose-950/30 hover:bg-rose-900/50 text-rose-300 hover:text-white border border-rose-500/30 hover:border-rose-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="hidden sm:inline">החלף מערכת</span>
                  <span className="sm:hidden">החלף</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all shrink-0"
              >
                <span>התחבר למערכת</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile navigation horizontal swipeable strip with ALL tabs and utility buttons */}
      {system && (
        <div className="md:hidden border-t border-slate-800/80 bg-slate-950/95 py-2 px-2.5 overflow-x-auto scroll-touch no-scrollbar whitespace-nowrap flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('extensions')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
              activeTab === 'extensions' ? 'text-indigo-200 bg-indigo-600 shadow-sm' : 'text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800'
            }`}
          >
            ⚙️ שלוחות
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('voices')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
              activeTab === 'voices' ? 'text-indigo-200 bg-indigo-600 shadow-sm' : 'text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800'
            }`}
          >
            🎙️ קולות
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('filter')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
              activeTab === 'filter' ? 'text-indigo-200 bg-indigo-600 shadow-sm' : 'text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800'
            }`}
          >
            🛡️ סינון ו-AI
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
              activeTab === 'info' ? 'text-indigo-200 bg-indigo-600 shadow-sm' : 'text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800'
            }`}
          >
            🔌 פרטי שלוחה
          </button>

          {/* Connection Test Button ("בדיקה") prominently inside the swipeable strip */}
          <button
            type="button"
            onClick={onOpenConnectionTest}
            title="בדוק חיבור לשרתי ימות המשיח"
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer shadow-sm"
          >
            <Server className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>🔍 בדיקה</span>
          </button>

          {/* Switch System Button */}
          <button
            type="button"
            onClick={onLogout}
            title="החלף חיבור למערכת אחרת"
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/40 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>החלף קו</span>
          </button>

          {/* Share Link */}
          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              title="שיתוף קישור המערכת"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-950/40 hover:bg-indigo-900/60 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>שיתוף</span>
            </button>
          )}

          {/* Discreet lock icon at the very end of the scroll strip - small and unlabelled */}
          <button
            type="button"
            onClick={onOpenPermissions}
            className="p-1.5 text-slate-700 hover:text-slate-400 transition-colors shrink-0 opacity-40 hover:opacity-90 cursor-pointer"
          >
            <Lock className="w-3 h-3 text-slate-500" />
          </button>
        </div>
      )}
    </header>
  );
};


