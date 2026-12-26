import { Invoice, Transaction } from '../types';

/**
 * 發票去重唯一鍵：發票號碼 + 發票日期
 */
export function getInvoiceUniqueKey(invoiceNumber: string, date: string): string {
  return `${invoiceNumber.trim().toUpperCase()}_${date.trim()}`;
}

/**
 * 信用卡帳單去重唯一鍵：末四碼 + 交易日 + 金額 + 商店名稱
 */
export function getCardTxUniqueKey(last4: string, date: string, amount: number, merchant: string): string {
  return `${last4.trim()}_${date.trim()}_${Math.round(amount)}_${merchant.trim().toLowerCase()}`;
}

/**
 * 檢查發票是否已存在
 */
export function isDuplicateInvoice(invoices: Invoice[], invoiceNumber: string, date: string): boolean {
  const key = getInvoiceUniqueKey(invoiceNumber, date);
  return invoices.some((inv) => getInvoiceUniqueKey(inv.invoiceNumber, inv.date) === key);
}

/**
 * 尋找可能為同一筆消費的既有記帳紀錄（金額相同 + 日期相近 ±3 天 + 商店相似）
 */
export function findMatchingTransaction(
  transactions: Transaction[],
  date: string,
  amount: number,
  merchant: string
): Transaction | undefined {
  const targetTime = new Date(date).getTime();
  const normMerchant = merchant.trim().toLowerCase();

  return transactions.find((tx) => {
    if (tx.type !== 'expense' || Math.round(tx.amount) !== Math.round(amount)) return false;
    const txTime = new Date(tx.date).getTime();
    const diffDays = Math.abs(targetTime - txTime) / 86400000;
    if (diffDays > 3) return false;
    const txM = tx.merchant.trim().toLowerCase();
    return txM.includes(normMerchant) || normMerchant.includes(txM) || diffDays <= 1;
  });
}
