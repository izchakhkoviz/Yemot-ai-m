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
    <header className="bg-[#07090f]/90 backdrop-blur-xl border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand */}
          <ForumLogo size="sm" subtitle="השלוחה החכמה המאוחדת · בימות המשיח" />

          {/* Center Tabs Navigation */}
          {system && (
            <nav className="hidden md:flex items-center gap-1 bg-black/50 p-1 rounded-2xl border border-white/10">
              <button
                onClick={() => setActiveTab('extensions')}
                className={`px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'extensions'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-amber-200 hover:bg-white/5 font-medium'
                }`}
              >
                ניהול שלוחות והתקנה
              </button>
              <button
                onClick={() => setActiveTab('voices')}
                className={`px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'voices'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-amber-200 hover:bg-white/5 font-medium'
                }`}
              >
                קולות והקראה
              </button>
              <button
                onClick={() => setActiveTab('filter')}
                className={`px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'filter'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-amber-200 hover:bg-white/5 font-medium'
                }`}
              >
                כללי סינון ו-AI
              </button>
              <button
                onClick={() => setActiveTab('info')}
                className={`px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'info'
                    ? 'btn-glow font-extrabold'
                    : 'text-slate-400 hover:text-amber-200 hover:bg-white/5 font-medium'
                }`}
              >
                פרטי שלוחה וקוד
              </button>
            </nav>
          )}

          {/* Action buttons & Account */}
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto scroll-touch no-scrollbar py-1 shrink-0 max-w-[68%] sm:max-w-none">
            
            {system && (
              <button
                type="button"
                onClick={onOpenConnectionTest}
                title="בדוק חיבור לשרתי ימות המשיח"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-bold border border-emerald-500/30 transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>בדיקה</span>
              </button>
            )}

            {onShareLink && (
              <button
                type="button"
                onClick={onShareLink}
                title="שיתוף / העתקת קישור המערכת לפתיחה בדפדפן"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded-xl text-xs font-bold border border-amber-500/30 transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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
                  className="p-1.5 sm:p-2 text-slate-400 hover:text-amber-300 hover:bg-white/5 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
                </button>

                {/* Discreet subtle lock trigger */}
                <button
                  type="button"
                  onClick={onOpenPermissions}
                  className="p-1 sm:p-1.5 text-slate-500 hover:text-amber-300 rounded-lg transition-colors cursor-pointer shrink-0 opacity-60 hover:opacity-100"
                  title="מנהל ראשי והרשאות"
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>

                {/* Save button */}
                <button
                  type="button"
                  onClick={onSave}
                  disabled={isSaving}
                  className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                    hasUnsavedChanges
                      ? 'btn-glow font-extrabold'
                      : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold'
                  }`}
                >
                  <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{isSaving ? 'שומר...' : hasUnsavedChanges ? 'שמור שינויים' : 'נשמר בימות'}</span>
                  <span className="sm:hidden">{hasUnsavedChanges ? 'שמור' : 'נשמר'}</span>
                </button>

                {/* System Badge */}
                <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 px-2 sm:px-2.5 py-1.5 rounded-xl shrink-0">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <div className="flex flex-col text-right leading-none">
                    <span className="text-[9px] text-slate-400">קו:</span>
                    <span className="text-[11px] sm:text-xs font-bold text-white tracking-wider font-mono tabular-nums">
                      {system.sys}
                    </span>
                  </div>
                  {system.isDemo && (
                    <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1 py-0.5 rounded border border-amber-500/30">
                      דמו
                    </span>
                  )}
                </div>

                {/* Switch System / Logout Button */}
                <button
                  type="button"
                  onClick={onLogout}
                  title="החלף חיבור למערכת ימות המשיח אחרת (התנתקות)"
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-rose-950/30 hover:bg-rose-900/50 text-rose-300 hover:text-white border border-rose-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap"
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
                className="flex items-center gap-1.5 px-4 py-2 btn-glow rounded-xl text-xs transition-all shrink-0 cursor-pointer"
              >
                <span>התחבר למערכת</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile navigation strip */}
      {system && (
        <div className="md:hidden border-t border-white/10 bg-[#050609]/95 py-2 px-2.5 overflow-x-auto scroll-touch no-scrollbar whitespace-nowrap flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('extensions')}
            className={`px-3 py-1.5 rounded-xl text-xs shrink-0 whitespace-nowrap transition-all ${
              activeTab === 'extensions' ? 'btn-glow font-extrabold' : 'text-slate-400 hover:text-white bg-white/5 border border-white/10 font-bold'
            }`}
          >
            שלוחות
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('voices')}
            className={`px-3 py-1.5 rounded-xl text-xs shrink-0 whitespace-nowrap transition-all ${
              activeTab === 'voices' ? 'btn-glow font-extrabold' : 'text-slate-400 hover:text-white bg-white/5 border border-white/10 font-bold'
            }`}
          >
            קולות
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('filter')}
            className={`px-3 py-1.5 rounded-xl text-xs shrink-0 whitespace-nowrap transition-all ${
              activeTab === 'filter' ? 'btn-glow font-extrabold' : 'text-slate-400 hover:text-white bg-white/5 border border-white/10 font-bold'
            }`}
          >
            סינון ו-AI
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`px-3 py-1.5 rounded-xl text-xs shrink-0 whitespace-nowrap transition-all ${
              activeTab === 'info' ? 'btn-glow font-extrabold' : 'text-slate-400 hover:text-white bg-white/5 border border-white/10 font-bold'
            }`}
          >
            פרטי שלוחה
          </button>

          <button
            type="button"
            onClick={onOpenConnectionTest}
            title="בדוק חיבור לשרתי ימות המשיח"
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-950/40 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
          >
            <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>בדיקה</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="החלף חיבור למערכת אחרת"
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-950/40 text-rose-300 border border-rose-500/30 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>החלף קו</span>
          </button>

          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              title="שיתוף קישור המערכת"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>שיתוף</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPermissions}
            className="p-1.5 text-slate-500 hover:text-amber-300 transition-colors shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};


