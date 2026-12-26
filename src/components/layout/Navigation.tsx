import React from 'react';
import { Building2, BookOpen, Receipt, Cat, BarChart3 } from 'lucide-react';
import { TabId } from '../../types';

interface NavigationProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'city', label: '城市', icon: <Building2 size={20} /> },
  { id: 'ledger', label: '記帳', icon: <BookOpen size={20} /> },
  { id: 'invoice', label: '發票', icon: <Receipt size={20} /> },
  { id: 'cat', label: '貓貓', icon: <Cat size={20} /> },
  { id: 'stats', label: '統計', icon: <BarChart3 size={20} /> },
];

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onSelectTab }) => {
  return (
    <>
      {/* 電腦版側邊導覽 */}
      <aside className="sidebar-nav" aria-label="主導覽">
        <div className="brand-title">
          <span>🐾</span>
          <span>記帳小城市</span>
        </div>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </aside>

      {/* 手機版底部導覽 */}
      <nav className="bottom-nav" aria-label="手機主導覽">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};
