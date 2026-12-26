import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories';
import { TransactionType } from '../types';

export interface ParsedQuickInput {
  amount: number | null;
  merchant: string;
  categoryId: string;
  subCategoryId?: string;
  type: TransactionType;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
}

/**
 * AI 自動分類：優先比對使用者歷史修正學習紀錄，再比對分類關鍵字
 */
export function suggestCategory(
  text: string,
  type: TransactionType,
  merchantCategoryMap: Record<string, string>
): { categoryId: string; subCategoryId?: string; confidence: 'high' | 'medium' | 'low'; reason: string } {
  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    return {
      categoryId: type === 'expense' ? 'other_expense' : 'other_income',
      confidence: 'low',
      reason: '尚未輸入關鍵字，預設分類',
    };
  }

  // 1. 檢查使用者學習紀錄
  for (const [learnedKey, learnedCatId] of Object.entries(merchantCategoryMap)) {
    if (normalized.includes(learnedKey.toLowerCase())) {
      return {
        categoryId: learnedCatId,
        confidence: 'high',
        reason: `依據您曾修正的「${learnedKey}」習慣分類`,
      };
    }
  }

  // 2. 比對內建分類關鍵字
  const list = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  for (const cat of list) {
    for (const kw of cat.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        // 嘗試比對子分類名稱
        const matchedSub = cat.subCategories.find((sub) =>
          normalized.includes(sub.name.toLowerCase())
        );
        return {
          categoryId: cat.id,
          subCategoryId: matchedSub?.id,
          confidence: 'high',
          reason: `符合關鍵字「${kw}」`,
        };
      }
    }
  }

  return {
    categoryId: type === 'expense' ? 'other_expense' : 'other_income',
    confidence: 'low',
    reason: '未比對到常見關鍵字，建議手動確認',
  };
}

/**
 * 解析自然語言快速輸入，例如：「午餐 120」、「捷運 30」、「全聯買菜 456」
 */
export function parseQuickInput(
  input: string,
  merchantCategoryMap: Record<string, string>
): ParsedQuickInput {
  const trimmed = input.trim();
  // 擷取最後或獨立的整數金額
  const amountMatch = trimmed.match(/(\d+(?:\.\d+)?)/);
  const amount = amountMatch ? Math.round(Number(amountMatch[1])) : null;

  // 移除金額與常見貨幣字眼，取得店家或品名描述
  const merchant = trimmed
    .replace(/(\d+(?:\.\d+)?)/g, '')
    .replace(/元|塊|NT\$|\$/gi, '')
    .trim();

  // 判斷是否為收入關鍵字
  const incomeHints = ['薪水', '薪資', '獎金', '退款', '紅包', '股息', '兼職'];
  const isIncome = incomeHints.some((h) => merchant.toLowerCase().includes(h));
  const type: TransactionType = isIncome ? 'income' : 'expense';

  const suggestion = suggestCategory(merchant || trimmed, type, merchantCategoryMap);

  return {
    amount,
    merchant: merchant || (type === 'expense' ? '一般消費' : '一般收入'),
    categoryId: suggestion.categoryId,
    subCategoryId: suggestion.subCategoryId,
    type,
    confidence: suggestion.confidence,
    reason: suggestion.reason,
  };
}
