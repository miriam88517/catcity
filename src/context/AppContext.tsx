import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppState,
  CashbackRule,
  CatBreedId,
  CreditCard,
  Invoice,
  PointsLedger,
  PointsStatus,
  RoomFurnitureItem,
  Transaction,
} from '../types';
import { loadAppState, saveAppState } from '../services/storageService';
import { isDuplicateInvoice } from '../services/deduplication';

interface AppContextValue {
  state: AppState;
  completeOnboarding: (breed: CatBreedId, catName: string, monthlyBudget: number) => void;
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>, learnMerchant?: boolean) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>, learnMerchant?: boolean) => void;
  deleteTransaction: (id: string) => void;
  // M2 發票
  addInvoice: (inv: Omit<Invoice, 'id' | 'createdAt'>) => { added: boolean; reason?: string };
  confirmInvoiceToLedger: (invoiceId: string, categoryId: string, linkTxId?: string) => void;
  checkInvoicePrizes: (winningNumbers: string[]) => number;
  // M2 信用卡與回饋
  addCreditCard: (card: Omit<CreditCard, 'id' | 'paidAmountThisCycle' | 'minDueThisCycle'>) => void;
  payCreditCard: (cardId: string, amount: number) => void;
  addCashbackRule: (rule: Omit<CashbackRule, 'id'>) => void;
  // M2 點數寶庫
  addPointsLedger: (entry: Omit<PointsLedger, 'id' | 'updatedAt'>) => void;
  updatePointsStatus: (id: string, status: PointsStatus) => void;
  // M2 備份還原
  restoreBackup: (nextState: AppState) => void;
  // M4 貓咪房間與衣櫃
  buyOrToggleWardrobe: (itemId: string, price: number) => boolean;
  updateRoomStyle: (wallpaper: string, floor: string) => void;
  updateFurniturePosition: (furnitureId: string, x: number, y: number) => void;
  addFurniture: (item: RoomFurnitureItem) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadAppState());

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const completeOnboarding = (breed: CatBreedId, catName: string, monthlyBudget: number) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        hasCompletedOnboarding: true,
        catBreed: breed,
        catName: catName.trim() || '小橘',
        monthlyBudget: Math.max(0, Math.round(monthlyBudget)),
      },
    }));
  };

  const addTransaction = (
    txInput: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>,
    learnMerchant = false
  ) => {
    const now = new Date().toISOString();
    const newTx: Transaction = {
      ...txInput,
      amount: Math.round(txInput.amount),
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };

    setState((prev) => {
      const nextMap = { ...prev.merchantCategoryMap };
      if (learnMerchant && newTx.merchant.trim()) {
        nextMap[newTx.merchant.trim().toLowerCase()] = newTx.categoryId;
      }

      const today = new Date().toISOString().slice(0, 10);
      const isNewDay = prev.resources.lastRecordDate !== today;
      const nextStreak = isNewDay ? prev.resources.streakDays + 1 : prev.resources.streakDays;

      return {
        ...prev,
        transactions: [newTx, ...prev.transactions],
        merchantCategoryMap: nextMap,
        resources: {
          ...prev.resources,
          coins: prev.resources.coins + 10,
          materials: prev.resources.materials + 2,
          xp: prev.resources.xp + 15,
          streakDays: nextStreak,
          lastRecordDate: today,
        },
      };
    });
  };

  const updateTransaction = (
    id: string,
    updates: Partial<Transaction>,
    learnMerchant = false
  ) => {
    setState((prev) => {
      const nextMap = { ...prev.merchantCategoryMap };
      const nextTransactions = prev.transactions.map((tx) => {
        if (tx.id !== id) return tx;
        const updated: Transaction = {
          ...tx,
          ...updates,
          amount: updates.amount !== undefined ? Math.round(updates.amount) : tx.amount,
          updatedAt: new Date().toISOString(),
        };
        if (learnMerchant && updated.merchant.trim()) {
          nextMap[updated.merchant.trim().toLowerCase()] = updated.categoryId;
        }
        return updated;
      });
      return {
        ...prev,
        transactions: nextTransactions,
        merchantCategoryMap: nextMap,
      };
    });
  };

  const deleteTransaction = (id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
  };

  const addInvoice = (invInput: Omit<Invoice, 'id' | 'createdAt'>): { added: boolean; reason?: string } => {
    if (isDuplicateInvoice(state.invoices, invInput.invoiceNumber, invInput.date)) {
      return { added: false, reason: '發票號碼與日期重複，已略過（不重複給星）' };
    }
    const newInv: Invoice = {
      ...invInput,
      invoiceNumber: invInput.invoiceNumber.trim().toUpperCase(),
      amount: Math.round(invInput.amount),
      id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      invoices: [newInv, ...prev.invoices],
      resources: {
        ...prev.resources,
        stars: prev.resources.stars + 1, // 每登錄一張得一顆星星
      },
    }));
    return { added: true };
  };

  const confirmInvoiceToLedger = (invoiceId: string, categoryId: string, linkTxId?: string) => {
    setState((prev) => {
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv) return prev;

      let nextTxs = prev.transactions;
      let finalTxId = linkTxId;

      if (linkTxId) {
        // 與既有記帳配對合併，支出只算一次
        nextTxs = prev.transactions.map((tx) =>
          tx.id === linkTxId ? { ...tx, hasInvoice: true, linkedInvoiceId: inv.id } : tx
        );
      } else {
        const now = new Date().toISOString();
        finalTxId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newTx: Transaction = {
          id: finalTxId,
          date: inv.date,
          type: 'expense',
          amount: inv.amount,
          categoryId,
          merchant: inv.seller,
          note: `發票轉入（${inv.invoiceNumber}）`,
          paymentMethod: '現金',
          hasInvoice: true,
          linkedInvoiceId: inv.id,
          createdAt: now,
          updatedAt: now,
        };
        nextTxs = [newTx, ...prev.transactions];
      }

      const nextInvoices = prev.invoices.map((i) =>
        i.id === invoiceId
          ? { ...i, status: '已整理' as const, categoryId, linkedTransactionId: finalTxId }
          : i
      );

      return {
        ...prev,
        transactions: nextTxs,
        invoices: nextInvoices,
        resources: {
          ...prev.resources,
          coins: prev.resources.coins + 10,
          xp: prev.resources.xp + 15,
        },
      };
    });
  };

  const checkInvoicePrizes = (winningNumbers: string[]): number => {
    let winCount = 0;
    const cleanNums = winningNumbers.map((n) => n.trim()).filter((n) => n.length >= 3);
    setState((prev) => {
      const nextInvoices = prev.invoices.map((inv) => {
        const digits = inv.invoiceNumber.slice(2);
        const matched = cleanNums.some((w) => digits.endsWith(w.slice(-3)));
        if (matched) winCount++;
        return {
          ...inv,
          status: matched ? ('中獎' as const) : ('已對獎' as const),
          prizeAmount: matched ? 200 : 0,
        };
      });
      return { ...prev, invoices: nextInvoices };
    });
    return winCount;
  };

  const addCreditCard = (cardInput: Omit<CreditCard, 'id' | 'paidAmountThisCycle' | 'minDueThisCycle'>) => {
    const newCard: CreditCard = {
      ...cardInput,
      last4: cardInput.last4.slice(-4),
      id: `card_${Date.now()}`,
      paidAmountThisCycle: 0,
      minDueThisCycle: 0,
    };
    setState((prev) => ({
      ...prev,
      creditCards: [...prev.creditCards, newCard],
    }));
  };

  const payCreditCard = (cardId: string, amount: number) => {
    // 會計原則：繳卡費是資產移轉，只更新繳款狀態，絕不再記一次支出
    setState((prev) => ({
      ...prev,
      creditCards: prev.creditCards.map((c) =>
        c.id === cardId ? { ...c, paidAmountThisCycle: c.paidAmountThisCycle + Math.round(amount) } : c
      ),
    }));
  };

  const addCashbackRule = (ruleInput: Omit<CashbackRule, 'id'>) => {
    const newRule: CashbackRule = {
      ...ruleInput,
      id: `rule_${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      cashbackRules: [...prev.cashbackRules, newRule],
    }));
  };

  const addPointsLedger = (entryInput: Omit<PointsLedger, 'id' | 'updatedAt'>) => {
    const newEntry: PointsLedger = {
      ...entryInput,
      id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      pointsLedger: [newEntry, ...prev.pointsLedger],
    }));
  };

  const updatePointsStatus = (id: string, status: PointsStatus) => {
    setState((prev) => ({
      ...prev,
      pointsLedger: prev.pointsLedger.map((p) =>
        p.id === id ? { ...p, status, updatedAt: new Date().toISOString().slice(0, 10) } : p
      ),
    }));
  };

  const restoreBackup = (nextState: AppState) => {
    setState(nextState);
  };

  const buyOrToggleWardrobe = (itemId: string, price: number): boolean => {
    const isUnlocked = state.unlockedWardrobe.includes(itemId);
    if (!isUnlocked && state.resources.coins < price) return false;

    setState((prev) => {
      const unlocked = prev.unlockedWardrobe.includes(itemId);
      const equipped = prev.equippedWardrobe.includes(itemId);
      return {
        ...prev,
        unlockedWardrobe: unlocked ? prev.unlockedWardrobe : [...prev.unlockedWardrobe, itemId],
        equippedWardrobe: equipped
          ? prev.equippedWardrobe.filter((id) => id !== itemId)
          : [...prev.equippedWardrobe, itemId],
        resources: unlocked
          ? prev.resources
          : { ...prev.resources, coins: prev.resources.coins - price },
      };
    });
    return true;
  };

  const updateRoomStyle = (wallpaper: string, floor: string) => {
    setState((prev) => ({ ...prev, roomWallpaper: wallpaper, roomFloor: floor }));
  };

  const updateFurniturePosition = (furnitureId: string, x: number, y: number) => {
    setState((prev) => ({
      ...prev,
      roomFurniture: prev.roomFurniture.map((f) => (f.id === furnitureId ? { ...f, x, y } : f)),
    }));
  };

  const addFurniture = (item: RoomFurnitureItem) => {
    setState((prev) => ({
      ...prev,
      roomFurniture: [...prev.roomFurniture, item],
    }));
  };

  return (
    <AppContext.Provider
      value={{
        state,
        completeOnboarding,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addInvoice,
        confirmInvoiceToLedger,
        checkInvoicePrizes,
        addCreditCard,
        payCreditCard,
        addCashbackRule,
        addPointsLedger,
        updatePointsStatus,
        restoreBackup,
        buyOrToggleWardrobe,
        updateRoomStyle,
        updateFurniturePosition,
        addFurniture,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必須在 AppProvider 內使用');
  }
  return ctx;
}
