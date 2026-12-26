/**
 * 記帳小城市：全域型別定義（M1 + M2）
 * 所有金額一律以整數（元）儲存，日期使用 ISO 格式（YYYY-MM-DD）
 */

export type TransactionType = 'expense' | 'income';

export type PaymentMethod =
  | '現金'
  | '實體刷卡'
  | '感應支付'
  | 'LINE Pay'
  | '街口支付'
  | '全支付'
  | '悠遊付'
  | 'iPASS MONEY'
  | 'Apple Pay'
  | 'Google Pay'
  | 'Samsung Pay'
  | '銀行轉帳'
  | '其他';

export interface SubCategory {
  id: string;
  name: string;
}

export interface CategoryDef {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  building: string;
  monster?: string;
  keywords: string[];
  subCategories: SubCategory[];
}

export interface Transaction {
  id: string;
  date: string; // ISO 格式 YYYY-MM-DD
  type: TransactionType;
  amount: number; // 整數（元）
  categoryId: string;
  subCategoryId?: string;
  merchant: string;
  note: string;
  paymentMethod: PaymentMethod;
  cardId?: string;
  cardLast4?: string;
  isRefund?: boolean;
  installmentTotal?: number;
  installmentCurrent?: number;
  hasInvoice: boolean;
  linkedInvoiceId?: string;
  linkedCardTxKey?: string;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceSource = '紙本手動' | 'QR 掃描' | 'CSV 匯入';
export type InvoiceStatus = '待確認' | '已整理' | '已對獎' | '中獎';

export interface Invoice {
  id: string;
  invoiceNumber: string; // 2 英文字母 + 8 碼數字
  date: string; // YYYY-MM-DD
  seller: string;
  amount: number;
  source: InvoiceSource;
  categoryId: string;
  status: InvoiceStatus;
  note: string;
  linkedTransactionId?: string;
  prizeAmount?: number;
  createdAt: string;
}

export interface CreditCard {
  id: string;
  bank: string;
  name: string;
  last4: string; // 僅存末四碼，絕不存完整卡號或 CVV
  creditLimit: number;
  closingDay: number; // 結帳日 1-31
  dueDay: number; // 繳款截止日 1-31
  autoPayAccount?: string; // 自動扣繳帳戶暱稱
  paidAmountThisCycle: number;
  minDueThisCycle: number;
}

export type CashbackForm = '現金' | '刷卡金' | '點數';
export type CapType = 'spend_cap' | 'reward_cap';
export type CapPeriod = '帳單週期' | '自然月' | '活動期間';

export interface CashbackRule {
  id: string;
  cardId: string;
  name: string;
  paymentMethods: PaymentMethod[]; // 空陣列代表不限支付方式
  baseRate: number; // 例如 0.01 代表 1%
  bonusRate: number; // 例如 0.04 代表 4%
  rewardForm: CashbackForm;
  pointsProgramId?: string;
  capType: CapType;
  capAmount: number; // 上限金額或點數
  capPeriod: CapPeriod;
  startDate?: string;
  endDate?: string;
  requiresRegistration: boolean;
  excludedNote?: string;
  perTxCap?: number;
  isActive: boolean;
}

export type PointsStatus = '待入帳' | '已入帳' | '已兌換' | '已過期' | '被取消';

export interface PointsProgram {
  id: string;
  name: string;
  unit: string;
  ntdPerPoint: number;
}

export interface PointsLedger {
  id: string;
  programId: string;
  date: string;
  points: number; // 正數為取得，負數為兌換/過期/取消
  estimatedPoints?: number;
  status: PointsStatus;
  source: string;
  expiryDate?: string;
  linkedTransactionId?: string;
  note: string;
  updatedAt: string;
}

export type CatBreedId =
  | 'garfield'
  | 'himalayan'
  | 'persian'
  | 'siamese'
  | 'maine_coon'
  | 'curly'
  | 'orange_tabby'
  | 'calico'
  | 'tabby'
  | 'ragdoll'
  | 'black_cat';

export type CoatLength = 'short' | 'medium_long' | 'long' | 'curly';

export interface CatBreedDef {
  id: CatBreedId;
  name: string;
  subtitle: string;
  appearance: string;
  personality: string;
  ability: string;
  primaryColor: string;
  secondaryColor: string;
  eyeColor: string;
  earColor: string;
  coatLength: CoatLength;
  isLongHair?: boolean;
  isCurly?: boolean;
  isLarge?: boolean;
  pattern: 'solid' | 'bicolor' | 'pointed' | 'tabby' | 'calico';
}

export interface UserSettings {
  hasCompletedOnboarding: boolean;
  catBreed: CatBreedId;
  catName: string;
  monthlyBudget: number;
  categoryBudgets: Record<string, number>;
}

export interface GameResources {
  coins: number;
  materials: number;
  xp: number;
  stars: number;
  streakDays: number;
  lastRecordDate?: string;
}

export type TabId = 'city' | 'ledger' | 'invoice' | 'cat' | 'stats';

export interface RoomFurnitureItem {
  id: string;
  name: string;
  icon: string;
  x: number; // 百分比 0-85
  y: number; // 百分比 0-80
}

export interface AppState {
  schemaVersion: number;
  settings: UserSettings;
  transactions: Transaction[];
  invoices: Invoice[];
  creditCards: CreditCard[];
  cashbackRules: CashbackRule[];
  pointsPrograms: PointsProgram[];
  pointsLedger: PointsLedger[];
  merchantCategoryMap: Record<string, string>;
  resources: GameResources;
  // M4 衣櫃與小屋
  unlockedWardrobe: string[];
  equippedWardrobe: string[];
  roomWallpaper: string;
  roomFloor: string;
  roomFurniture: RoomFurnitureItem[];
}
