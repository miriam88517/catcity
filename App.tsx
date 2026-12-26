import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { TabId } from './types';
import { Navigation } from './components/layout/Navigation';
import { EmptyState } from './components/layout/EmptyState';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { LedgerPage } from './pages/LedgerPage';
import { InvoicePage } from './pages/InvoicePage';
import { StatsPage } from './pages/StatsPage';
import { CatPage } from './pages/CatPage';
import { CatAvatar } from './components/cats/CatAvatar';

const MainShell: React.FC = () => {
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState<TabId>('ledger');

  if (!state.settings.hasCompletedOnboarding) {
    return <OnboardingFlow />;
  }

  return (
    <div className="app-shell">
      <Navigation activeTab={activeTab} onSelectTab={setActiveTab} />
      <main className="main-content">
        {/* 頂部貓咪與資源列 */}
        <div
          className="card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            padding: '12px 18px',
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CatAvatar breedId={state.settings.catBreed} size={46} equippedItems={state.equippedWardrobe} />
            <div>
              <div style={{ fontWeight: 800 }}>{state.settings.catName} 的小城市</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                連續記帳 {state.resources.streakDays} 天 · 經驗值 {state.resources.xp}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge" style={{ background: '#FFF3CD', color: '#856404' }}>
              🪙 {state.resources.coins} 金幣
            </span>
            <span className="badge" style={{ background: '#E2F0CB', color: '#3B6E22' }}>
              🧱 {state.resources.materials} 建材
            </span>
            <span className="badge" style={{ background: '#FCE4EC', color: '#AD1457' }}>
              ⭐ {state.resources.stars} 星星
            </span>
          </div>
        </div>

        {activeTab === 'ledger' && <LedgerPage />}
        {activeTab === 'city' && (
          <EmptyState
            icon="🏙️"
            title="記帳小城市建設中"
            description="記帳與整理發票獲得的金幣和建材，將用來在這裡蓋餐廳街、車站、商店街並打敗可愛的預算怪獸！"
            milestoneHint="將在 M3 里程碑完成"
          />
        )}
        {activeTab === 'invoice' && <InvoicePage />}
        {activeTab === 'cat' && <CatPage />}
        {activeTab === 'stats' && <StatsPage />}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
};

export default App;

