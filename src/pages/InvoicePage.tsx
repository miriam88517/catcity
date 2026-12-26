import React, { useState } from 'react';
import { QrCode, Upload, Plus, Trophy, CheckCircle2, Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXPENSE_CATEGORIES, getCategoryById } from '../data/categories';
import { suggestCategory } from '../services/nlpParser';
import { normalizeDate, parseCSVText } from '../services/csvService';
import { findMatchingTransaction } from '../services/deduplication';

export const InvoicePage: React.FC = () => {
  const { state, addInvoice, confirmInvoiceToLedger, checkInvoicePrizes } = useApp();

  // 手動輸入表單
  const [invNum, setInvNum] = useState('');
  const [invDate, setInvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invSeller, setInvSeller] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invNote, setInvNote] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // QR 掃描／字串解析
  const [qrInput, setQrInput] = useState('');
  const [showQrBox, setShowQrBox] = useState(false);

  // 對獎號碼
  const [winNumsInput, setWinNumsInput] = useState('123, 456, 789');

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = invNum.trim().toUpperCase();
    if (!/^[A-Z]{2}\d{8}$/.test(cleanNum)) {
      setFeedbackMsg('❌ 發票號碼格式錯誤，須為 2 碼英文字母 + 8 碼數字（例如 AB12345678）');
      return;
    }
    const amt = Math.round(Number(invAmount));
    if (!amt || amt <= 0) {
      setFeedbackMsg('❌ 請輸入正確的發票金額');
      return;
    }

    const ai = suggestCategory(invSeller, 'expense', state.merchantCategoryMap);
    const res = addInvoice({
      invoiceNumber: cleanNum,
      date: invDate,
      seller: invSeller.trim() || '一般店家',
      amount: amt,
      source: '紙本手動',
      categoryId: ai.categoryId,
      status: '待確認',
      note: invNote.trim(),
    });

    if (res.added) {
      setFeedbackMsg(`✅ 已登錄發票 ${cleanNum}（+1 顆星星），請於下方待確認清單確認轉入記帳！`);
      setInvNum('');
      setInvSeller('');
      setInvAmount('');
      setInvNote('');
    } else {
      setFeedbackMsg(`⚠️ ${res.reason}`);
    }
  };

  // 解析台灣電子發票證明聯左方 QR Code（前 10 碼發票號碼 + 7 碼民國年YYYMMDD + 4 碼隨機碼 + 8 碼未稅 + 8 碼含稅十六進位）
  const handleParseQr = () => {
    const raw = qrInput.trim();
    if (raw.length < 37 || !/^[A-Za-z]{2}\d{8}/.test(raw)) {
      setFeedbackMsg('⚠️ QR Code 格式無法辨識，請改用手動輸入');
      return;
    }
    const number = raw.slice(0, 10).toUpperCase();
    const rocYear = Number(raw.slice(10, 13)) + 1911;
    const month = raw.slice(13, 15);
    const day = raw.slice(15, 17);
    const hexTotal = raw.slice(29, 37);
    const totalAmount = parseInt(hexTotal, 16);

    setInvNum(number);
    setInvDate(`${rocYear}-${month}-${day}`);
    if (!Number.isNaN(totalAmount) && totalAmount > 0) {
      setInvAmount(String(totalAmount));
    }
    setShowQrBox(false);
    setQrInput('');
    setFeedbackMsg(`📷 已從 QR Code 帶入發票 ${number}，請補充店家後儲存`);
  };

  // 財政部雲端發票 CSV 匯入
  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSVText(text);
    if (rows.length < 2) {
      setFeedbackMsg('❌ CSV 檔案內容為空或格式不正確');
      return;
    }

    const header = rows[0].map((h) => h.toLowerCase());
    const idxNum = header.findIndex((h) => h.includes('發票號碼') || h.includes('number'));
    const idxDate = header.findIndex((h) => h.includes('日期') || h.includes('date'));
    const idxSeller = header.findIndex((h) => h.includes('賣方') || h.includes('商店') || h.includes('seller'));
    const idxAmt = header.findIndex((h) => h.includes('金額') || h.includes('amount'));

    let addedCount = 0;
    let dupCount = 0;

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const num = (r[idxNum >= 0 ? idxNum : 0] || '').trim().toUpperCase();
      if (!/^[A-Z]{2}\d{8}$/.test(num)) continue;
      const date = normalizeDate(r[idxDate >= 0 ? idxDate : 1] || '');
      const seller = (r[idxSeller >= 0 ? idxSeller : 2] || '雲端發票店家').trim();
      const amount = Math.round(Number((r[idxAmt >= 0 ? idxAmt : 3] || '0').replace(/[^\d.-]/g, '')));
      if (amount <= 0) continue;

      const ai = suggestCategory(seller, 'expense', state.merchantCategoryMap);
      const res = addInvoice({
        invoiceNumber: num,
        date,
        seller,
        amount,
        source: 'CSV 匯入',
        categoryId: ai.categoryId,
        status: '待確認',
        note: '財政部雲端發票 CSV 匯入',
      });
      if (res.added) addedCount++;
      else dupCount++;
    }

    setFeedbackMsg(`📄 CSV 匯入完成：新增 ${addedCount} 筆，略過重複 ${dupCount} 筆`);
    e.target.value = '';
  };

  const handlePrizeCheck = () => {
    const nums = winNumsInput.split(/[,，\s]+/).filter(Boolean);
    const wins = checkInvoicePrizes(nums);
    setFeedbackMsg(wins > 0 ? `🎉 恭喜！共有 ${wins} 張發票對中獎項！` : '已比對所有發票，這次尚未中獎，繼續加油！');
  };

  const pendingInvoices = state.invoices.filter((i) => i.status === '待確認');
  const organizedInvoices = state.invoices.filter((i) => i.status !== '待確認');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>發票整理站</h1>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 4 }}>
            支援紙本手動輸入、QR Code 掃碼解析、財政部雲端發票 CSV 匯入（已累積 ⭐ {state.resources.stars} 顆星星）
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setShowQrBox((v) => !v)}>
            <QrCode size={17} />
            QR 掃碼解析
          </button>
          <label className="btn btn-mint" style={{ cursor: 'pointer' }}>
            <Upload size={17} />
            匯入雲端發票 CSV
            <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      {feedbackMsg && (
        <div className="card" style={{ padding: '12px 16px', background: '#FFF9F0', fontWeight: 600 }}>
          {feedbackMsg}
        </div>
      )}

      {showQrBox && (
        <div className="card" style={{ background: '#F4FAFF' }}>
          <h3 style={{ margin: '0 0 8px' }}>證明聯 QR Code 解析</h3>
          <p style={{ margin: '0 0 10px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            貼上電子發票左方 QR Code 掃描字串（例如：<code>AB12345678115122312340000007800000078</code>），系統將自動帶入欄位。
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input-field"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="貼上 QR Code 內容..."
            />
            <button type="button" className="btn btn-primary" onClick={handleParseQr}>
              解析帶入
            </button>
          </div>
        </div>
      )}

      {/* 紙本手動輸入 */}
      <form onSubmit={handleManualAdd} className="card">
        <h3 style={{ margin: '0 0 12px' }}>紙本發票手動登錄</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <input
            className="input-field"
            value={invNum}
            onChange={(e) => setInvNum(e.target.value)}
            placeholder="發票號碼 (如 AB12345678)"
            maxLength={10}
            required
          />
          <input type="date" className="input-field" value={invDate} onChange={(e) => setInvDate(e.target.value)} required />
          <input
            className="input-field"
            value={invSeller}
            onChange={(e) => setInvSeller(e.target.value)}
            placeholder="賣方／店家名稱"
            required
          />
          <input
            type="number"
            min={1}
            className="input-field"
            value={invAmount}
            onChange={(e) => setInvAmount(e.target.value)}
            placeholder="金額 (NT$)"
            required
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 10 }}>
          <input
            className="input-field"
            style={{ maxWidth: 360 }}
            value={invNote}
            onChange={(e) => setInvNote(e.target.value)}
            placeholder="備註（選填）"
          />
          <button type="submit" className="btn btn-primary">
            <Plus size={17} />
            登錄發票
          </button>
        </div>
      </form>

      {/* 待確認清單 */}
      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>待確認清單（{pendingInvoices.length}）</h3>
        {pendingInvoices.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>目前沒有待確認的發票。</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pendingInvoices.map((inv) => {
              const matchTx = findMatchingTransaction(state.transactions, inv.date, inv.amount, inv.seller);
              return (
                <div
                  key={inv.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: 12,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-soft)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {inv.invoiceNumber} · {inv.seller}（NT$ {inv.amount.toLocaleString()}）
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {inv.date} · 來源：{inv.source} · AI 建議：{getCategoryById(inv.categoryId)?.icon}{' '}
                      {getCategoryById(inv.categoryId)?.name}
                    </div>
                    {matchTx && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--mint-dark)', marginTop: 4 }}>
                        <Link2 size={13} style={{ verticalAlign: 'middle' }} /> 發現相近記帳「{matchTx.merchant}」，可合併避免重複計支出
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select
                      className="input-field"
                      style={{ width: 130, padding: '6px 10px' }}
                      defaultValue={inv.categoryId}
                      id={`cat_${inv.id}`}
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.icon} {c.name}
                        </option>
                      ))}
                    </select>
                    {matchTx ? (
                      <button
                        type="button"
                        className="btn btn-mint"
                        onClick={() => confirmInvoiceToLedger(inv.id, inv.categoryId, matchTx.id)}
                      >
                        配對合併
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const sel = document.getElementById(`cat_${inv.id}`) as HTMLSelectElement | null;
                          confirmInvoiceToLedger(inv.id, sel?.value || inv.categoryId);
                        }}
                      >
                        <CheckCircle2 size={16} />
                        確認轉記帳
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 手動對獎與已整理發票 */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>已整理發票與對獎（{organizedInvoices.length}）</h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="input-field"
              style={{ width: 200, padding: '8px 10px' }}
              value={winNumsInput}
              onChange={(e) => setWinNumsInput(e.target.value)}
              placeholder="輸入末三碼，逗號分隔"
            />
            <button type="button" className="btn btn-secondary" onClick={handlePrizeCheck}>
              <Trophy size={16} />
              一鍵對獎
            </button>
          </div>
        </div>
        {organizedInvoices.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>尚無已整理發票。</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {organizedInvoices.map((inv) => (
              <div
                key={inv.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--border-soft)',
                }}
              >
                <span>
                  <strong>{inv.invoiceNumber}</strong> · {inv.date} · {inv.seller}
                </span>
                <span>
                  NT$ {inv.amount.toLocaleString()}{' '}
                  <span
                    className="badge"
                    style={{
                      background: inv.status === '中獎' ? '#FFF3CD' : 'var(--bg-soft)',
                      color: inv.status === '中獎' ? '#856404' : 'var(--text-main)',
                    }}
                  >
                    {inv.status}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
