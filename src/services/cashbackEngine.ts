import { CashbackRule, CreditCard, Transaction } from '../types';

export interface RuleUsageResult {
  rule: CashbackRule;
  usedSpend: number;
  remainingSpendCap: number;
  overSpend: number;
  estimatedReward: number;
  usageRatio: number; // 0 ~ 1+
  alertLevel: 'normal' | 'warning_80' | 'warning_90' | 'exhausted_100';
}

export interface CardSummaryResult {
  card: CreditCard;
  totalSpentThisCycle: number;
  remainingCreditLimit: number;
  creditUsageRatio: number;
  ruleUsages: RuleUsageResult[];
}

/**
 * 依 PROJECT_SPEC.md 第 6.3 節公式計算信用卡本期已刷、剩餘額度與各規則回饋進度
 */
export function calculateCardSummary(
  card: CreditCard,
  rules: CashbackRule[],
  transactions: Transaction[]
): CardSummaryResult {
  // 本期該卡所有未退款消費（含實體刷卡與綁卡電子支付），退款扣回
  const cardTxs = transactions.filter(
    (tx) => tx.type === 'expense' && (tx.cardId === card.id || tx.cardLast4 === card.last4)
  );

  const totalSpentThisCycle = cardTxs.reduce((sum, tx) => {
    return sum + (tx.isRefund ? -tx.amount : tx.amount);
  }, 0);

  const remainingCreditLimit = Math.max(card.creditLimit - totalSpentThisCycle, 0);
  const creditUsageRatio = card.creditLimit > 0 ? totalSpentThisCycle / card.creditLimit : 0;

  const cardRules = rules.filter((r) => r.cardId === card.id && r.isActive);
  const ruleUsages: RuleUsageResult[] = cardRules.map((rule) => {
    const matchingTxs = cardTxs.filter((tx) => {
      if (rule.paymentMethods.length === 0) return true;
      return rule.paymentMethods.includes(tx.paymentMethod);
    });

    const usedSpend = Math.max(
      0,
      matchingTxs.reduce((sum, tx) => sum + (tx.isRefund ? -tx.amount : tx.amount), 0)
    );

    let remainingSpendCap = 0;
    let overSpend = 0;
    let estimatedReward = 0;
    let usageRatio = 0;

    if (rule.capType === 'spend_cap') {
      remainingSpendCap = Math.max(rule.capAmount - usedSpend, 0);
      overSpend = Math.max(usedSpend - rule.capAmount, 0);
      const withinCap = Math.min(usedSpend, rule.capAmount);
      estimatedReward = Math.round(
        withinCap * (rule.baseRate + rule.bonusRate) + overSpend * rule.baseRate
      );
      usageRatio = rule.capAmount > 0 ? usedSpend / rule.capAmount : 0;
    } else {
      // reward_cap：加碼回饋金額上限
      const rawBonus = usedSpend * rule.bonusRate;
      const cappedBonus = Math.min(rawBonus, rule.capAmount);
      const remainingReward = Math.max(rule.capAmount - rawBonus, 0);
      remainingSpendCap = rule.bonusRate > 0 ? Math.floor(remainingReward / rule.bonusRate) : 0;
      estimatedReward = Math.round(usedSpend * rule.baseRate + cappedBonus);
      usageRatio = rule.capAmount > 0 ? rawBonus / rule.capAmount : 0;
    }

    let alertLevel: RuleUsageResult['alertLevel'] = 'normal';
    if (usageRatio >= 1) alertLevel = 'exhausted_100';
    else if (usageRatio >= 0.9) alertLevel = 'warning_90';
    else if (usageRatio >= 0.8) alertLevel = 'warning_80';

    return {
      rule,
      usedSpend,
      remainingSpendCap,
      overSpend,
      estimatedReward,
      usageRatio,
      alertLevel,
    };
  });

  return {
    card,
    totalSpentThisCycle,
    remainingCreditLimit,
    creditUsageRatio,
    ruleUsages,
  };
}
