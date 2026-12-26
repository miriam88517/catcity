import React, { useState } from 'react';
import { CAT_BREEDS } from '../../data/catBreeds';
import { CatBreedId } from '../../types';
import { CatAvatar } from '../cats/CatAvatar';
import { useApp } from '../../context/AppContext';

export const OnboardingFlow: React.FC = () => {
  const { completeOnboarding, addTransaction } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedBreed, setSelectedBreed] = useState<CatBreedId>('orange_tabby');
  const [catName, setCatName] = useState('小橘');
  const [monthlyBudget, setMonthlyBudget] = useState('15000');
  const [firstNote, setFirstNote] = useState('午餐 120');

  const currentBreed = CAT_BREEDS.find((b) => b.id === selectedBreed) || CAT_BREEDS[0];

  const handleFinishWithSample = () => {
    completeOnboarding(selectedBreed, catName, Number(monthlyBudget) || 15000);
    // 教學記第一筆：若使用者有輸入則記下示範消費
    const match = firstNote.match(/(\d+)/);
    const amount = match ? Number(match[1]) : 120;
    const merchant = firstNote.replace(/\d+/g, '').trim() || '午餐';
    addTransaction({
      date: new Date().toISOString().slice(0, 10),
      type: 'expense',
      amount,
      categoryId: 'food',
      subCategoryId: 'food_lunch',
      merchant,
      note: '新手教學第一筆記帳',
      paymentMethod: '現金',
      hasInvoice: false,
    });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg-cream)',
        padding: '24px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div className="card" style={{ maxWidth: 820, width: '100%' }}>
        {step === 1 && (
          <div style={{ textAlign: 'center', padding: '20px 8px' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: 8 }}>🏙️🐾</div>
            <h1 style={{ margin: '0 0 10px', fontSize: '1.8rem' }}>歡迎來到記帳小城市</h1>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: 520, margin: '0 auto 24px' }}>
              在這裡，每次認真記帳與整理發票，都能幫貓咪夥伴收集金幣與建材、建設可愛的小城市，並一起守住預算！
              <br />
              （我們獎勵「記得完整」與「守住預算」，不鼓勵多花錢喔）
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>
              前往領養中心選貓咪 →
            </button>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 style={{ margin: '0 0 6px' }}>領養中心：選擇你的貓咪夥伴</h2>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
              共有 11 種原創貓咪品種，每種都有獨特個性與小能力！
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: 12,
                maxHeight: '52vh',
                overflowY: 'auto',
                padding: 4,
              }}
            >
              {CAT_BREEDS.map((breed) => {
                const isSelected = breed.id === selectedBreed;
                return (
                  <button
                    key={breed.id}
                    type="button"
                    onClick={() => {
                      setSelectedBreed(breed.id);
                      setCatName(breed.name.replace('貓', ''));
                    }}
                    style={{
                      border: isSelected ? '2.5px solid var(--coral)' : '1.5px solid var(--border-soft)',
                      background: isSelected ? '#FFF5F0' : '#FFFFFF',
                      borderRadius: 'var(--radius-md)',
                      padding: 12,
                      textAlign: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <CatAvatar breedId={breed.id} size={74} />
                    <div style={{ fontWeight: 700, marginTop: 6 }}>{breed.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{breed.subtitle}</div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        marginTop: 6,
                        padding: '3px 6px',
                        borderRadius: 8,
                        background: 'var(--bg-soft)',
                      }}
                    >
                      {breed.ability}
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                ← 上一步
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                領養 {currentBreed.name} →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ maxWidth: 440, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <CatAvatar breedId={selectedBreed} size={108} />
              <h2 style={{ margin: '8px 0 4px' }}>幫牠取個名字並設定月預算</h2>
            </div>
            <label style={{ display: 'block', marginBottom: 14 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>貓咪名字</div>
              <input
                className="input-field"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="例如：小橘、麻糬"
              />
            </label>
            <label style={{ display: 'block', marginBottom: 20 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>每月目標預算（NT$）</div>
              <input
                className="input-field"
                type="number"
                min={0}
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="15000"
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                ← 重選品種
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(4)}>
                下一步：教學記第一筆 →
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>✏️✨</div>
            <h2 style={{ margin: '0 0 8px' }}>教學：試著記下第一筆帳</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              只要輸入「項目 + 金額」（例如：<strong>午餐 120</strong>），系統就會自動幫你拆解金額與分類！
            </p>
            <input
              className="input-field"
              value={firstNote}
              onChange={(e) => setFirstNote(e.target.value)}
              style={{ marginBottom: 18, textAlign: 'center', fontSize: '1.1rem', fontWeight: 700 }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(3)}>
                ← 上一步
              </button>
              <button type="button" className="btn btn-primary" onClick={handleFinishWithSample}>
                完成記帳並進入小城市 🎉
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
