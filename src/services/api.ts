import type {
  AdminLiveGameSnapshot,
  AppConfig,
  AviatorLiveState,
  DepositRecord,
  UserProfile,
  VipTierKey,
  WingoModeKey,
  WingoModeState,
  WithdrawRecord,
} from '../types';

// Tokens persisted in localStorage for session survival across page/APK refreshes
let userToken: string | null = window.localStorage.getItem('babaplay_user_token');
let adminToken: string | null = window.localStorage.getItem('babaplay_admin_token');

export function setUserToken(t: string | null) {
  userToken = t;
  if (t) {
    window.localStorage.setItem('babaplay_user_token', t);
  } else {
    window.localStorage.removeItem('babaplay_user_token');
  }
}
export function getUserToken(): string | null {
  if (!userToken) {
    userToken = window.localStorage.getItem('babaplay_user_token');
  }
  return userToken;
}
export function setAdminToken(t: string | null) {
  adminToken = t;
  if (t) {
    window.localStorage.setItem('babaplay_admin_token', t);
  } else {
    window.localStorage.removeItem('babaplay_admin_token');
  }
}
export function getAdminToken(): string | null {
  if (!adminToken) {
    adminToken = window.localStorage.getItem('babaplay_admin_token');
  }
  return adminToken;
}

async function request<T>(url: string, options: RequestInit = {}, useAdmin = false): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const tok = useAdmin ? adminToken : userToken;
  if (tok) {
    headers.set('Authorization', `Bearer ${tok}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export const api = {
  getConfig: () => request<AppConfig>('/api/config'),

  sendOtp: (mobile: string, mode: 'login' | 'register') =>
    request<{ ok: boolean; delivery: 'sms' | 'demo'; code?: string }>('/api/auth/otp', {
      method: 'POST',
      body: JSON.stringify({ mobile, mode }),
    }),

  getCaptcha: () =>
    request<{
      captchaId: string;
      width: number;
      height: number;
      pieceSize: number;
      targetY: number;
      bgDataUrl: string;
      pieceDataUrl: string;
    }>('/api/auth/captcha'),

  verifyCaptcha: (captchaId: string, x: number) =>
    request<{ ok: boolean; captchaToken: string }>('/api/auth/captcha/verify', {
      method: 'POST',
      body: JSON.stringify({ captchaId, x }),
    }),

  register: (payload: {
    name: string;
    mobile: string;
    password: string;
    otp: string;
    inviteCode: string;
    captchaId: string;
    captchaToken: string;
  }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: {
    mode: 'password' | 'otp';
    mobile: string;
    password?: string;
    otp?: string;
    captchaId: string;
    captchaToken: string;
  }) =>
    request<{ token: string; adminToken?: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    request<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    }),

  getMe: () =>
    request<{ user: UserProfile; deposits: DepositRecord[]; withdraws: WithdrawRecord[] }>('/api/user/me'),

  saveBank: (bank: { bankName: string; holderName: string; accountNo: string; phone: string; ifsc: string }) =>
    request<{ user: UserProfile }>('/api/user/bank', {
      method: 'POST',
      body: JSON.stringify(bank),
    }),

  shuffleAvatar: () =>
    request<{ user: UserProfile }>('/api/user/avatar/shuffle', {
      method: 'POST',
    }),

  updateProfile: (payload: { name?: string; email?: string; avatar?: string }) =>
    request<{ user: UserProfile }>('/api/user/profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/user/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimVipReward: (tier: VipTierKey) =>
    request<{ user: UserProfile; rewardCoins: number; rewardDiamonds: number }>('/api/vip/claim', {
      method: 'POST',
      body: JSON.stringify({ tier }),
    }),

  submitDeposit: (payload: { method: string; amount: number; utr: string }) =>
    request<{ user: UserProfile }>('/api/wallet/deposit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelDeposit: (orderId: string) =>
    request<{ user: UserProfile; deposits: DepositRecord[]; withdraws: WithdrawRecord[] }>('/api/wallet/deposit/cancel', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    }),

  submitWithdraw: (payload: { channel: string; amount: number }) =>
    request<{ user: UserProfile }>('/api/wallet/withdraw', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  transferSafe: (dir: 'in' | 'out', amount: number) =>
    request<{ user: UserProfile }>('/api/wallet/safe', {
      method: 'POST',
      body: JSON.stringify({ dir, amount }),
    }),

  claimDaily: () =>
    request<{ user: UserProfile; bonus: number }>('/api/rewards/daily', {
      method: 'POST',
    }),

  spinWheel: () =>
    request<{ user: UserProfile; won: number; records: any[] }>('/api/rewards/spin', {
      method: 'POST',
    }),

  getSpinRecords: () =>
    request<{ records: any[] }>('/api/rewards/spin/records'),

  claimFirstDeposit: (tierAmount: number) =>
    request<{ user: UserProfile; bonus: number }>('/api/rewards/first-deposit', {
      method: 'POST',
      body: JSON.stringify({ tierAmount }),
    }),

  getWingoState: () =>
    request<{ modes: Record<WingoModeKey, WingoModeState> }>('/api/games/wingo/state'),

  placeWingoBet: (payload: { modeKey: WingoModeKey; type: 'color' | 'number' | 'size'; value: string; amount: number }) =>
    request<{ user: UserProfile }>('/api/games/wingo/bet', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  aviatorAction: (payload: { panel: 1 | 2; bet: number; autoCashOut: boolean; autoCashVal: number }) =>
    request<{ action: string; winAmt?: number; mult?: number; user: UserProfile; aviator: AviatorLiveState }>(
      '/api/games/aviator/action',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  aviatorPrefs: (payload: { panel: 1 | 2; bet?: number; autoCashOut?: boolean; autoCashVal?: number }) =>
    request<{ aviator: AviatorLiveState }>('/api/games/aviator/prefs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  chickenStart: (bet: number) =>
    request<{ status: 'safe' | 'crashed'; step: number; bet: number; mult?: number; payout: number; user: UserProfile }>(
      '/api/games/chicken/start',
      {
        method: 'POST',
        body: JSON.stringify({ bet }),
      },
    ),

  chickenStep: () =>
    request<{
      status: 'safe' | 'crashed' | 'won_max';
      step: number;
      bet: number;
      mult?: number;
      payout: number;
      user: UserProfile;
    }>('/api/games/chicken/step', {
      method: 'POST',
    }),

  chickenCashout: () =>
    request<{ status: string; mult: number; payout: number; user: UserProfile }>('/api/games/chicken/cashout', {
      method: 'POST',
    }),

  spinSlots: (payload: { bet: number }) =>
    request<{ user: UserProfile; reels: string[]; mult: number; win: number }>('/api/games/slots/spin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin APIs
  adminAuth: (pin: string) =>
    request<{ token: string }>('/api/admin/auth', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  adminOverview: (wingoMode: WingoModeKey = '30s') =>
    request<{
      users: UserProfile[];
      deposits: DepositRecord[];
      withdraws: WithdrawRecord[];
      spinRecords: any[];
      spinStatsToday: { count: number; total: number };
      config: AppConfig;
      games: AdminLiveGameSnapshot;
    }>(`/api/admin/overview?wingoMode=${encodeURIComponent(wingoMode)}`, {}, true),

  adminAdjustBalance: (mobile: string, delta: number) =>
    request<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(mobile)}/balance`,
      { method: 'POST', body: JSON.stringify({ delta }) },
      true,
    ),

  adminToggleBlock: (mobile: string) =>
    request<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(mobile)}/block`, { method: 'POST' }, true),

  adminSetDailyBonus: (mobile: string, amount: number | null) =>
    request<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(mobile)}/daily-bonus`,
      { method: 'POST', body: JSON.stringify({ amount }) },
      true,
    ),

  adminSetVipTier: (mobile: string, vipTier: VipTierKey) =>
    request<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(mobile)}/vip`,
      { method: 'POST', body: JSON.stringify({ vipTier }) },
      true,
    ),

  adminSetWheelBalance: (mobile: string, amount: number) =>
    request<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(mobile)}/wheel`,
      { method: 'POST', body: JSON.stringify({ amount }) },
      true,
    ),

  adminWithdrawStatus: (id: string, status: 'Pending' | 'Approved' | 'Success' | 'Rejected') =>
    request<{ ok: boolean }>(
      `/api/admin/withdraws/${encodeURIComponent(id)}/status`,
      { method: 'POST', body: JSON.stringify({ status }) },
      true,
    ),

  adminDepositDecision: (id: string, decision: 'Approved' | 'Rejected') =>
    request<{ ok: boolean }>(
      `/api/admin/deposits/${encodeURIComponent(id)}/decision`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      true,
    ),

  adminUpdateConfig: (patch: Partial<AppConfig>) =>
    request<AppConfig>('/api/admin/config', { method: 'POST', body: JSON.stringify(patch) }, true),

  adminWingoForce: (modeKey: WingoModeKey, num: number | null) =>
    request<{ wingoForceNums: Record<WingoModeKey, number | null> }>(
      '/api/admin/games/wingo-force',
      { method: 'POST', body: JSON.stringify({ modeKey, num }) },
      true,
    ),

  adminAviatorCrash: (payload: { crashNow?: boolean; target?: number }) =>
    request<{ crashedAt?: number; forceCrash?: number }>(
      '/api/admin/games/aviator-crash',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    ),

  adminChickenForce: (mode: 'safe' | 'crash' | null) =>
    request<{ chickenForce: string | null }>(
      '/api/admin/games/chicken-force',
      { method: 'POST', body: JSON.stringify({ mode }) },
      true,
    ),

  redeemGift: (code: string) =>
    request<{ user: UserProfile; amount: number; message: string }>('/api/rewards/gift/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  getAdminGiftCodes: () =>
    request<{ codes: any[]; claims: any[] }>('/api/admin/gift-codes', {}, true),

  createAdminGiftCode: (payload: { code: string; amount: number; maxUses: number }) =>
    request<{ ok: boolean; codes: any[] }>('/api/admin/gift-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true),

  deleteAdminGiftCode: (id: string) =>
    request<{ ok: boolean; codes: any[] }>(`/api/admin/gift-codes/${id}`, {
      method: 'DELETE',
    }, true),
};
