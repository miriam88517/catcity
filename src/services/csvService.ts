import { AppState, Transaction } from '../types';
import { getCategoryById } from '../data/categories';

/**
 * 匯出記帳紀錄為 UTF-8 含 BOM 的 CSV（Excel 開啟中文不亂碼）
 */
export function exportTransactionsToCSV(transactions: Transaction[]): void {
  const headers = ['日期', '類型', '金額(元)', '分類', '店家/項目', '支付方式', '綁定卡末四碼', '備註'];
  const rows = transactions.map((tx) => {
    const cat = getCategoryById(tx.categoryId);
    const cells = [
      tx.date,
      tx.type === 'expense' ? '支出' : '收入',
      String(tx.isRefund ? -tx.amount : tx.amount),
      cat?.name || tx.categoryId,
      tx.merchant,
      tx.paymentMethod,
      tx.cardLast4 || '',
      tx.note || '',
    ];
    return cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `catcity_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * 匯出 JSON 完整備份（不含任何敏感欄位）
 */
export function exportBackupJSON(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `catcity_backup_${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * 解析簡易 CSV 文字為二維陣列
 */
export function parseCSVText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  return clean.split(/\r?\n/).map((line) => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
}

/**
 * 將常見日期格式（2026/12/23、20261223、2026-12-23）正規化為 YYYY-MM-DD
 */
export function normalizeDate(raw: string): string {
  const s = raw.trim().replace(/\//g, '-');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}
