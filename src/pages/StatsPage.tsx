import React, { useMemo, useState } from 'react';
import { Download, Upload, CreditCard as CardIcon, Coins, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXPENSE_CATEGORIES, getCategoryById } from '../data/categories';
import { calculateCardSummary } from '../services/cashbackEngine';
import { exportBackupJSON, exportTransactionsToCSV, normalizeDate, parseCSVText } from '../services/csvService';
import { getCardTxUniqueKey } from '../services/deduplication';
import { suggestCategory } from '../services/nlpParser';
import { AppState, PaymentMethod } from '../types';

type StatsSubTab = 'budget' | 'cards' | 'cashback' | 'points';

interface PendingCardTx {
  key: string;
  date: string;
  merchant: string;
  amount: number;
  last4: string;
  isRefund: boolean;
  categoryId: string;
  paymentMethod: PaymentMethod;
}

export const StatsPage: React.FC = () => {
  const {
    state,
    addTransaction,
    addCreditCard,
    payCreditCard,
    addPointsLedger,
    updatePointsStatus,
    restoreBackup,
  } = useApp();

  const [subTab, setSubTab] = useState<StatsSubTab>('budget');
  const [msg, setMsg] = useState<string | null>(null);

  // 信用卡 CSV 匯入預覽與待確認
  const [pendingCardTxs, setPendingCardTxs] = useState<PendingCardTx[]>([]);

  // 新增信用卡表單
  const [newBank, setNewBank] = useState('');
  const [newCardName, setNewCardName] = useState('');
  const [newLast4, setNewLast4] = useState('');
  const [newLimit, setNewLimit] = useState('50000');

  // 點數手動新增
  const [ptProgramId, setPtProgramId] = useState(state.pointsPrograms[0]?.id || 'pts_line');
  const [ptAmount, setPtAmount] = useState('');
  const [ptSource, setPtSource] = useState('手動登錄');

  const currentMonth = new Date().toISOString().slice(0, 7);

  // 本月收支統計（退款沖銷不計為收入）
  const monthlyStats = useMemo(() => {
    const monthTxs = state.transactions.filter((t) => t.date.startsWith(currentMonth));
    const expense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + (t.isRefund ? -t.amount : t.amount), 0);
    const income = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);

    const byCategory: Record<string, number> = {};
    for (const t of monthTxs) {
      if (t.type !== 'expense') continue;
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + (t.isRefund ? -t.amount : t.amount);
    }

    return { expense, income, balance: income - expense, byCategory };
  }, [state.transactions, currentMonth]);

  // 卡片回饋摘要
  const cardSummaries = useMemo(() => {
    return state.creditCards.map((card) =>
      calculateCardSummary(card, state.cashbackRules, state.transactions)
    );
  }, [state.creditCards, state.cashbackRules, state.transactions]);

  // 點數寶庫摘要
  const pointsSummary = useMemo(() => {
    const now = Date.now();
    const in30Days = now + 30 * 86400000;
    let totalEstimatedNtd = 0;
    let expiringSoonCount = 0;

    const byProgram = state.pointsPrograms.map((prog) => {
      const entries = state.pointsLedger.filter((e) => e.programId === prog.id);
      const balance = entries
        .filter((e) => e.status === '已入帳' || e.status === '已兌換' || e.status === '已過期')
        .reduce((s, e) => s + e.points, 0);
      const pending = entries
        .filter((e) => e.status === '待入帳')
        .reduce((s, e) => s + e.points, 0);
      const expiringSoon = entries
        .filter((e) => {
          if (e.status !== '已入帳' || !e.expiryDate) return false;
          const t = new Date(e.expiryDate).getTime();
          return t >= now && t <= in30Days;
        })
        .reduce((s, e) => s + e.points, 0);

      if (expiringSoon > 0) expiringSoonCount++;
      totalEstimatedNtd += Math.round(Math.max(0, balance) * prog.ntdPerPoint);

      return { prog, balance, pending, expiringSoon };
    });

    return { byProgram, totalEstimatedNtd, expiringSoonCount };
  }, [state.pointsPrograms, state.pointsLedger]);

  // 匯入信用卡 CSV 帳單
  const handleCardCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSVText(text);
    if (rows.length < 2) {
      setMsg('❌ 帳單 CSV 內容為空');
      return;
    }

    const header = rows[0].map((h) => h.toLowerCase());
    const idxDate = header.findIndex((h) => h.includes('交易日') || h.includes('date'));
    const idxMerchant = header.findIndex((h) => h.includes('商店') || h.includes('說明') || h.includes('merchant'));
    const idxAmt = header.findIndex((h) => h.includes('金額') || h.includes('amount'));
    const idxLast4 = header.findIndex((h) => h.includes('末四碼') || h.includes('last4'));

    const existingKeys = new Set(
      state.transactions
        .filter((t) => t.linkedCardTxKey)
        .map((t) => t.linkedCardTxKey as string)
    );

    const parsed: PendingCardTx[] = [];
    let skippedDup = 0;

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const date = normalizeDate(r[idxDate >= 0 ? idxDate : 0] || '');
      const merchant = (r[idxMerchant >= 0 ? idxMerchant : 1] || '信用卡消費').trim();
      const rawAmt = Number((r[idxAmt >= 0 ? idxAmt : 2] || '0').replace(/[^\d.-]/g, ''));
      if (!rawAmt) continue;
      const isRefund = rawAmt < 0 || merchant.includes('退款');
      const amount = Math.round(Math.abs(rawAmt));
      const last4 = (r[idxLast4 >= 0 ? idxLast4 : 3] || '8888').slice(-4);

      const key = getCardTxUniqueKey(last4, date, amount, merchant);
      if (existingKeys.has(key) || parsed.some((p) => p.key === key)) {
        skippedDup++;
        continue;
      }

      const ai = suggestCategory(merchant, 'expense', state.merchantCategoryMap);
      const pm: PaymentMethod = merchant.toLowerCase().includes('line')
        ? 'LINE Pay'
        : merchant.includes('街口')
          ? '街口支付'
          : '實體刷卡';

      parsed.push({
        key,
        date,
        merchant,
        amount,
        last4,
        isRefund,
        categoryId: ai.categoryId,
        paymentMethod: pm,
      });
    }

    setPendingCardTxs(parsed);
    setMsg(`📄 帳單預覽：解析 ${parsed.length} 筆新交易，自動略過 ${skippedDup} 筆重複交易`);
    e.target.value = '';
  };

  const confirmPendingCardTx = (item: PendingCardTx) => {
    const matchedCard = state.creditCards.find((c) => c.last4 === item.last4);
    addTransaction({
      date: item.date,
      type: 'expense',
      amount: item.amount,
      categoryId: item.categoryId,
      merchant: item.merchant,
      note: item.isRefund ? '信用卡退款沖銷' : '信用卡帳單匯入',
      paymentMethod: item.paymentMethod,
      cardId: matchedCard?.id,
      cardLast4: item.last4,
      isRefund: item.isRefund,
      hasInvoice: false,
      linkedCardTxKey: item.key,
    });
    setPendingCardTxs((prev) => prev.filter((p) => p.key !== item.key));
  };

  // JSON 備份還原
  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppState;
      if (!parsed || !Array.isArray(parsed.transactions)) {
        setMsg('❌ 備份檔格式不正確');
        return;
      }
      restoreBackup(parsed);
      setMsg('✅ 已成功還原 JSON 備份！');
    } catch {
      setMsg('❌ 讀取備份檔失敗');
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>統計、信用卡與點數寶庫</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-mint"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              const demoTxs = [
                {
                  id: 'demo_tx_1',
                  date: today,
                  type: 'expense' as const,
                  amount: 120,
                  categoryId: 'food',
                  merchant: 'Demo 美味便當',
                  note: 'Demo 範例',
                  paymentMethod: '現金' as const,
                  hasInvoice: true,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
                {
                  id: 'demo_tx_2',
                  date: today,
                  type: 'expense' as const,
                  amount: 35,
                  categoryId: 'transport',
                  merchant: 'Demo 捷運通勤',
                  note: 'Demo 範例',
                  paymentMethod: '悠遊付' as const,
                  hasInvoice: false,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              ];
              const existingIds = new Set(state.transactions.map((t) => t.id));
              const toAdd = demoTxs.filter((d) => !existingIds.has(d.id));
              restoreBackup({ ...state, transactions: [...toAdd, ...state.transactions] });
              setMsg(`✅ 已載入 ${toAdd.length} 筆 Demo 範例資料（不影響您原有的真實資料）`);
            }}
          >
            載入 Demo 資料
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              const cleaned = state.transactions.filter((t) => !t.id.startsWith('demo_'));
              restoreBackup({ ...state, transactions: cleaned });
              setMsg('🧹 已清除 Demo 範例資料，您的真實記帳資料已完整保留！');
            }}
          >
            清除 Demo 資料
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => exportTransactionsToCSV(state.transactions)}>
            <Download size={16} />
            匯出 CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => exportBackupJSON(state)}>
            <Download size={16} />
            JSON 備份
          </button>
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            <Upload size={16} />
            還原備份
            <input type="file" accept=".json" onChange={handleRestoreJson} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      {/* 子分頁切換 */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[
          { id: 'budget' as const, label: '📊 預算與統計' },
          { id: 'cards' as const, label: '💳 信用卡帳單' },
          { id: 'cashback' as const, label: '🎁 回饋額度追蹤' },
          { id: 'points' as const, label: '🪙 點數寶庫' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn ${subTab === t.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="card" style={{ padding: '12px 16px', background: '#FFF9F0', fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* 1. 預算與統計 */}
      {subTab === 'budget' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div className="card">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>本月總支出</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4 }}>
                NT$ {monthlyStats.expense.toLocaleString()}
              </div>
            </div>
            <div className="card">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>本月總收入</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4, color: 'var(--mint-dark)' }}>
                NT$ {monthlyStats.income.toLocaleString()}
              </div>
            </div>
            <div className="card">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>本月結餘</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4 }}>
                NT$ {monthlyStats.balance.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 10px' }}>月預算使用率</h3>
            {(() => {
              const ratio = state.settings.monthlyBudget > 0 ? monthlyStats.expense / state.settings.monthlyBudget : 0;
              const pct = Math.min(100, Math.round(ratio * 100));
              return (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>
                      已用 NT$ {monthlyStats.expense.toLocaleString()} / 預算 NT${' '}
                      {state.settings.monthlyBudget.toLocaleString()}
                    </span>
                    <strong>{pct}%</strong>
                  </div>
                  <div style={{ height: 14, background: 'var(--bg-soft)', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: pct >= 100 ? 'var(--danger)' : pct >= 80 ? 'var(--butter)' : 'var(--mint-dark)',
                      }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 12px' }}>各分類支出分布</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const spent = monthlyStats.byCategory[cat.id] || 0;
                if (spent === 0) return null;
                const pct = monthlyStats.expense > 0 ? Math.round((spent / monthlyStats.expense) * 100) : 0;
                return (
                  <div key={cat.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: 4 }}>
                      <span>
                        {cat.icon} {cat.name}
                      </span>
                      <span>
                        NT$ {spent.toLocaleString()}（{pct}%）
                      </span>
                    </div>
                    <div style={{ height: 8, background: 'var(--bg-soft)', borderRadius: 999 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: cat.color, borderRadius: 999 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. 信用卡帳單 */}
      {subTab === 'cards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: '0 0 4px' }}>信用卡帳單匯入與管理</h3>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                第一版以手動輸入與本機 CSV 帳單匯入為準，絕不保存完整卡號、CVV 或網銀密碼。
              </div>
            </div>
            <label className="btn btn-mint" style={{ cursor: 'pointer' }}>
              <Upload size={16} />
              匯入銀行 CSV 帳單
              <input type="file" accept=".csv" onChange={handleCardCsvUpload} style={{ display: 'none' }} />
            </label>
          </div>

          {pendingCardTxs.length > 0 && (
            <div className="card" style={{ background: '#FFF9F0' }}>
              <h3 style={{ margin: '0 0 10px' }}>帳單匯入待確認清單（{pendingCardTxs.length}）</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pendingCardTxs.map((item) => (
                  <div
                    key={item.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      padding: 10,
                      background: '#FFF',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div>
                      <strong>{item.merchant}</strong> · {item.date} · 末四碼 {item.last4}
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {item.isRefund ? '退款沖銷' : '消費'} NT$ {item.amount.toLocaleString()} · {item.paymentMethod} · AI 建議：
                        {getCategoryById(item.categoryId)?.name}
                      </div>
                    </div>
                    <button type="button" className="btn btn-primary" onClick={() => confirmPendingCardTx(item)}>
                      <CheckCircle2 size={15} />
                      確認入帳
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {cardSummaries.map(({ card, totalSpentThisCycle, remainingCreditLimit }) => {
              const unpaid = Math.max(0, totalSpentThisCycle - card.paidAmountThisCycle);
              return (
                <div key={card.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>
                      <CardIcon size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      {card.bank} {card.name}
                    </strong>
                    <span className="badge">末四碼 {card.last4}</span>
                  </div>
                  <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>本期已刷：NT$ {totalSpentThisCycle.toLocaleString()}</div>
                    <div>已繳金額：NT$ {card.paidAmountThisCycle.toLocaleString()}</div>
                    <div>
                      本期未繳：<strong>NT$ {unpaid.toLocaleString()}</strong>
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      剩餘額度：NT$ {remainingCreditLimit.toLocaleString()}（結帳日 {card.closingDay} 日 / 繳款日 {card.dueDay} 日）
                    </div>
                  </div>
                  {unpaid > 0 && (
                    <button
                      type="button"
                      className="btn btn-mint"
                      style={{ marginTop: 10, width: '100%' }}
                      onClick={() => {
                        payCreditCard(card.id, unpaid);
                        setMsg(`✅ 已登記繳清 ${card.name} 本期卡費 NT$ ${unpaid.toLocaleString()}（僅更新繳款狀態，不重複計支出）`);
                      }}
                    >
                      登記繳清本期卡費（不重複計支出）
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 新增信用卡 */}
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBank.trim() || !newCardName.trim() || newLast4.length !== 4) return;
              addCreditCard({
                bank: newBank.trim(),
                name: newCardName.trim(),
                last4: newLast4,
                creditLimit: Number(newLimit) || 50000,
                closingDay: 25,
                dueDay: 10,
              });
              setNewBank('');
              setNewCardName('');
              setNewLast4('');
              setMsg('✅ 已新增信用卡（僅保存非敏感欄位）');
            }}
          >
            <h3 style={{ margin: '0 0 10px' }}>新增信用卡（僅存末四碼等非敏感欄位）</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              <input className="input-field" placeholder="銀行名稱" value={newBank} onChange={(e) => setNewBank(e.target.value)} required />
              <input className="input-field" placeholder="卡片名稱" value={newCardName} onChange={(e) => setNewCardName(e.target.value)} required />
              <input className="input-field" placeholder="末四碼 (4碼)" maxLength={4} value={newLast4} onChange={(e) => setNewLast4(e.target.value.replace(/\D/g, ''))} required />
              <input className="input-field" type="number" placeholder="信用額度" value={newLimit} onChange={(e) => setNewLimit(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }}>
              新增卡片
            </button>
          </form>
        </div>
      )}

      {/* 3. 回饋額度追蹤 */}
      {subTab === 'cashback' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ background: '#F4FAFF' }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>電子支付與信用卡回饋額度追蹤</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              所有回饋金額皆為「預估，以銀行帳單為準」。接近或超過上限時僅提醒避開無回饋刷卡，不鼓勵多消費。
            </div>
          </div>

          {cardSummaries.map(({ card, ruleUsages }) => (
            <div key={card.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>
                  {card.bank} {card.name}（末四碼 {card.last4}）
                </h3>
                {card.id === 'card_sample_8888' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      addTransaction({
                        date: new Date().toISOString().slice(0, 10),
                        type: 'expense',
                        amount: 2000,
                        categoryId: 'shopping',
                        merchant: 'LINE Pay 測試消費 2000',
                        note: '測試超過 NT$10,000 上限',
                        paymentMethod: 'LINE Pay',
                        cardId: 'card_sample_8888',
                        cardLast4: '8888',
                        hasInvoice: false,
                      });
                      setMsg('✅ 已新增一筆 LINE Pay NT$ 2,000 消費，請查看下方回饋額度變化！');
                    }}
                  >
                    + 測試再刷 LINE Pay NT$ 2,000
                  </button>
                )}
              </div>

              {ruleUsages.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>尚未設定回饋規則。</div>
              ) : (
                ruleUsages.map((ru) => {
                  const pct = Math.min(100, Math.round(ru.usageRatio * 100));
                  const barColor =
                    ru.alertLevel === 'exhausted_100'
                      ? 'var(--danger)'
                      : ru.alertLevel === 'warning_90'
                        ? '#F28482'
                        : ru.alertLevel === 'warning_80'
                          ? 'var(--butter)'
                          : 'var(--mint-dark)';

                  return (
                    <div key={ru.rule.id} style={{ padding: 12, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)', marginBottom: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: 6 }}>
                        <span>
                          {ru.rule.name}（基本 {ru.rule.baseRate * 100}% + 加碼 {ru.rule.bonusRate * 100}%）
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div style={{ height: 12, background: '#FFF', borderRadius: 999, overflow: 'hidden', marginBottom: 8 }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: barColor }} />
                      </div>
                      <div style={{ fontSize: '0.88rem', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                        <span>已刷：NT$ {ru.usedSpend.toLocaleString()}</span>
                        <span>剩餘加碼額度：NT$ {ru.remainingSpendCap.toLocaleString()}</span>
                        <span>
                          預估已賺回饋：<strong>NT$ {ru.estimatedReward.toLocaleString()}</strong>（預估，以銀行帳單為準）
                        </span>
                      </div>
                      {ru.alertLevel !== 'normal' && (
                        <div style={{ marginTop: 8, fontSize: '0.85rem', fontWeight: 700, color: ru.alertLevel === 'exhausted_100' ? 'var(--danger)' : '#B7791F' }}>
                          <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                          {ru.alertLevel === 'exhausted_100'
                            ? '加碼回饋已用完！超過部分僅剩基本回饋，建議改用其他尚有額度的卡片（如：小城現金卡 1234）。'
                            : '回饋額度即將達上限，請留意後續刷卡規劃。'}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      )}

      {/* 4. 點數寶庫 */}
      {subTab === 'points' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ background: '#FFF9F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>點數估計總價值（不計入收入與支出）</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                  約 NT$ {pointsSummary.totalEstimatedNtd.toLocaleString()}（估計）
                </div>
              </div>
              {pointsSummary.expiringSoonCount > 0 && (
                <span className="badge" style={{ background: '#FDE8E8', color: 'var(--danger)' }}>
                  ⚠️ 有 {pointsSummary.expiringSoonCount} 項點數將於 30 天內到期
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            {pointsSummary.byProgram.map(({ prog, balance, pending, expiringSoon }) => (
              <div key={prog.id} className="card">
                <div style={{ fontWeight: 800, marginBottom: 6 }}>
                  <Coins size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {prog.name}
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>
                  {balance.toLocaleString()} {prog.unit}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  待入帳：{pending.toLocaleString()} {prog.unit}
                </div>
                {expiringSoon > 0 && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--danger)', marginTop: 4, fontWeight: 700 }}>
                    30 天內到期：{expiringSoon.toLocaleString()} {prog.unit}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              const pts = Math.round(Number(ptAmount));
              if (!pts) return;
              addPointsLedger({
                programId: ptProgramId,
                date: new Date().toISOString().slice(0, 10),
                points: pts,
                status: '已入帳',
                source: ptSource.trim() || '手動登錄',
                note: '手動新增點數異動',
              });
              setPtAmount('');
              setMsg('✅ 已記錄點數異動（不影響收支統計）');
            }}
          >
            <h3 style={{ margin: '0 0 10px' }}>手動新增點數異動</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select className="input-field" style={{ width: 160 }} value={ptProgramId} onChange={(e) => setPtProgramId(e.target.value)}>
                {state.pointsPrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                className="input-field"
                style={{ width: 140 }}
                placeholder="點數 (負數為兌換)"
                value={ptAmount}
                onChange={(e) => setPtAmount(e.target.value)}
                required
              />
              <input
                className="input-field"
                style={{ flex: 1, minWidth: 160 }}
                placeholder="來源說明"
                value={ptSource}
                onChange={(e) => setPtSource(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                新增異動
              </button>
            </div>
          </form>

          <div className="card">
            <h3 style={{ margin: '0 0 10px' }}>點數異動明細</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.pointsLedger.map((entry) => {
                const prog = state.pointsPrograms.find((p) => p.id === entry.programId);
                return (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--border-soft)',
                    }}
                  >
                    <div>
                      <strong>{prog?.name}</strong> · {entry.source}（{entry.date}）
                      {entry.expiryDate && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                          到期日：{entry.expiryDate}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>
                        {entry.points > 0 ? `+${entry.points}` : entry.points} {prog?.unit}
                      </strong>
                      {entry.status === '待入帳' ? (
                        <button
                          type="button"
                          className="btn btn-mint"
                          style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                          onClick={() => updatePointsStatus(entry.id, '已入帳')}
                        >
                          標記已入帳
                        </button>
                      ) : (
                        <span className="badge">{entry.status}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
