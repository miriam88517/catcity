import { AppState } from '../types';

const STORAGE_KEY = 'catcity_app_state_v1';
export const CURRENT_SCHEMA_VERSION = 2;

const todayStr = () => new Date().toISOString().slice(0, 10);

export const DEFAULT_APP_STATE: AppState = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  settings: {
    hasCompletedOnboarding: false,
    catBreed: 'orange_tabby',
    catName: '小橘',
    monthlyBudget: 15000,
    categoryBudgets: {
      food: 6000,
      shopping: 3000,
      transport: 1500,
    },
  },
  transactions: [
    {
      id: 'tx_sample_linepay_8500',
      date: todayStr(),
      type: 'expense',
      amount: 8500,
      categoryId: 'shopping',
      merchant: 'LINE Pay 精選通路（範例）',
      note: '內建 LINE Pay 回饋額度追蹤範例',
      paymentMethod: 'LINE Pay',
      cardId: 'card_sample_8888',
      cardLast4: '8888',
      hasInvoice: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  invoices: [],
  creditCards: [
    {
      id: 'card_sample_8888',
      bank: '範例銀行',
      name: '貓貓回饋卡',
      last4: '8888',
      creditLimit: 50000,
      closingDay: 27,
      dueDay: 15,
      autoPayAccount: '範例薪轉戶',
      paidAmountThisCycle: 0,
      minDueThisCycle: 1000,
    },
    {
      id: 'card_sample_1234',
      bank: '薄荷銀行',
      name: '小城現金卡',
      last4: '1234',
      creditLimit: 30000,
      closingDay: 20,
      dueDay: 5,
      autoPayAccount: '薄荷數位帳戶',
      paidAmountThisCycle: 0,
      minDueThisCycle: 0,
    },
  ],
  cashbackRules: [
    {
      id: 'rule_sample_linepay',
      cardId: 'card_sample_8888',
      name: 'LINE Pay 加碼回饋',
      paymentMethods: ['LINE Pay'],
      baseRate: 0.01,
      bonusRate: 0.04,
      rewardForm: '刷卡金',
      capType: 'spend_cap',
      capAmount: 10000,
      capPeriod: '帳單週期',
      requiresRegistration: false,
      isActive: true,
    },
  ],
  pointsPrograms: [
    { id: 'pts_line', name: 'LINE POINTS', unit: '點', ntdPerPoint: 1 },
    { id: 'pts_jkopay', name: '街口幣', unit: '元', ntdPerPoint: 1 },
    { id: 'pts_pxpay', name: '全點', unit: '點', ntdPerPoint: 0.1 },
    { id: 'pts_bank', name: '銀行紅利', unit: '點', ntdPerPoint: 0.5 },
  ],
  pointsLedger: [
    {
      id: 'pt_sample_1',
      programId: 'pts_line',
      date: todayStr(),
      points: 120,
      status: '已入帳',
      source: 'LINE Pay 活動',
      expiryDate: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
      note: '20 天內即將到期範例',
      updatedAt: todayStr(),
    },
    {
      id: 'pt_sample_2',
      programId: 'pts_line',
      date: todayStr(),
      points: 425,
      estimatedPoints: 425,
      status: '待入帳',
      source: '貓貓回饋卡 8888',
      note: '預估待入帳點數範例',
      updatedAt: todayStr(),
    },
  ],
  merchantCategoryMap: {},
  resources: {
    coins: 100,
    materials: 10,
    xp: 0,
    stars: 0,
    streakDays: 0,
  },
  unlockedWardrobe: ['bowtie_coral'],
  equippedWardrobe: [],
  roomWallpaper: '#FFFDF7',
  roomFloor: '#E6CCB2',
  roomFurniture: [
    { id: 'bed', name: '貓咪軟床', icon: '🛏️', x: 15, y: 65 },
    { id: 'plant', name: '龜背芋盆栽', icon: '🪴', x: 75, y: 62 },
    { id: 'tower', name: '貓跳台', icon: '🗼', x: 45, y: 55 },
  ],
};

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_APP_STATE;

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        ...DEFAULT_APP_STATE.settings,
        ...(parsed.settings || {}),
        categoryBudgets: {
          ...DEFAULT_APP_STATE.settings.categoryBudgets,
          ...(parsed.settings?.categoryBudgets || {}),
        },
      },
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : DEFAULT_APP_STATE.transactions,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      creditCards: Array.isArray(parsed.creditCards) && parsed.creditCards.length > 0
        ? parsed.creditCards
        : DEFAULT_APP_STATE.creditCards,
      cashbackRules: Array.isArray(parsed.cashbackRules) && parsed.cashbackRules.length > 0
        ? parsed.cashbackRules
        : DEFAULT_APP_STATE.cashbackRules,
      pointsPrograms: Array.isArray(parsed.pointsPrograms) && parsed.pointsPrograms.length > 0
        ? parsed.pointsPrograms
        : DEFAULT_APP_STATE.pointsPrograms,
      pointsLedger: Array.isArray(parsed.pointsLedger) ? parsed.pointsLedger : DEFAULT_APP_STATE.pointsLedger,
      merchantCategoryMap: parsed.merchantCategoryMap || {},
      resources: {
        ...DEFAULT_APP_STATE.resources,
        ...(parsed.resources || {}),
      },
      unlockedWardrobe: Array.isArray(parsed.unlockedWardrobe) ? parsed.unlockedWardrobe : ['bowtie_coral'],
      equippedWardrobe: Array.isArray(parsed.equippedWardrobe) ? parsed.equippedWardrobe : [],
      roomWallpaper: parsed.roomWallpaper || '#FFFDF7',
      roomFloor: parsed.roomFloor || '#E6CCB2',
      roomFurniture: Array.isArray(parsed.roomFurniture)
        ? parsed.roomFurniture
        : DEFAULT_APP_STATE.roomFurniture,
    };
  } catch (error) {
    console.error('讀取本機儲存失敗，將使用預設狀態：', error);
    return DEFAULT_APP_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    const payload: AppState = {
      ...state,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.error('寫入本機儲存失敗：', error);
  }
}
