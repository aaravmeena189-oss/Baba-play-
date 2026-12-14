import type { VipTierKey } from './constants/vip';

export type { VipTierKey };

export interface BankDetails {
  bankName: string;
  holderName: string;
  accountNo: string;
  phone: string;
  ifsc: string;
}

export interface TxRecord {
  id?: string;
  type: string;
  amount: number;
  status: string;
  time: string;
}

export interface WingoBetRecord {
  id: string;
  modeKey: WingoModeKey;
  modeLabel: string;
  period: string;
  type: 'color' | 'number' | 'size';
  value: string;
  amount: number;
  status: 'Pending' | 'Win' | 'Loss';
  payout: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  mobile: string;
  email: string;
  avatar: string;
  coins: number;
  safeCoins: number;
  dailyBonus: number;
  exp: number;
  vipTier: VipTierKey;
  vipClaimed: string[];
  firstDepositAmount: number;
  firstDepositClaimed: number[];
  inviteCode: string;
  invitedBy: string;
  directRegisters: number;
  directDepositsCount: number;
  directDepositsAmount: number;
  totalCommission: number;
  blocked: boolean;
  bank: BankDetails | null;
  registeredAt: string;
  lastDaily: number;
  lastLogin: string;
  lastSpinTime: number;
  turnoverRequired: number;
  turnoverCompleted: number;
  wingoBets: WingoBetRecord[];
  txHistory: TxRecord[];
}

export interface DepositRecord {
  id: string;
  mobile: string;
  name: string;
  method: string;
  amount: number;
  utr: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  time: string;
}

export interface WithdrawRecord {
  id: string;
  mobile: string;
  name: string;
  channel: string;
  amount: number;
  bank: BankDetails | null;
  status: 'Pending' | 'Approved' | 'Success' | 'Rejected';
  time: string;
}

export type BannerActionType = 'deposit' | 'vip' | 'promo' | 'wingo' | 'aviator' | 'chicken' | 'spin' | 'none';

export interface HeroBannerSlide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  cta: string;
  action: BannerActionType;
  enabled: boolean;
}

export interface AppConfig {
  qrImage: string;
  upiId: string;
  announcement: string;
  supportContact: string;
  supportMsg: string;
  defaultDailyBonus: number;
  cardImages: {
    aviator: string;
    chicken: string;
    wingo: string;
  };
  heroBanners: HeroBannerSlide[];
  spinLocked: boolean;
}

export type WingoModeKey = '30s' | '1m' | '3m' | '5m';

export interface WingoRoundResult {
  period: string;
  num: number;
  size: 'Big' | 'Small';
  colors: string[];
}

export interface WingoModeState {
  key: WingoModeKey;
  label: string;
  duration: number;
  remaining: number;
  periodSeq: number;
  prefix: string;
  history: WingoRoundResult[];
}

export interface AviatorPanelState {
  bet: number;
  active: boolean;
  queued: boolean;
  autoCashOut: boolean;
  autoCashVal: number;
}

export interface AviatorLiveState {
  phase: 'waiting' | 'flying' | 'crashed';
  waitLeft: number;
  mult: number;
  crashAt: number;
  history: number[];
  myPanels: {
    1: AviatorPanelState;
    2: AviatorPanelState;
  };
  totalActiveBetPool: number;
  liveFeed: Array<{
    user: string;
    bet: string;
    mult: string;
    win: string;
  }>;
}

export interface AdminLiveGameSnapshot {
  wingoModes: Record<WingoModeKey, { remaining: number; period: string; label: string }>;
  wingoForceNums: Record<WingoModeKey, number | null>;
  wingoLiveBets: {
    period: string;
    totalAmt: number;
    byValue: {
      Green: number;
      Red: number;
      Violet: number;
      Big: number;
      Small: number;
      Numbers: number;
    };
    feed: Array<{ userName: string; value: string; amount: number; modeLabel: string }>;
  };
  aviator: {
    phase: 'waiting' | 'flying' | 'crashed';
    waitLeft: number;
    mult: number;
    crashAt: number;
    forceCrash: number | null;
    activeBetsTotal: number;
  };
}
