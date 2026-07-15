import React from 'react';
import { Users, ClipboardList, Zap, Calendar, Trophy, BookOpen, Settings } from 'lucide-react';

const ALL_TABS = [
  { id: 'live', label: 'Live', icon: Zap, liveOnly: true },
  { id: 'players', label: 'Players', icon: Users },
  { id: 'session', label: 'Session', icon: ClipboardList, hideWhenLive: true },
  { id: 'matches', label: 'Matches', icon: Calendar },
  { id: 'standings', label: 'Standings', icon: Trophy },
  { id: 'history', label: 'History', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function BottomNav({ tab, setTab, hasLive }) {
  const tabs = ALL_TABS.filter(t => (t.liveOnly ? hasLive : true) && !(hasLive && t.hideWhenLive));
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 safe-bottom">
      <div className="flex overflow-x-auto">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} aria-label={t.label}
              className={`flex-1 min-w-[60px] min-h-[56px] flex flex-col items-center justify-center gap-0.5 ${active ? 'text-emerald-600' : 'text-gray-400'}`}>
              <Icon size={20} strokeWidth={active ? 2.5 : 2} />
              <span className={`text-[10px] ${active ? 'font-bold' : 'font-semibold'}`}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
