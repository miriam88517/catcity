import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, getCategoryById } from '../data/categories';
import { parseQuickInput } from '../services/nlpParser';
import { PaymentMethod, Transaction, TransactionType } from '../types';

const PAYMENT_METHODS: PaymentMethod[] = [
  '現金',
  '實體刷卡',
  '感應支付',
  'LINE Pay',
  '街口支付',
  '全支付',
  '悠遊付',
  'iPASS MONEY',
  'Apple Pay',
  'Google Pay',
  'Samsung Pay',
  '銀行轉帳',
  '其他',
];

export const LedgerPage: React.FC = () => {
  const { state, addTransaction, updateTransaction, deleteTransaction } = useApp();

  // 快速輸入狀態
  const [quickText, setQuickText] = useState('');
  const quickPreview = useMemo(() => {
    if (!quickText.trim()) return null;
    return parseQuickInput(quickText, state.merchantCategoryMap);
  }, [quickText, state.merchantCategoryMap]);

  // 搜尋與篩選狀態
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterMonth, setFilterMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // 新增／編輯表單狀態
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<TransactionType>('expense');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formAmount, setFormAmount] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('food');
  const [formSubCategoryId, setFormSubCategoryId] = useState('');
  const [formMerchant, setFormMerchant] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formPayment, setFormPayment] = useState<PaymentMethod>('現金');
  const [formHasInvoice, setFormHasInvoice] = useState(false);
  const [aiSuggestedCatId, setAiSuggestedCatId] = useState<string | null>(null);

  // 刪除確認對話框
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const availableCategories = formType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const selectedCategoryObj = availableCategories.find((c) => c.id === formCategoryId) || availableCategories[0];

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPreview || quickPreview.amount === null || quickPreview.amount <= 0) return;

    // 帶入確認表單讓使用者確認或微調，或直接存檔
    addTransaction({
      date: new Date().toISOString().slice(0, 10),
      type: quickPreview.type,
      amount: quickPreview.amount,
      categoryId: quickPreview.categoryId,
      subCategoryId: quickPreview.subCategoryId,
      merchant: quickPreview.merchant,
      note: '',
      paymentMethod: '現金',
      hasInvoice: false,
    });
    setQuickText('');
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormType('expense');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormAmount('');
    setFormCategoryId('food');
    setFormSubCategoryId('food_lunch');
    setFormMerchant('');
    setFormNote('');
    setFormPayment('現金');
    setFormHasInvoice(false);
    setAiSuggestedCatId(null);
    setIsModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingId(tx.id);
    setFormType(tx.type);
    setFormDate(tx.date);
    setFormAmount(String(tx.amount));
    setFormCategoryId(tx.categoryId);
    setFormSubCategoryId(tx.subCategoryId || '');
    setFormMerchant(tx.merchant);
    setFormNote(tx.note);
    setFormPayment(tx.paymentMethod);
    setFormHasInvoice(tx.hasInvoice);
    setAiSuggestedCatId(tx.categoryId);
    setIsModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Math.round(Number(formAmount));
    if (!amountNum || amountNum <= 0) return;

    const learnMerchant = aiSuggestedCatId !== null && aiSuggestedCatId !== formCategoryId;

    if (editingId) {
      updateTransaction(
        editingId,
        {
          date: formDate,
          type: formType,
          amount: amountNum,
          categoryId: formCategoryId,
          subCategoryId: formSubCategoryId || undefined,
          merchant: formMerchant.trim() || '一般項目',
          note: formNote.trim(),
          paymentMethod: formPayment,
          hasInvoice: formHasInvoice,
        },
        learnMerchant
      );
    } else {
      addTransaction(
        {
          date: formDate,
          type: formType,
          amount: amountNum,
          categoryId: formCategoryId,
          subCategoryId: formSubCategoryId || undefined,
          merchant: formMerchant.trim() || '一般項目',
          note: formNote.trim(),
          paymentMethod: formPayment,
          hasInvoice: formHasInvoice,
        },
        learnMerchant
      );
    }
    setIsModalOpen(false);
  };

  // 篩選與依日期分組
  const filteredTransactions = useMemo(() => {
    return state.transactions.filter((tx) => {
      if (filterMonth && !tx.date.startsWith(filterMonth)) return false;
      if (filterCategory !== 'all' && tx.categoryId !== filterCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchMerchant = tx.merchant.toLowerCase().includes(q);
        const matchNote = tx.note.toLowerCase().includes(q);
        if (!matchMerchant && !matchNote) return false;
      }
      return true;
    });
  }, [state.transactions, filterMonth, filterCategory, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    for (const tx of filteredTransactions) {
      if (!groups[tx.date]) groups[tx.date] = [];
      groups[tx.date].push(tx);
    }
    return Object.entries(groups).sort(([a], [b]) => (a < b ? 1 : -1));
  }, [filteredTransactions]);

  const monthlyExpenseTotal = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [filteredTransactions]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 頂部摘要與新增按鈕 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>記帳本</h1>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
            篩選期間支出合計：<strong>NT$ {monthlyExpenseTotal.toLocaleString()}</strong>（月預算 NT${' '}
            {state.settings.monthlyBudget.toLocaleString()}）
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNewModal}>
          <Plus size={18} />
          完整記帳
        </button>
      </div>

      {/* 自然語言快速輸入 */}
      <form onSubmit={handleQuickSubmit} className="card" style={{ background: '#FFF9F0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8 }}>
          <Sparkles size={18} color="var(--coral-dark)" />
          <span>自然語言快速記帳</span>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input-field"
            style={{ flex: 1, minWidth: 220 }}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="輸入例如：午餐 120、捷運 30、全聯買菜 456"
          />
          <button
            type="submit"
            className="btn btn-mint"
            disabled={!quickPreview || !quickPreview.amount}
          >
            確認記帳
          </button>
        </div>
        {quickPreview && (
          <div style={{ marginTop: 10, fontSize: '0.88rem', color: 'var(--text-muted)', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span>
              解析結果：<strong>{quickPreview.merchant}</strong>
            </span>
            <span>
              金額：<strong>{quickPreview.amount ? `NT$ ${quickPreview.amount}` : '請輸入數字'}</strong>
            </span>
            <span className="badge">
              {getCategoryById(quickPreview.categoryId)?.icon} {getCategoryById(quickPreview.categoryId)?.name}
            </span>
            <span>（{quickPreview.reason}）</span>
          </div>
        )}
      </form>

      {/* 搜尋與篩選列 */}
      <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', padding: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--text-muted)' }} />
          <input
            className="input-field"
            style={{ paddingLeft: 36 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋店家或備註..."
          />
        </div>
        <input
          type="month"
          className="input-field"
          style={{ width: 165 }}
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
        />
        <select
          className="input-field"
          style={{ width: 160 }}
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="all">全部分類</option>
          {ALL_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.icon} {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* 明細列表（依日期分組） */}
      {groupedByDate.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
          目前沒有符合條件的記帳紀錄，試著用上方快速輸入記一筆吧！
        </div>
      ) : (
        groupedByDate.map(([date, items]) => {
          const dayExpense = items.filter((i) => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
          return (
            <div key={date} className="card" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBottom: 10,
                  marginBottom: 10,
                  borderBottom: '1px solid var(--border-soft)',
                  fontWeight: 700,
                }}
              >
                <span>{date}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  當日支出 NT$ {dayExpense.toLocaleString()}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {items.map((tx) => {
                  const cat = getCategoryById(tx.categoryId);
                  return (
                    <div
                      key={tx.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 6px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            background: cat?.color || '#EEE',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.2rem',
                          }}
                        >
                          {cat?.icon || '📝'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {tx.merchant}
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                              {cat?.name} · {tx.paymentMethod}
                            </span>
                          </div>
                          {tx.note && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{tx.note}</div>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: '1.05rem',
                            color: tx.type === 'expense' ? 'var(--text-main)' : 'var(--mint-dark)',
                          }}
                        >
                          {tx.type === 'expense' ? '-' : '+'}NT$ {tx.amount.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px' }}
                          aria-label="編輯"
                          onClick={() => openEditModal(tx)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ padding: '6px 10px' }}
                          aria-label="刪除"
                          onClick={() => setDeleteTarget(tx)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* 新增／編輯彈窗 */}
      {isModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 50,
          }}
        >
          <form onSubmit={handleSaveForm} className="card" style={{ width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ margin: '0 0 14px' }}>{editingId ? '編輯記帳' : '新增記帳'}</h2>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button
                type="button"
                className={`btn ${formType === 'expense' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setFormType('expense');
                  setFormCategoryId('food');
                }}
              >
                支出
              </button>
              <button
                type="button"
                className={`btn ${formType === 'income' ? 'btn-mint' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setFormType('income');
                  setFormCategoryId('salary');
                }}
              >
                收入
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <label>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>日期</div>
                <input type="date" className="input-field" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
              </label>
              <label>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>金額（整數元）</div>
                <input
                  type="number"
                  min={1}
                  step={1}
                  className="input-field"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="120"
                  required
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <label>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>分類</div>
                <select
                  className="input-field"
                  value={formCategoryId}
                  onChange={(e) => {
                    setFormCategoryId(e.target.value);
                    setFormSubCategoryId('');
                  }}
                >
                  {availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>子分類</div>
                <select
                  className="input-field"
                  value={formSubCategoryId}
                  onChange={(e) => setFormSubCategoryId(e.target.value)}
                  disabled={!selectedCategoryObj?.subCategories.length}
                >
                  <option value="">（無／預設）</option>
                  {selectedCategoryObj?.subCategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label style={{ display: 'block', marginBottom: 10 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>店家／項目</div>
              <input
                className="input-field"
                value={formMerchant}
                onChange={(e) => setFormMerchant(e.target.value)}
                placeholder="例如：7-11、星巴克、捷運"
                required
              />
            </label>

            <label style={{ display: 'block', marginBottom: 10 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>支付方式</div>
              <select
                className="input-field"
                value={formPayment}
                onChange={(e) => setFormPayment(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'block', marginBottom: 10 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>備註</div>
              <input className="input-field" value={formNote} onChange={(e) => setFormNote(e.target.value)} placeholder="選填" />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, cursor: 'pointer' }}>
              <input type="checkbox" checked={formHasInvoice} onChange={(e) => setFormHasInvoice(e.target.checked)} />
              <span>已附發票</span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                取消
              </button>
              <button type="submit" className="btn btn-primary">
                儲存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 刪除確認對話框 */}
      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <div className="card" style={{ maxWidth: 380, width: '100%' }}>
            <h3 style={{ margin: '0 0 8px' }}>確認刪除這筆紀錄？</h3>
            <p style={{ color: 'var(--text-muted)', margin: '0 0 18px' }}>
              {deleteTarget.date} · {deleteTarget.merchant}（NT$ {deleteTarget.amount.toLocaleString()}）
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  deleteTransaction(deleteTarget.id);
                  setDeleteTarget(null);
                }}
              >
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
