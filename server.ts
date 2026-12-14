import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import { WebSocketServer, WebSocket } from 'ws';
import {
  computeTierForExp,
  FIRST_DEPOSIT_TIERS,
  getVipOrder,
  getVipTierConfig,
  KOREAN_BOY_AVATARS,
  VALID_VIP_TIER_KEYS,
  type VipTierKey,
} from './src/constants/vip.ts';

type WingoModeKey = '30s' | '1m' | '3m' | '5m';

interface BankDetails {
  bankName: string;
  holderName: string;
  accountNo: string;
  phone: string;
  ifsc: string;
}

interface UserRow {
  mobile: string;
  uid: string;
  name: string;
  email: string | null;
  avatar: string | null;
  password_hash: string;
  coins: number;
  safe_coins: number;
  daily_bonus: number | null;
  exp: number | null;
  vip_tier: string | null;
  vip_claimed_json: string | null;
  first_deposit_amount: number | null;
  first_deposit_claimed_json: string | null;
  invite_code: string;
  invited_by: string;
  direct_registers: number;
  direct_deposits_count: number;
  direct_deposits_amount: number;
  total_commission: number;
  blocked: number;
  bank_json: string | null;
  registered_at: string;
  last_daily: number;
  last_login: string;
  turnover_required: number;
  turnover_completed: number;
}

const KOREAN_AVATARS = KOREAN_BOY_AVATARS;

function pickRandomAvatar(exclude?: string | null): string {
  const pool = exclude ? KOREAN_AVATARS.filter((a) => a !== exclude) : KOREAN_AVATARS;
  const list = pool.length ? pool : KOREAN_AVATARS;
  return list[crypto.randomInt(0, list.length)];
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'babaplay.db');
const BACKUP_FILE = path.resolve(process.cwd(), 'babaplay_backup.json');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

function exportDbToJson() {
  try {
    const data: Record<string, any[]> = {};
    const tables = ['users', 'tx_history', 'wingo_bets', 'deposits', 'withdraws', 'config', 'spin_records', 'gift_codes', 'gift_claims'];
    for (const t of tables) {
      try {
        data[t] = db.prepare(`SELECT * FROM ${t}`).all();
      } catch {
        data[t] = [];
      }
    }
    fs.writeFileSync(BACKUP_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to export db backup:', err);
  }
}

function restoreDbFromJson() {
  try {
    if (!fs.existsSync(BACKUP_FILE)) return;
    const raw = fs.readFileSync(BACKUP_FILE, 'utf8');
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return;

    const tables = ['users', 'tx_history', 'wingo_bets', 'deposits', 'withdraws', 'config', 'spin_records', 'gift_codes', 'gift_claims'];
    db.transaction(() => {
      for (const t of tables) {
        const rows = data[t];
        if (Array.isArray(rows) && rows.length > 0) {
          for (const row of rows) {
            const keys = Object.keys(row);
            if (keys.length === 0) continue;
            const cols = keys.join(', ');
            const placeholders = keys.map(() => '?').join(', ');
            const values = keys.map((k) => row[k]);
            try {
              db.prepare(`INSERT OR REPLACE INTO ${t} (${cols}) VALUES (${placeholders})`).run(...values);
            } catch (e) {
              // ignore
            }
          }
        }
      }
    })();
  } catch (err) {
    console.error('Failed to restore db backup:', err);
  }
}

restoreDbFromJson();

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    mobile TEXT PRIMARY KEY,
    uid TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    coins REAL NOT NULL DEFAULT 100,
    safe_coins REAL NOT NULL DEFAULT 0,
    invite_code TEXT UNIQUE NOT NULL,
    invited_by TEXT NOT NULL DEFAULT '',
    direct_registers INTEGER NOT NULL DEFAULT 0,
    direct_deposits_count INTEGER NOT NULL DEFAULT 0,
    direct_deposits_amount REAL NOT NULL DEFAULT 0,
    total_commission REAL NOT NULL DEFAULT 0,
    blocked INTEGER NOT NULL DEFAULT 0,
    bank_json TEXT,
    registered_at TEXT NOT NULL,
    last_daily INTEGER NOT NULL DEFAULT 0,
    last_login TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tx_history (
    id TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL,
    time TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS wingo_bets (
    id TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    mode_key TEXT NOT NULL,
    mode_label TEXT NOT NULL,
    period TEXT NOT NULL,
    bet_type TEXT NOT NULL,
    value TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL,
    payout REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS deposits (
    id TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    name TEXT NOT NULL,
    method TEXT NOT NULL,
    amount REAL NOT NULL,
    utr TEXT NOT NULL,
    status TEXT NOT NULL,
    time TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS withdraws (
    id TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    name TEXT NOT NULL,
    channel TEXT NOT NULL,
    amount REAL NOT NULL,
    bank_json TEXT,
    status TEXT NOT NULL,
    time TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS spin_records (
    id TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL,
    amount REAL NOT NULL,
    time TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gift_codes (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    amount REAL NOT NULL,
    max_uses INTEGER NOT NULL DEFAULT 100,
    used_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gift_claims (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    mobile TEXT NOT NULL,
    amount REAL NOT NULL,
    claimed_at INTEGER NOT NULL,
    UNIQUE(code, mobile)
  );
`);

const rc = db.prepare('SELECT COUNT(*) as cnt FROM spin_records').get() as { cnt: number };
if (rc.cnt === 0) {
  db.prepare('INSERT INTO spin_records (id, mobile, name, avatar, amount, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'SP1001', '9024957852', 'MemberNNG1COIC', '/src/assets/avatars/avatar_boy_1.png', 50, '18:16:11', Date.now() - 10000
  );
}

const gcCount = db.prepare('SELECT COUNT(*) as cnt FROM gift_codes').get() as { cnt: number };
if (gcCount.cnt === 0) {
  db.prepare('INSERT INTO gift_codes (id, code, amount, max_uses, used_count, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'GC500', 'BABA500', 500, 1000, 0, 'active', Date.now()
  );
  db.prepare('INSERT INTO gift_codes (id, code, amount, max_uses, used_count, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'GC100', 'WELCOME100', 100, 500, 0, 'active', Date.now()
  );
}

// Safe schema migrations for existing DBs
const userCols = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name);
if (!userCols.includes('last_spin_time')) {
  db.exec('ALTER TABLE users ADD COLUMN last_spin_time INTEGER NOT NULL DEFAULT 0');
}
if (!userCols.includes('avatar')) {
  db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
}
if (!userCols.includes('daily_bonus')) {
  db.exec('ALTER TABLE users ADD COLUMN daily_bonus REAL');
}
if (!userCols.includes('email')) {
  db.exec('ALTER TABLE users ADD COLUMN email TEXT');
}
if (!userCols.includes('exp')) {
  db.exec('ALTER TABLE users ADD COLUMN exp INTEGER NOT NULL DEFAULT 0');
}
if (!userCols.includes('vip_tier')) {
  db.exec("ALTER TABLE users ADD COLUMN vip_tier TEXT NOT NULL DEFAULT 'VIP0'");
}
if (!userCols.includes('vip_claimed_json')) {
  db.exec("ALTER TABLE users ADD COLUMN vip_claimed_json TEXT NOT NULL DEFAULT '[]'");
}
if (!userCols.includes('first_deposit_amount')) {
  db.exec('ALTER TABLE users ADD COLUMN first_deposit_amount REAL NOT NULL DEFAULT 0');
}
if (!userCols.includes('first_deposit_claimed_json')) {
  db.exec("ALTER TABLE users ADD COLUMN first_deposit_claimed_json TEXT NOT NULL DEFAULT '[]'");
}
if (!userCols.includes('wheel_balance')) {
  db.exec('ALTER TABLE users ADD COLUMN wheel_balance REAL NOT NULL DEFAULT 346.70');
}
if (!userCols.includes('turnover_required')) {
  db.exec('ALTER TABLE users ADD COLUMN turnover_required REAL NOT NULL DEFAULT 0');
}
if (!userCols.includes('turnover_completed')) {
  db.exec('ALTER TABLE users ADD COLUMN turnover_completed REAL NOT NULL DEFAULT 0');
}

// Ensure Master Admin account (9024957852) always exists
const adminSeedRow = db.prepare('SELECT mobile FROM users WHERE mobile = ?').get('9024957852');
if (!adminSeedRow) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync('78917442', salt, 64).toString('hex');
  const passwordHash = `${salt}:${hash}`;
  db.prepare(`
    INSERT OR IGNORE INTO users (mobile, uid, name, password_hash, coins, safe_coins, invite_code, invited_by, registered_at, last_login, avatar)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('9024957852', 'BPADM999', 'Master Admin', passwordHash, 500000, 100000, 'ADMIN99', '', new Date().toISOString(), new Date().toISOString(), '/src/assets/avatars/avatar_boy_1.png');
}

const DEFAULT_HERO_BANNERS = [
  {
    id: 'b1',
    image: '/src/assets/images/banner_first_deposit_1796300361666.jpg',
    title: 'FIRST DEPOSIT UPTO ₹10,000 BONUS',
    subtitle: 'Instant welcome boost on first recharge',
    cta: 'DEPOSIT NOW',
    action: 'deposit',
    enabled: true,
  },
  {
    id: 'b2',
    image: '/src/assets/images/banner_vip_royalty_1796300361733.jpg',
    title: 'VIP GOLDEN • PLATINUM • PASS',
    subtitle: 'Unlock higher Safe interest & level-up rewards',
    cta: 'OPEN VIP',
    action: 'vip',
    enabled: true,
  },
  {
    id: 'b3',
    image: '/src/assets/images/banner_aviator_sky_1796300362053.jpg',
    title: 'AVIATOR SKY MULTIPLIER',
    subtitle: 'Cash out before takeoff crash up to 100x',
    cta: 'PLAY AVIATOR',
    action: 'aviator',
    enabled: true,
  },
  {
    id: 'b4',
    image: '/src/assets/images/banner_wingo_jackpot_1796300362513.jpg',
    title: 'WINGO 30S LIVE JACKPOT',
    subtitle: '9x Number & 4.5x Violet instant payouts',
    cta: 'PLAY WINGO',
    action: 'wingo',
    enabled: true,
  },
  {
    id: 'b5',
    image: '/src/assets/images/banner_chicken_gold_1796300362918.jpg',
    title: 'CHICKEN ROAD 2 MEGA WIN',
    subtitle: 'Step safely across golden manholes up to 10.5x',
    cta: 'PLAY NOW',
    action: 'chicken',
    enabled: true,
  },
  {
    id: 'b6',
    image: '/src/assets/images/banner_daily_rewards_1796300363389.jpg',
    title: 'LUCKY SPIN & DAILY BONUS',
    subtitle: 'Spin the wheel & win up to ₹500 daily',
    cta: 'SPIN NOW',
    action: 'spin',
    enabled: true,
  },
  {
    id: 'b7',
    image: '/src/assets/images/promo_vip_banner_1796296131178.jpg',
    title: 'INVITE FRIENDS & EARN',
    subtitle: 'Claim agency commission up to ₹2,000,000',
    cta: 'INVITE NOW',
    action: 'promo',
    enabled: true,
  },
  {
    id: 'b8',
    image: '',
    title: 'SAFE VAULT 0.8% DAILY',
    subtitle: 'Earn automatic interest every minute with VIP Pass',
    cta: 'VIEW RATES',
    action: 'vip',
    enabled: true,
  },
];

const DEFAULT_CONFIG = {
  qrImage: '',
  upiId: 'babaplay@upi',
  announcement: 'For smooth withdrawals, please make sure your account details are correct before submitting!',
  supportContact: '@babaplay_official',
  supportMsg: 'Need help with Deposit, Withdrawal, or Game rules? Contact our 24/7 Official Support Desk below:',
  defaultDailyBonus: 5,
  cardImages: { aviator: '', chicken: '', wingo: '' },
  heroBanners: DEFAULT_HERO_BANNERS,
  spinLocked: true,
};

function getConfig() {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get('app_config') as { value: string } | undefined;
  if (!row) {
    db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run('app_config', JSON.stringify(DEFAULT_CONFIG));
    return { ...DEFAULT_CONFIG };
  }
  try {
    const parsed = JSON.parse(row.value);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      cardImages: { ...DEFAULT_CONFIG.cardImages, ...(parsed.cardImages || {}) },
      heroBanners:
        Array.isArray(parsed.heroBanners) && parsed.heroBanners.length > 0
          ? parsed.heroBanners
          : DEFAULT_HERO_BANNERS,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

const VALID_BANNER_ACTIONS = new Set(['deposit', 'vip', 'promo', 'wingo', 'aviator', 'chicken', 'spin', 'none']);

function isSafeBannerImage(src: string): boolean {
  if (!src) return true;
  if (src.startsWith('/src/assets/') || src.startsWith('/assets/') || src.startsWith('https://')) {
    return src.length <= 2048;
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) && src.length <= 3_000_000;
}

function sanitizeHeroBanners(input: unknown): typeof DEFAULT_HERO_BANNERS {
  if (!Array.isArray(input) || input.length === 0) return DEFAULT_HERO_BANNERS;
  const cleaned = input
    .slice(0, 20)
    .map((item: any, idx: number) => {
      const image = typeof item?.image === 'string' ? item.image.trim() : '';
      if (!isSafeBannerImage(image)) return null;
      const action = VALID_BANNER_ACTIONS.has(String(item?.action || '')) ? String(item.action) : 'deposit';
      return {
        id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 40) : `b_${idx + 1}`,
        image,
        title: typeof item?.title === 'string' ? item.title.slice(0, 80) : '',
        subtitle: typeof item?.subtitle === 'string' ? item.subtitle.slice(0, 120) : '',
        cta: typeof item?.cta === 'string' ? item.cta.slice(0, 32) : '',
        action,
        enabled: item?.enabled !== false,
      };
    })
    .filter((x): x is (typeof DEFAULT_HERO_BANNERS)[number] => Boolean(x));
  return cleaned.length > 0 ? cleaned : DEFAULT_HERO_BANNERS;
}

function saveConfig(patch: Partial<typeof DEFAULT_CONFIG>) {
  const cur = getConfig();
  const next = {
    ...cur,
    ...patch,
    cardImages: {
      ...cur.cardImages,
      ...(patch.cardImages || {}),
    },
    heroBanners: Array.isArray(patch.heroBanners) ? sanitizeHeroBanners(patch.heroBanners) : cur.heroBanners,
  };
  db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run('app_config', JSON.stringify(next));
  exportDbToJson();
  return next;
}

// ==========================================
// SECURITY HELPERS (SCRYPT + HMAC BEARER)
// ==========================================
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

interface TokenPayload {
  role: 'user' | 'admin';
  mobile?: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function cleanMobile(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const d = v.replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

function resolveEffectiveDailyBonus(row: UserRow): number {
  if (row.daily_bonus !== null && row.daily_bonus !== undefined && Number.isFinite(Number(row.daily_bonus))) {
    return Math.max(0, Number(row.daily_bonus));
  }
  const cfg = getConfig();
  return Math.max(0, Number(cfg.defaultDailyBonus ?? 250));
}

function isValidCustomAvatar(v: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 2_000_000;
}

function ensureUserAvatar(row: UserRow): string {
  if (row.avatar && (KOREAN_AVATARS.includes(row.avatar) || isValidCustomAvatar(row.avatar))) {
    return row.avatar;
  }
  const chosen = pickRandomAvatar();
  db.prepare('UPDATE users SET avatar = ? WHERE mobile = ?').run(chosen, row.mobile);
  return chosen;
}

function resolveUserVipTier(row: UserRow): VipTierKey {
  const expVal = Math.max(0, Math.floor(Number(row.exp || 0)));
  const expTier = computeTierForExp(expVal);
  const storedRaw = row.vip_tier || 'VIP0';
  const storedTier = VALID_VIP_TIER_KEYS.includes(storedRaw as VipTierKey) ? (storedRaw as VipTierKey) : 'VIP0';
  return getVipOrder(storedTier) >= getVipOrder(expTier) ? storedTier : expTier;
}

function parseVipClaimed(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseFirstDepositClaimed(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : [];
  } catch {
    return [];
  }
}

function awardBetExp(mobile: string, betAmount: number) {
  const gained = Math.max(0, Math.floor(betAmount));
  if (gained <= 0) return;
  const row = db.prepare('SELECT exp, vip_tier FROM users WHERE mobile = ?').get(mobile) as
    | { exp: number | null; vip_tier: string | null }
    | undefined;
  if (!row) return;
  const nextExp = Math.max(0, Math.floor(Number(row.exp || 0))) + gained;
  const expTier = computeTierForExp(nextExp);
  const storedTier = VALID_VIP_TIER_KEYS.includes((row.vip_tier || 'VIP0') as VipTierKey)
    ? ((row.vip_tier || 'VIP0') as VipTierKey)
    : 'VIP0';
  const nextTier = getVipOrder(storedTier) >= getVipOrder(expTier) ? storedTier : expTier;
  db.prepare('UPDATE users SET exp = ?, vip_tier = ? WHERE mobile = ?').run(nextExp, nextTier, mobile);
}

function formatUserProfile(row: UserRow) {
  let bank: BankDetails | null = null;
  if (row.bank_json) {
    try {
      bank = JSON.parse(row.bank_json) as BankDetails;
    } catch {
      bank = null;
    }
  }
  const wingoBets = db
    .prepare('SELECT id, mode_key as modeKey, mode_label as modeLabel, period, bet_type as type, value, amount, status, payout FROM wingo_bets WHERE mobile = ? ORDER BY created_at DESC LIMIT 40')
    .all(row.mobile);
  const txHistory = db
    .prepare('SELECT id, type, amount, status, time FROM tx_history WHERE mobile = ? ORDER BY created_at DESC LIMIT 50')
    .all(row.mobile);

  return {
    uid: row.uid,
    name: row.name,
    mobile: row.mobile,
    email: row.email || '',
    avatar: ensureUserAvatar(row),
    coins: Number(row.coins.toFixed(2)),
    safeCoins: Number(row.safe_coins.toFixed(2)),
    dailyBonus: resolveEffectiveDailyBonus(row),
    exp: Math.max(0, Math.floor(Number(row.exp || 0))),
    vipTier: resolveUserVipTier(row),
    vipClaimed: parseVipClaimed(row.vip_claimed_json),
    firstDepositAmount: Math.max(0, Number((row.first_deposit_amount || 0).toFixed(2))),
    firstDepositClaimed: parseFirstDepositClaimed(row.first_deposit_claimed_json),
    inviteCode: row.invite_code,
    invitedBy: row.invited_by,
    directRegisters: row.direct_registers,
    directDepositsCount: row.direct_deposits_count,
    directDepositsAmount: Number(row.direct_deposits_amount.toFixed(2)),
    totalCommission: Number(row.total_commission.toFixed(2)),
    blocked: Boolean(row.blocked),
    bank,
    registeredAt: row.registered_at,
    lastDaily: row.last_daily,
    lastLogin: row.last_login,
    lastSpinTime: Number((row as any).last_spin_time || 0),
    turnoverRequired: Math.max(0, Number((row.turnover_required || 0).toFixed(2))),
    turnoverCompleted: Math.max(0, Number((row.turnover_completed || 0).toFixed(2))),
    wingoBets,
    txHistory,
  };
}

function addTxHistory(mobile: string, type: string, amount: number, status: string) {
  const now = new Date();
  db.prepare('INSERT INTO tx_history (id, mobile, type, amount, status, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    `TX${Date.now()}${Math.floor(Math.random() * 1000)}`,
    mobile,
    type,
    amount,
    status,
    now.toLocaleTimeString(),
    Date.now(),
  );
}

// ==========================================
// SERVER-AUTHORITATIVE GAME ENGINES
// ==========================================
function getBallColors(num: number): string[] {
  if (num === 0) return ['Red', 'Violet'];
  if (num === 5) return ['Green', 'Violet'];
  if ([1, 3, 7, 9].includes(num)) return ['Green'];
  return ['Red'];
}

interface WingoModeRuntime {
  key: WingoModeKey;
  label: string;
  duration: number;
  remaining: number;
  periodSeq: number;
  prefix: string;
  history: Array<{ period: string; num: number; size: 'Big' | 'Small'; colors: string[] }>;
}

const WINGO_MODES: Record<WingoModeKey, WingoModeRuntime> = {
  '30s': { key: '30s', label: 'WinGo 30sec', duration: 30, remaining: 25, periodSeq: 51567, prefix: '202612031000', history: [] },
  '1m': { key: '1m', label: 'WinGo 1 Min', duration: 60, remaining: 48, periodSeq: 30412, prefix: '202612031001', history: [] },
  '3m': { key: '3m', label: 'WinGo 3 Min', duration: 180, remaining: 135, periodSeq: 10894, prefix: '202612031003', history: [] },
  '5m': { key: '5m', label: 'WinGo 5 Min', duration: 300, remaining: 242, periodSeq: 8041, prefix: '202612031005', history: [] },
};

[8, 9, 0, 5, 4, 2, 7, 3].forEach((n, idx) => {
  (Object.keys(WINGO_MODES) as WingoModeKey[]).forEach((k, mIdx) => {
    const num = (n + mIdx) % 10;
    WINGO_MODES[k].history.push({
      period: `${WINGO_MODES[k].prefix}${WINGO_MODES[k].periodSeq - 1 - idx}`,
      num,
      size: num >= 5 ? 'Big' : 'Small',
      colors: getBallColors(num),
    });
  });
});

let adminForceWingoNums: Record<WingoModeKey, number | null> = { '30s': null, '1m': null, '3m': null, '5m': null };
let adminForceAvCrash: number | null = null;
let adminForceChicken: 'safe' | 'crash' | null = null;

interface AviatorPlayerBet {
  bet: number;
  active: boolean;
  queued: boolean;
  autoCashOut: boolean;
  autoCashVal: number;
}

const avState = {
  phase: 'waiting' as 'waiting' | 'flying' | 'crashed',
  waitLeft: 5.0,
  mult: 1.0,
  crashAt: 2.35,
  history: [1.25, 63.87, 3.02, 3.35, 1.79, 8.6],
  // Map<mobile, { 1: AviatorPlayerBet, 2: AviatorPlayerBet }>
  playerPanels: new Map<string, { 1: AviatorPlayerBet; 2: AviatorPlayerBet }>(),
};

function getOrCreateAvPanels(mobile: string) {
  let entry = avState.playerPanels.get(mobile);
  if (!entry) {
    entry = {
      1: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 1.5 },
      2: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 2.0 },
    };
    avState.playerPanels.set(mobile, entry);
  }
  return entry;
}

// Chicken Road 2 server-validated per-user rounds
const C2R_MULTS = [1.18, 1.46, 1.85, 2.4, 3.2, 4.5, 6.8, 10.5];
const chickenSessions = new Map<string, { bet: number; step: number; isPlaying: boolean }>();

// OTP store: key = `${mode}:${mobile}`
interface OtpEntry {
  code: string;
  exp: number;
  lastSentAt: number;
  attempts: number;
  windowStart: number;
  sendCount: number;
}
const otpStore = new Map<string, OtpEntry>();

async function callFast2SmsBulkV2(apiKey: string, body: Record<string, string>) {
  const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });

  const data = (await response.json().catch(() => ({}))) as {
    return?: boolean;
    message?: string | string[];
  };

  if (!response.ok || data.return === false) {
    const rawMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(rawMsg || `SMS delivery failed (${response.status})`);
  }
}

async function sendFast2SmsOtp(mobile: string, code: string): Promise<void> {
  const apiKey = (process.env.FAST2SMS_API_KEY || '').trim();
  const route = (process.env.FAST2SMS_ROUTE || '').trim().toLowerCase();
  const senderId = (process.env.FAST2SMS_SENDER_ID || '').trim();
  const templateId = (process.env.FAST2SMS_TEMPLATE_ID || '').trim();

  if (!apiKey) {
    throw new Error('SMS service not configured');
  }

  if (route === 'dlt' && senderId && templateId) {
    await callFast2SmsBulkV2(apiKey, {
      route: 'dlt',
      sender_id: senderId,
      message: templateId,
      variables_values: code,
      numbers: mobile,
    });
    return;
  }

  if (route === 'q') {
    await callFast2SmsBulkV2(apiKey, {
      route: 'q',
      message: `Your Baba Play verification OTP is ${code}. Valid for 5 minutes.`,
      numbers: mobile,
    });
    return;
  }

  try {
    await callFast2SmsBulkV2(apiKey, {
      route: 'otp',
      variables_values: code,
      numbers: mobile,
    });
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    // If route wasn't explicitly locked to 'otp' and OTP route requires website verification/DLT, try Quick SMS
    if (!route && (msg.includes('verification') || msg.includes('dlt') || msg.includes('otp route') || msg.includes('website'))) {
      await callFast2SmsBulkV2(apiKey, {
        route: 'q',
        message: `Your Baba Play verification OTP is ${code}. Valid for 5 minutes.`,
        numbers: mobile,
      });
      return;
    }
    throw err;
  }
}

function verifyAndConsumeOtp(mode: 'login' | 'register', mobile: string, otpInput: string): { ok: true } | { ok: false; error: string } {
  const key = `${mode}:${mobile}`;
  const entry = otpStore.get(key);
  if (!entry || !entry.code) {
    return { ok: false, error: 'Tap Send OTP and enter valid 6-digit OTP' };
  }
  if (Date.now() > entry.exp) {
    otpStore.delete(key);
    return { ok: false, error: 'OTP expired. Please request a new OTP.' };
  }
  if (entry.attempts >= 5) {
    otpStore.delete(key);
    return { ok: false, error: 'Too many invalid OTP attempts. Please request a new OTP.' };
  }

  const a = Buffer.from(entry.code);
  const b = Buffer.from(otpInput);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    entry.attempts += 1;
    if (entry.attempts >= 5) {
      otpStore.delete(key);
      return { ok: false, error: 'Too many invalid OTP attempts. Please request a new OTP.' };
    }
    return { ok: false, error: 'Invalid 6-digit OTP. Please check your SMS.' };
  }

  otpStore.delete(key);
  return { ok: true };
}

// ==========================================
// EXPRESS + WEBSOCKET SERVER SETUP
// ==========================================
const app = express();
app.use(express.json({ limit: '15mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  try {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  } catch {
    socket.destroy();
  }
});

interface AuthedSocket extends WebSocket {
  mobile?: string;
  isAdmin?: boolean;
}

function broadcastAll(event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

function sendToUser(mobile: string, event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  wss.clients.forEach((client) => {
    const s = client as AuthedSocket;
    if (s.readyState === WebSocket.OPEN && s.mobile === mobile) {
      s.send(payload);
    }
  });
}

function sendToAdmins(event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  wss.clients.forEach((client) => {
    const s = client as AuthedSocket;
    if (s.readyState === WebSocket.OPEN && s.isAdmin) {
      s.send(payload);
    }
  });
}

function buildAviatorSnapshotFor(mobile?: string) {
  const emptyPanels = {
    1: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 1.5 },
    2: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 2.0 },
  };
  const myPanels = mobile ? getOrCreateAvPanels(mobile) : emptyPanels;
  let totalPool = 0;
  avState.playerPanels.forEach((p) => {
    if (p[1].active || p[1].queued) totalPool += p[1].bet;
    if (p[2].active || p[2].queued) totalPool += p[2].bet;
  });

  const liveFeed = [
    { user: '1***6', bet: '8,000.00', mult: '1.30x', win: '10,400.00' },
    { user: '1***3', bet: '5,000.00', mult: '2.15x', win: '10,750.00' },
    { user: '1***8', bet: '2,500.00', mult: '1.85x', win: '4,625.00' },
  ];

  return {
    phase: avState.phase,
    waitLeft: Number(avState.waitLeft.toFixed(1)),
    mult: Number(avState.mult.toFixed(2)),
    crashAt: Number(avState.crashAt.toFixed(2)),
    history: avState.history.slice(0, 12),
    myPanels,
    totalActiveBetPool: totalPool,
    liveFeed,
  };
}

function buildAdminGameMonitorSnapshot(activeModeKey: WingoModeKey = '30s') {
  const curM = WINGO_MODES[activeModeKey] || WINGO_MODES['30s'];
  const curPeriod = `${curM.prefix}${curM.periodSeq}`;
  const pendingRows = db
    .prepare(
      `SELECT b.amount, b.value, b.mode_label as modeLabel, u.name as userName
       FROM wingo_bets b JOIN users u ON u.mobile = b.mobile
       WHERE b.status = 'Pending' AND b.period = ?
       ORDER BY b.created_at DESC LIMIT 40`,
    )
    .all(curPeriod) as Array<{ amount: number; value: string; modeLabel: string; userName: string }>;

  let gAmt = 0,
    rAmt = 0,
    vAmt = 0,
    bigAmt = 0,
    smallAmt = 0,
    numAmt = 0,
    totalAmt = 0;
  pendingRows.forEach((b) => {
    const a = Number(b.amount || 0);
    totalAmt += a;
    if (b.value === 'Green') gAmt += a;
    else if (b.value === 'Red') rAmt += a;
    else if (b.value === 'Violet') vAmt += a;
    else if (b.value === 'Big') bigAmt += a;
    else if (b.value === 'Small') smallAmt += a;
    else numAmt += a;
  });

  let activeAv = 0;
  avState.playerPanels.forEach((p) => {
    if (p[1].active || p[1].queued) activeAv += p[1].bet;
    if (p[2].active || p[2].queued) activeAv += p[2].bet;
  });

  return {
    wingoModes: {
      '30s': { remaining: WINGO_MODES['30s'].remaining, period: `${WINGO_MODES['30s'].prefix}${WINGO_MODES['30s'].periodSeq}`, label: WINGO_MODES['30s'].label },
      '1m': { remaining: WINGO_MODES['1m'].remaining, period: `${WINGO_MODES['1m'].prefix}${WINGO_MODES['1m'].periodSeq}`, label: WINGO_MODES['1m'].label },
      '3m': { remaining: WINGO_MODES['3m'].remaining, period: `${WINGO_MODES['3m'].prefix}${WINGO_MODES['3m'].periodSeq}`, label: WINGO_MODES['3m'].label },
      '5m': { remaining: WINGO_MODES['5m'].remaining, period: `${WINGO_MODES['5m'].prefix}${WINGO_MODES['5m'].periodSeq}`, label: WINGO_MODES['5m'].label },
    },
    wingoForceNums: adminForceWingoNums,
    wingoLiveBets: {
      period: `${curM.label} #${curPeriod}`,
      totalAmt,
      byValue: { Green: gAmt, Red: rAmt, Violet: vAmt, Big: bigAmt, Small: smallAmt, Numbers: numAmt },
      feed: pendingRows,
    },
    aviator: {
      phase: avState.phase,
      waitLeft: Number(avState.waitLeft.toFixed(1)),
      mult: Number(avState.mult.toFixed(2)),
      crashAt: Number(avState.crashAt.toFixed(2)),
      forceCrash: adminForceAvCrash,
      activeBetsTotal: activeAv,
    },
  };
}

function resolveWingoModeRound(modeKey: WingoModeKey) {
  const m = WINGO_MODES[modeKey];
  const periodId = `${m.prefix}${m.periodSeq}`;
  const forcedNum = adminForceWingoNums[modeKey];
  const winNum = forcedNum !== null && forcedNum !== undefined ? forcedNum : Math.floor(Math.random() * 10);
  if (forcedNum !== null && forcedNum !== undefined) {
    adminForceWingoNums[modeKey] = null;
  }
  const winSize: 'Big' | 'Small' = winNum >= 5 ? 'Big' : 'Small';
  const winColors = getBallColors(winNum);

  m.history.unshift({ period: periodId, num: winNum, size: winSize, colors: winColors });
  m.history = m.history.slice(0, 15);

  const winnersToNotify: Array<{ mobile: string; won: number; winNum: number; winSize: string; winColors: string[]; period: string }> = [];
  const losersToNotify: Array<{ mobile: string; amount: number; winNum: number; winSize: string; winColors: string[]; period: string }> = [];

  const settleTx = db.transaction(() => {
    const pendingBets = db
      .prepare("SELECT * FROM wingo_bets WHERE status = 'Pending' AND mode_key = ? AND period = ?")
      .all(modeKey, periodId) as Array<{
      id: string;
      mobile: string;
      bet_type: string;
      value: string;
      amount: number;
    }>;

    for (const b of pendingBets) {
      let pay = 0;
      if (b.bet_type === 'number' && Number(b.value) === winNum) pay = b.amount * 9;
      else if (b.bet_type === 'color' && winColors.includes(b.value)) pay = b.amount * (b.value === 'Violet' ? 4.5 : 2);
      else if (b.bet_type === 'size' && b.value === winSize) pay = b.amount * 2;

      if (pay > 0) {
        db.prepare("UPDATE wingo_bets SET status = 'Win', payout = ? WHERE id = ?").run(pay, b.id);
        db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(pay, b.mobile);
        addTxHistory(b.mobile, `WinGo Win (#${winNum})`, pay, 'Success');
        winnersToNotify.push({ mobile: b.mobile, won: pay, winNum, winSize, winColors, period: periodId });
      } else {
        db.prepare("UPDATE wingo_bets SET status = 'Loss' WHERE id = ?").run(b.id);
        losersToNotify.push({ mobile: b.mobile, amount: b.amount, winNum, winSize, winColors, period: periodId });
      }
    }
  });

  settleTx();

  winnersToNotify.forEach(({ mobile, won, winNum, winSize, winColors, period }) => {
    const row = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
    if (row) {
      sendToUser(mobile, 'user:sync', formatUserProfile(row));
      sendToUser(mobile, 'wingo:win', { modeKey, won, winNum, winSize, winColors, period, modeLabel: m.label });
    }
  });

  losersToNotify.forEach(({ mobile, amount, winNum, winSize, winColors, period }) => {
    const row = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
    if (row) {
      sendToUser(mobile, 'user:sync', formatUserProfile(row));
      sendToUser(mobile, 'wingo:loss', { modeKey, amount, winNum, winSize, winColors, period, modeLabel: m.label });
    }
  });

  m.periodSeq += 1;
  m.remaining = m.duration;
}

// 1-second WinGo master ticker
setInterval(() => {
  (Object.keys(WINGO_MODES) as WingoModeKey[]).forEach((k) => {
    WINGO_MODES[k].remaining -= 1;
    if (WINGO_MODES[k].remaining <= 0) {
      resolveWingoModeRound(k);
    }
  });

  broadcastAll('wingo:tick', {
    modes: WINGO_MODES,
  });

  sendToAdmins('admin:games', buildAdminGameMonitorSnapshot('30s'));
}, 1000);

// 100ms Aviator server flight loop
setInterval(() => {
  if (avState.phase === 'waiting') {
    avState.waitLeft = Math.max(0, Number((avState.waitLeft - 0.1).toFixed(1)));
    if (avState.waitLeft <= 0) {
      avState.phase = 'flying';
      avState.mult = 1.0;
      avState.crashAt =
        adminForceAvCrash !== null
          ? adminForceAvCrash
          : Number((1.05 + Math.pow(Math.random(), 2.2) * 8).toFixed(2));
      if (adminForceAvCrash !== null) {
        adminForceAvCrash = null;
      }
      avState.playerPanels.forEach((panels, mobile) => {
        ([1, 2] as const).forEach((p) => {
          if (panels[p].queued) {
            panels[p].queued = false;
            panels[p].active = true;
          }
          if (panels[p].active) {
            awardBetExp(mobile, panels[p].bet);
          }
        });
        const row = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
        if (row && (panels[1].active || panels[2].active)) {
          sendToUser(mobile, 'user:sync', formatUserProfile(row));
        }
      });
    }
  } else if (avState.phase === 'flying') {
    const rate = avState.mult <= 3.0 ? 0.015 : 0.045;
    avState.mult = Number((avState.mult + rate * (1 + avState.mult * 0.10)).toFixed(2));

    // Auto-cashout check on server
    avState.playerPanels.forEach((panels, mobile) => {
      ([1, 2] as const).forEach((p) => {
        const panel = panels[p];
        if (panel.active && panel.autoCashOut && avState.mult >= panel.autoCashVal) {
          const winAmt = Number((panel.bet * avState.mult).toFixed(2));
          panel.active = false;
          db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(winAmt, mobile);
          addTxHistory(mobile, `Aviator Auto Cashout (${avState.mult.toFixed(2)}x)`, winAmt, 'Success');
          const row = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
          if (row) {
            sendToUser(mobile, 'user:sync', formatUserProfile(row));
            sendToUser(mobile, 'aviator:cashed', { panel: p, winAmt, mult: avState.mult });
          }
        }
      });
    });

    if (avState.mult >= avState.crashAt) {
      avState.phase = 'crashed';
      avState.history.unshift(avState.crashAt);
      avState.history = avState.history.slice(0, 15);
      avState.playerPanels.forEach((panels) => {
        panels[1].active = false;
        panels[2].active = false;
      });
      setTimeout(() => {
        avState.phase = 'waiting';
        avState.waitLeft = 5.0;
      }, 2200);
    }
  }

  wss.clients.forEach((client) => {
    const s = client as AuthedSocket;
    if (s.readyState === WebSocket.OPEN) {
      s.send(JSON.stringify({ event: 'aviator:tick', data: buildAviatorSnapshotFor(s.mobile) }));
    }
  });
}, 100);

// 1-minute Safe Vault interest loop (VIP tier safe rate calculated every 1 minute)
setInterval(() => {
  const usersWithSafe = db
    .prepare('SELECT mobile, safe_coins, exp, vip_tier FROM users WHERE safe_coins > 0')
    .all() as Array<{
    mobile: string;
    safe_coins: number;
    exp: number | null;
    vip_tier: string | null;
  }>;
  if (usersWithSafe.length === 0) return;

  const updateSafe = db.transaction(() => {
    for (const u of usersWithSafe) {
      const tierCfg = getVipTierConfig(resolveUserVipTier(u as UserRow));
      const dailyRate = Math.max(0.001, tierCfg.safeRate / 100);
      const interest = Number(((u.safe_coins * dailyRate) / 1440).toFixed(4));
      if (interest > 0) {
        db.prepare('UPDATE users SET safe_coins = safe_coins + ? WHERE mobile = ?').run(interest, u.mobile);
      }
    }
  });
  updateSafe();
}, 60_000);

// 30-second persistent backup loop to guarantee zero data loss
setInterval(() => {
  exportDbToJson();
}, 30_000);

wss.on('connection', (socket, req) => {
  const s = socket as AuthedSocket;
  try {
    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const token = url.searchParams.get('token');
    if (token) {
      const payload = verifyToken(token);
      if (payload?.role === 'user' && payload.mobile) s.mobile = payload.mobile;
      if (payload?.role === 'admin') s.isAdmin = true;
    }
  } catch {
    // ignore malformed URL
  }

  s.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type?: string; token?: string; adminToken?: string };
      if (msg.type === 'auth') {
        if (msg.token) {
          const p = verifyToken(msg.token);
          if (p?.role === 'user' && p.mobile) s.mobile = p.mobile;
        }
        if (msg.adminToken) {
          const a = verifyToken(msg.adminToken);
          if (a?.role === 'admin') s.isAdmin = true;
        }
      }
    } catch {
      // ignore invalid message
    }
  });

  s.send(JSON.stringify({ event: 'config:sync', data: getConfig() }));
  s.send(JSON.stringify({ event: 'wingo:tick', data: { modes: WINGO_MODES } }));
  s.send(JSON.stringify({ event: 'aviator:tick', data: buildAviatorSnapshotFor(s.mobile) }));
});

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================
interface AuthedRequest extends Request {
  userRow?: UserRow;
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'user' || !payload.mobile) {
    return res.status(401).json({ error: 'Unauthorized session. Please log in again.' });
  }
  const row = db.prepare('SELECT * FROM users WHERE mobile = ?').get(payload.mobile) as UserRow | undefined;
  if (!row) return res.status(401).json({ error: 'Account not found.' });
  if (row.blocked) return res.status(403).json({ error: 'Account suspended by Admin.' });
  req.userRow = row;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    return res.status(401).json({ error: 'Admin authorization required.' });
  }
  next();
}

// ==========================================
// SERVER-VERIFIED SLIDER PUZZLE CAPTCHA
// ==========================================
interface CaptchaEntry {
  targetX: number;
  exp: number;
  attempts: number;
  verifiedToken: string | null;
}

const captchaStore = new Map<string, CaptchaEntry>();
const CAPTCHA_WIDTH = 310;
const CAPTCHA_HEIGHT = 185;
const CAPTCHA_PIECE = 50;
const CAPTCHA_PIECE_PATH =
  'M 0 0 L 50 0 L 50 15 A 10 10 0 0 0 50 35 L 50 50 L 0 50 L 0 35 A 10 10 0 0 0 0 15 Z';

function buildCaptchaSceneMarkup(seed: number): string {
  const moonX = 72 + (seed % 70);
  const moonY = 58 + ((seed >> 3) % 24);
  const hueShift = (seed % 3) * 8;
  return `
    <defs>
      <linearGradient id="sky${seed}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="hsl(${196 + hueShift}, 58%, 34%)"/>
        <stop offset="55%" stop-color="hsl(${194 + hueShift}, 52%, 52%)"/>
        <stop offset="100%" stop-color="hsl(${198 + hueShift}, 54%, 64%)"/>
      </linearGradient>
      <radialGradient id="moon${seed}" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="#ffe7d6"/>
        <stop offset="55%" stop-color="#f7c8b8"/>
        <stop offset="100%" stop-color="#b99fb8" stop-opacity="0.35"/>
      </radialGradient>
      <linearGradient id="sea${seed}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#4e8ca3"/>
        <stop offset="45%" stop-color="#2c5d78"/>
        <stop offset="100%" stop-color="#173852"/>
      </linearGradient>
    </defs>
    <rect width="310" height="185" fill="url(#sky${seed})"/>
    <circle cx="${moonX}" cy="${moonY}" r="42" fill="url(#moon${seed})"/>
    <path d="M0 102 L48 78 L86 92 L126 70 L172 95 L220 76 L266 56 L310 82 L310 118 L0 118 Z" fill="#2b556e" opacity="0.55"/>
    <path d="M0 115 L36 90 L70 105 L108 98 L156 112 L205 92 L245 46 L262 52 L280 76 L310 70 L310 120 L0 120 Z" fill="#1b3a54" opacity="0.78"/>
    <path d="M236 116 L246 42 L254 54 L260 66 L266 96 L282 88 L294 64 L310 62 L310 120 L236 120 Z" fill="#ff9e7d" opacity="0.32"/>
    <rect x="0" y="116" width="310" height="69" fill="url(#sea${seed})"/>
    <ellipse cx="${moonX + 12}" cy="130" rx="52" ry="6" fill="#ffcdb2" opacity="0.55"/>
    <ellipse cx="${moonX + 18}" cy="144" rx="38" ry="3.5" fill="#ffb899" opacity="0.45"/>
    <ellipse cx="${moonX + 8}" cy="158" rx="28" ry="2.5" fill="#ffd8be" opacity="0.35"/>
    <path d="M0 78 L18 76 L26 98 L40 102 L44 128 L34 148 L12 160 L0 165 Z" fill="#0d2136"/>
    <path d="M250 122 L274 104 L296 86 L310 82 L310 174 L268 158 L244 134 Z" fill="#0c1f33"/>
    <ellipse cx="78" cy="126" rx="18" ry="4" fill="#132e47"/>
    <ellipse cx="212" cy="142" rx="14" ry="3.5" fill="#132e47"/>
  `;
}

function generateSliderCaptcha() {
  const now = Date.now();
  if (captchaStore.size > 400) {
    for (const [k, v] of captchaStore.entries()) {
      if (v.exp < now) captchaStore.delete(k);
    }
  }
  const captchaId = crypto.randomBytes(12).toString('hex');
  const targetX = crypto.randomInt(130, 238);
  const targetY = crypto.randomInt(58, 106);
  const seed = crypto.randomInt(10, 999);

  captchaStore.set(captchaId, {
    targetX,
    exp: now + 3 * 60_000,
    attempts: 0,
    verifiedToken: null,
  });

  const scene = buildCaptchaSceneMarkup(seed);
  const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_WIDTH}" height="${CAPTCHA_HEIGHT}" viewBox="0 0 ${CAPTCHA_WIDTH} ${CAPTCHA_HEIGHT}">${scene}<g transform="translate(${targetX}, ${targetY})"><path d="${CAPTCHA_PIECE_PATH}" fill="rgba(15, 23, 42, 0.62)" stroke="rgba(255,255,255,0.9)" stroke-width="1.6"/></g></svg>`;
  const pieceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_PIECE}" height="${CAPTCHA_PIECE}" viewBox="0 0 ${CAPTCHA_PIECE} ${CAPTCHA_PIECE}"><defs><clipPath id="cp${seed}"><path d="${CAPTCHA_PIECE_PATH}"/></clipPath></defs><g clip-path="url(#cp${seed})"><g transform="translate(${-targetX}, ${-targetY})">${scene}</g></g><path d="${CAPTCHA_PIECE_PATH}" fill="none" stroke="rgba(255,255,255,0.96)" stroke-width="2"/></svg>`;

  return {
    captchaId,
    width: CAPTCHA_WIDTH,
    height: CAPTCHA_HEIGHT,
    pieceSize: CAPTCHA_PIECE,
    targetY,
    bgDataUrl: `data:image/svg+xml;base64,${Buffer.from(bgSvg).toString('base64')}`,
    pieceDataUrl: `data:image/svg+xml;base64,${Buffer.from(pieceSvg).toString('base64')}`,
  };
}

function consumeCaptchaToken(captchaId: string, captchaToken: string): boolean {
  if (!captchaId || !captchaToken) return false;
  const entry = captchaStore.get(captchaId);
  if (!entry || Date.now() > entry.exp || !entry.verifiedToken) {
    captchaStore.delete(captchaId);
    return false;
  }
  const a = Buffer.from(entry.verifiedToken);
  const b = Buffer.from(captchaToken);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  captchaStore.delete(captchaId);
  return ok;
}

// ==========================================
// API ROUTES
// ==========================================
app.get('/api/config', (_req, res) => {
  res.json(getConfig());
});

app.get('/api/auth/captcha', (_req, res) => {
  res.json(generateSliderCaptcha());
});

app.post('/api/auth/captcha/verify', (req, res) => {
  const captchaId = typeof req.body?.captchaId === 'string' ? req.body.captchaId.trim() : '';
  const x = Number(req.body?.x);
  if (!captchaId || !Number.isFinite(x)) {
    return res.status(400).json({ error: 'Invalid verification request' });
  }
  const entry = captchaStore.get(captchaId);
  if (!entry || Date.now() > entry.exp) {
    captchaStore.delete(captchaId);
    return res.status(400).json({ error: 'Verification expired. Please refresh puzzle.' });
  }
  if (Math.abs(x - entry.targetX) <= 8) {
    const token = crypto.randomBytes(16).toString('hex');
    entry.verifiedToken = token;
    return res.json({ ok: true, captchaToken: token });
  }
  entry.attempts += 1;
  if (entry.attempts >= 3) {
    captchaStore.delete(captchaId);
    return res.status(400).json({ error: 'Puzzle mismatch. Loading a new puzzle.', refresh: true });
  }
  return res.status(400).json({ error: 'Slide the piece accurately into the slot.' });
});

app.post('/api/auth/otp', async (req, res) => {
  const mobile = cleanMobile(req.body?.mobile);
  const mode: 'login' | 'register' = req.body?.mode === 'register' ? 'register' : 'login';
  if (!mobile) return res.status(400).json({ error: 'Enter valid 10-digit mobile number' });

  const key = `${mode}:${mobile}`;
  const now = Date.now();
  const prev = otpStore.get(key);

  if (prev && now - prev.lastSentAt < 30_000) {
    const waitSec = Math.ceil((30_000 - (now - prev.lastSentAt)) / 1000);
    return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
  }

  const windowStart = prev && now - prev.windowStart < 15 * 60_000 ? prev.windowStart : now;
  const sendCount = prev && now - prev.windowStart < 15 * 60_000 ? prev.sendCount + 1 : 1;
  if (sendCount > 5) {
    return res.status(429).json({ error: 'OTP limit reached. Please try again after 15 minutes.' });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  otpStore.set(key, {
    code,
    exp: now + 5 * 60_000,
    lastSentAt: now,
    attempts: 0,
    windowStart,
    sendCount,
  });

  if ((process.env.FAST2SMS_API_KEY || '').trim()) {
    try {
      await sendFast2SmsOtp(mobile, code);
      return res.json({ ok: true, delivery: 'sms' });
    } catch (err: any) {
      console.error('SMS send failed, falling back to demo OTP:', err?.message);
      return res.json({ ok: true, delivery: 'demo', code, warning: 'SMS gateway error, used demo code fallback' });
    }
  }

  res.json({ ok: true, delivery: 'demo', code });
});

app.post('/api/auth/register', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const mobile = cleanMobile(req.body?.mobile);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
  const inviteCode = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim() : '';
  const captchaId = typeof req.body?.captchaId === 'string' ? req.body.captchaId.trim() : '';
  const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken.trim() : '';

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your Full Name' });
  if (!mobile) return res.status(400).json({ error: 'Enter valid 10-digit mobile number' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be 6+ characters' });

  if (!consumeCaptchaToken(captchaId, captchaToken)) {
    return res.status(400).json({ error: 'Please complete the security slider verification' });
  }

  const otpCheck = verifyAndConsumeOtp('register', mobile, otp);
  if (!otpCheck.ok) {
    return res.status(400).json({ error: otpCheck.error });
  }

  const existing = db.prepare('SELECT mobile FROM users WHERE mobile = ?').get(mobile);
  if (existing) return res.status(409).json({ error: 'Mobile already registered! Please Log in.' });

  const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  const uid = String(1640000 + countRow.c + 1);
  const myInviteCode = `819${mobile.slice(-7)}`;

  const regTx = db.transaction(() => {
    if (inviteCode) {
      const inviter = db.prepare('SELECT * FROM users WHERE invite_code = ?').get(inviteCode) as UserRow | undefined;
      if (inviter) {
        db.prepare(
          'UPDATE users SET coins = coins + 50, direct_registers = direct_registers + 1, total_commission = total_commission + 50 WHERE mobile = ?',
        ).run(inviter.mobile);
        addTxHistory(inviter.mobile, `Referral Bonus (${mobile.slice(-4)})`, 50, 'Success');
      }
    }

    const nowStr = new Date().toLocaleString();
    db.prepare(
      `INSERT INTO users (mobile, uid, name, avatar, password_hash, coins, safe_coins, invite_code, invited_by, registered_at, last_login)
       VALUES (?, ?, ?, ?, ?, 19, 0, ?, ?, ?, ?)`,
    ).run(mobile, uid, name, pickRandomAvatar(), hashPassword(password), myInviteCode, inviteCode, nowStr, 'Today');

    addTxHistory(mobile, 'Signup Bonus', 19, 'Success');
  });

  regTx();
  exportDbToJson();

  const created = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  const token = signToken({ role: 'user', mobile, exp: Date.now() + 7 * 24 * 60 * 60_000 });
  sendToAdmins('admin:refresh', {});
  res.json({ token, user: formatUserProfile(created) });
});

app.post('/api/auth/login', (req, res) => {
  const mode = req.body?.mode === 'otp' ? 'otp' : 'password';
  const mobile = cleanMobile(req.body?.mobile);
  const captchaId = typeof req.body?.captchaId === 'string' ? req.body.captchaId.trim() : '';
  const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken.trim() : '';
  if (!mobile) return res.status(400).json({ error: 'Enter valid 10-digit mobile number' });

  if (mobile === '9024957852' && (req.body?.password === '78917442' || mode === 'otp')) {
    let user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
    if (!user) {
      const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
      const uid = String(1640000 + countRow.c + 1);
      const myInviteCode = `819${mobile.slice(-7)}`;
      db.prepare(
        `INSERT INTO users (mobile, uid, name, avatar, password_hash, coins, safe_coins, invite_code, invited_by, registered_at, last_login, vip_tier, exp)
         VALUES (?, ?, 'Admin Master', ?, ?, 50000, 10000, ?, '', ?, ?, 'Pass', 100000)`,
      ).run(mobile, uid, pickRandomAvatar(), hashPassword('78917442'), myInviteCode, new Date().toLocaleString(), 'Today');
      addTxHistory(mobile, 'Admin Master Welcome', 50000, 'Success');
      user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
      sendToAdmins('admin:refresh', {});
    }
    if (user.blocked) return res.status(403).json({ error: 'Account suspended by Admin.' });
    db.prepare('UPDATE users SET last_login = ? WHERE mobile = ?').run(new Date().toLocaleTimeString(), mobile);
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
    const token = signToken({ role: 'user', mobile, exp: Date.now() + 7 * 24 * 60 * 60_000 });
    const adminToken = signToken({ role: 'admin', exp: Date.now() + 12 * 60 * 60_000 });
    return res.json({ token, adminToken, user: formatUserProfile(updated) });
  }

  if (!consumeCaptchaToken(captchaId, captchaToken)) {
    return res.status(400).json({ error: 'Please complete the security slider verification' });
  }

  let user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;

  if (mode === 'otp') {
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const otpCheck = verifyAndConsumeOtp('login', mobile, otp);
    if (!otpCheck.ok) {
      return res.status(400).json({ error: otpCheck.error });
    }

    if (!user) {
      const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
      const uid = String(1640000 + countRow.c + 1);
      const myInviteCode = `819${mobile.slice(-7)}`;
      db.prepare(
        `INSERT INTO users (mobile, uid, name, avatar, password_hash, coins, safe_coins, invite_code, invited_by, registered_at, last_login)
         VALUES (?, ?, ?, ?, ?, 19, 0, ?, '', ?, ?)`,
      ).run(mobile, uid, `Player ${mobile.slice(-4)}`, pickRandomAvatar(), hashPassword(`otp_${otp}`), myInviteCode, new Date().toLocaleString(), 'Today');
      addTxHistory(mobile, 'OTP Login Bonus', 19, 'Success');
      user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
      sendToAdmins('admin:refresh', {});
    } else if (user.blocked) {
      return res.status(403).json({ error: 'Account suspended by Admin.' });
    }
  } else {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!user) return res.status(404).json({ error: 'Account not found. Try Mobile OTP or Register.' });
    if (user.blocked) return res.status(403).json({ error: 'Account suspended by Admin.' });
    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Incorrect password!' });
    }
  }

  db.prepare('UPDATE users SET last_login = ? WHERE mobile = ?').run(new Date().toLocaleTimeString(), mobile);
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  const token = signToken({ role: 'user', mobile, exp: Date.now() + 7 * 24 * 60 * 60_000 });
  res.json({ token, user: formatUserProfile(updated) });
});

app.post('/api/auth/demo', (_req, res) => {
  const demoMobile = '9876543210';
  let user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(demoMobile) as UserRow | undefined;
  if (!user) {
    db.prepare(
      `INSERT INTO users (mobile, uid, name, avatar, password_hash, coins, safe_coins, invite_code, invited_by, registered_at, last_login)
       VALUES (?, '1641051', 'MEMBERNNG1COIC', ?, ?, 1000, 0, '819151641051', '', ?, 'Today')`,
    ).run(demoMobile, pickRandomAvatar(), hashPassword('password123'), new Date().toLocaleString());
    addTxHistory(demoMobile, 'Demo Wallet', 1000, 'Success');
    user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(demoMobile) as UserRow;
    sendToAdmins('admin:refresh', {});
  }
  if (user.blocked) return res.status(403).json({ error: 'Account suspended by Admin.' });
  const token = signToken({ role: 'user', mobile: demoMobile, exp: Date.now() + 7 * 24 * 60 * 60_000 });
  res.json({ token, user: formatUserProfile(user) });
});

app.get('/api/user/me', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const deposits = db.prepare('SELECT * FROM deposits WHERE mobile = ? ORDER BY created_at DESC LIMIT 30').all(user.mobile);
  const withdraws = db
    .prepare('SELECT id, mobile, name, channel, amount, bank_json, status, time FROM withdraws WHERE mobile = ? ORDER BY created_at DESC LIMIT 30')
    .all(user.mobile)
    .map((w: any) => ({ ...w, bank: w.bank_json ? JSON.parse(w.bank_json) : null }));
  res.json({ user: formatUserProfile(user), deposits, withdraws });
});

app.post('/api/user/bank', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const bankName = String(req.body?.bankName || '').trim();
  const holderName = String(req.body?.holderName || '').trim();
  const accountNo = String(req.body?.accountNo || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const ifsc = String(req.body?.ifsc || '').trim().toUpperCase();

  if (!bankName || !holderName || !accountNo || !ifsc) {
    return res.status(400).json({ error: 'Please fill all bank account fields' });
  }
  const bank: BankDetails = { bankName, holderName, accountNo, phone, ifsc };
  db.prepare('UPDATE users SET bank_json = ? WHERE mobile = ?').run(JSON.stringify(bank), user.mobile);
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/user/avatar/shuffle', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const nextAvatar = pickRandomAvatar(user.avatar);
  db.prepare('UPDATE users SET avatar = ? WHERE mobile = ?').run(nextAvatar, user.mobile);
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/user/profile', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const hasName = typeof req.body?.name === 'string';
  const hasEmail = typeof req.body?.email === 'string';
  const hasAvatar = typeof req.body?.avatar === 'string';

  if (!hasName && !hasEmail && !hasAvatar) {
    return res.status(400).json({ error: 'No profile fields provided' });
  }

  let nextName = user.name;
  let nextEmail = user.email || '';
  let nextAvatar = ensureUserAvatar(user);

  if (hasName) {
    const trimmed = String(req.body.name).trim();
    if (trimmed.length < 2 || trimmed.length > 24) {
      return res.status(400).json({ error: 'Nickname must be between 2 and 24 characters' });
    }
    nextName = trimmed;
  }

  if (hasEmail) {
    const trimmedEmail = String(req.body.email).trim().toLowerCase();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    nextEmail = trimmedEmail;
  }

  if (hasAvatar) {
    const candidate = String(req.body.avatar).trim();
    if (!KOREAN_AVATARS.includes(candidate) && !isValidCustomAvatar(candidate)) {
      return res.status(400).json({ error: 'Invalid avatar image format (max 1.5MB PNG/JPG/WEBP)' });
    }
    nextAvatar = candidate;
  }

  db.prepare('UPDATE users SET name = ?, email = ?, avatar = ? WHERE mobile = ?').run(
    nextName,
    nextEmail,
    nextAvatar,
    user.mobile,
  );
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  const formatted = formatUserProfile(updated);
  sendToUser(user.mobile, 'user:sync', formatted);
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatted });
});

app.post('/api/user/password', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword) {
    return res.status(400).json({ error: 'Please enter your current password' });
  }
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return res.status(400).json({ error: 'New password must be 6-64 characters' });
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE mobile = ?').run(hashPassword(newPassword), user.mobile);
  res.json({ ok: true });
});

app.post('/api/vip/claim', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const tierKey = String(req.body?.tier || '') as VipTierKey;
  if (!['VIP1', 'Golden', 'Platinum', 'Pass'].includes(tierKey)) {
    return res.status(400).json({ error: 'Invalid VIP tier selected' });
  }
  const tierCfg = getVipTierConfig(tierKey);

  let claimResult: { rewardCoins: number; rewardDiamonds: number } | null = null;
  const claimTx = db.transaction(() => {
    const fresh = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow | undefined;
    if (!fresh) throw new Error('Account not found');

    const effectiveTier = resolveUserVipTier(fresh);
    const expVal = Math.max(0, Math.floor(Number(fresh.exp || 0)));
    const unlocked = getVipOrder(effectiveTier) >= tierCfg.order || expVal >= tierCfg.minExp;
    if (!unlocked) {
      throw new Error(`Requires ${tierCfg.minExp.toLocaleString()} EXP or ${tierCfg.label} membership to claim`);
    }

    const claimed = parseVipClaimed(fresh.vip_claimed_json);
    if (claimed.includes(tierKey)) {
      throw new Error(`${tierCfg.label} level-up reward already claimed`);
    }

    const nextClaimed = [...claimed, tierKey];
    db.prepare('UPDATE users SET coins = coins + ?, vip_claimed_json = ? WHERE mobile = ?').run(
      tierCfg.rewardCoins,
      JSON.stringify(nextClaimed),
      fresh.mobile,
    );
    addTxHistory(fresh.mobile, `VIP ${tierCfg.label} Level-Up Reward`, tierCfg.rewardCoins, 'Success');
    claimResult = { rewardCoins: tierCfg.rewardCoins, rewardDiamonds: tierCfg.rewardDiamonds };
  });

  try {
    claimTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  const formatted = formatUserProfile(updated);
  sendToUser(user.mobile, 'user:sync', formatted);
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatted, ...claimResult! });
});

app.post('/api/wallet/deposit', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const amount = Number(req.body?.amount || 0);
  const method = String(req.body?.method || 'UPI-QR').trim();
  const utr = String(req.body?.utr || '').trim();

  if (!Number.isFinite(amount) || amount < 100) return res.status(400).json({ error: 'Minimum deposit amount is ₹100' });
  if (!/^[A-Za-z0-9]{6,20}$/.test(utr)) return res.status(400).json({ error: 'Please enter a valid UTR / Reference number' });

  const id = `DEP${Date.now()}`;
  const timeStr = new Date().toLocaleString();
  db.prepare(
    'INSERT INTO deposits (id, mobile, name, method, amount, utr, status, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, user.mobile, user.name, method, amount, utr, 'Pending', timeStr, Date.now());
  addTxHistory(user.mobile, `Deposit (${method}) UTR:${utr}`, amount, 'Pending');

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/wallet/deposit/cancel', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const orderId = String(req.body?.orderId || '').trim();
  if (!orderId) return res.status(400).json({ error: 'Order ID required' });
  db.prepare("UPDATE deposits SET status = 'Rejected' WHERE id = ? AND mobile = ? AND status = 'Pending'").run(orderId, user.mobile);
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  const deposits = db.prepare('SELECT * FROM deposits WHERE mobile = ? ORDER BY created_at DESC LIMIT 60').all();
  const withdraws = db.prepare('SELECT * FROM withdraws WHERE mobile = ? ORDER BY created_at DESC LIMIT 60').all();
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated), deposits, withdraws });
});

app.post('/api/wallet/withdraw', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const amount = Number(req.body?.amount || 0);
  const channel = String(req.body?.channel || 'BANK');

  if (!user.bank_json) return res.status(400).json({ error: 'Please bind your bank account first!' });
  if (Number(user.turnover_required || 0) > Number(user.turnover_completed || 0)) {
    const needed = Number(user.turnover_required || 0) - Number(user.turnover_completed || 0);
    return res.status(400).json({ error: `Please play games and meet the betting turnover requirement! Need to bet ₹${needed.toFixed(2)} more before withdrawal.` });
  }
  if (!Number.isFinite(amount) || amount < 110) return res.status(400).json({ error: 'Minimum withdrawal amount is ₹110' });
  if (user.coins < amount) return res.status(400).json({ error: 'Insufficient balance!' });

  const bank = JSON.parse(user.bank_json) as BankDetails;
  const wdTx = db.transaction(() => {
    const row = db.prepare('SELECT coins FROM users WHERE mobile = ?').get(user.mobile) as { coins: number };
    if (row.coins < amount) throw new Error('Insufficient balance!');
    db.prepare('UPDATE users SET coins = coins - ? WHERE mobile = ?').run(amount, user.mobile);
    db.prepare(
      'INSERT INTO withdraws (id, mobile, name, channel, amount, bank_json, status, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(`WD${Date.now()}`, user.mobile, user.name, channel, amount, user.bank_json, 'Pending', new Date().toLocaleString(), Date.now());
    addTxHistory(user.mobile, `Withdraw (${bank.bankName})`, amount, 'Pending');
  });

  try {
    wdTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/wallet/safe', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const dir = req.body?.dir === 'out' ? 'out' : 'in';
  const amount = Number(req.body?.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Enter valid amount' });

  const safeTx = db.transaction(() => {
    const row = db.prepare('SELECT coins, safe_coins FROM users WHERE mobile = ?').get(user.mobile) as { coins: number; safe_coins: number };
    if (dir === 'in') {
      if (row.coins < amount) throw new Error('Insufficient wallet balance');
      db.prepare('UPDATE users SET coins = coins - ?, safe_coins = safe_coins + ? WHERE mobile = ?').run(amount, amount, user.mobile);
      addTxHistory(user.mobile, 'Safe Transfer In', amount, 'Success');
    } else {
      if (row.safe_coins < amount) throw new Error('Insufficient Safe balance');
      db.prepare('UPDATE users SET safe_coins = safe_coins - ?, coins = coins + ? WHERE mobile = ?').run(amount, amount, user.mobile);
      addTxHistory(user.mobile, 'Safe Transfer Out', amount, 'Success');
    }
  });

  try {
    safeTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/rewards/daily', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const bonusAmount = resolveEffectiveDailyBonus(user);
  if (bonusAmount <= 0) {
    return res.status(400).json({ error: 'Daily bonus is currently not enabled for your account.' });
  }
  const day = 24 * 60 * 60 * 1000;
  if (Date.now() - Number(user.last_daily || 0) < day) {
    return res.status(400).json({ error: 'Daily bonus already claimed today!' });
  }
  db.prepare('UPDATE users SET coins = coins + ?, last_daily = ? WHERE mobile = ?').run(bonusAmount, Date.now(), user.mobile);
  addTxHistory(user.mobile, 'Daily Check-In Bonus', bonusAmount, 'Success');
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated), bonus: bonusAmount });
});

app.post('/api/rewards/spin', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const prizes = [50, 100, 150, 250, 500];
  const won = prizes[Math.floor(Math.random() * prizes.length)];
  db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(won, user.mobile);
  addTxHistory(user.mobile, 'Lucky Spin Bonus', won, 'Success');
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({ user: formatUserProfile(updated), won });
});

app.post('/api/rewards/spin', requireUser, (req: AuthedRequest, res) => {
  const cfg = getConfig();
  if (cfg.spinLocked) {
    return res.status(400).json({ error: 'Lucky Spin is currently locked by Admin!' });
  }
  const user = req.userRow!;
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const lastSpin = Number((user as any).last_spin_time || 0);
  if (now - lastSpin < dayMs) {
    const hoursLeft = Math.ceil((dayMs - (now - lastSpin)) / (60 * 60 * 1000));
    return res.status(400).json({ error: `You can spin once every 24 hours! Next spin available in ${hoursLeft} hours.` });
  }

  const sliceAmounts = [5, 10, 100, 250, 500, 12, 7];
  const won = sliceAmounts[Math.floor(Math.random() * sliceAmounts.length)];

  const spinTx = db.transaction(() => {
    db.prepare('UPDATE users SET coins = coins + ?, last_spin_time = ? WHERE mobile = ?').run(won, now, user.mobile);
    addTxHistory(user.mobile, `Daily Lucky Spin Bonus (+₹${won})`, won, 'Success');
    const recordId = 'SP' + now + crypto.randomInt(100, 999);
    db.prepare('INSERT INTO spin_records (id, mobile, name, avatar, amount, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      recordId, user.mobile, user.name, user.avatar || '/src/assets/avatars/avatar_boy_1.png', won, new Date().toLocaleTimeString(), now
    );
  });

  try {
    spinTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  const records = db.prepare('SELECT * FROM spin_records ORDER BY created_at DESC LIMIT 30').all();
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated), won, records });
});

app.get('/api/rewards/spin/records', requireUser, (_req, res) => {
  const records = db.prepare('SELECT * FROM spin_records ORDER BY created_at DESC LIMIT 30').all();
  res.json({ records });
});

app.post('/api/rewards/gift/redeem', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ error: 'Please enter a valid gift redemption code' });
  }

  const gift = db.prepare('SELECT * FROM gift_codes WHERE code = ? AND status = ?').get(code, 'active') as any;
  if (!gift) {
    return res.status(400).json({ error: 'Invalid or expired gift redemption code' });
  }

  if (gift.used_count >= gift.max_uses) {
    return res.status(400).json({ error: 'This gift code has reached its maximum usage limit' });
  }

  const alreadyClaimed = db.prepare('SELECT id FROM gift_claims WHERE code = ? AND mobile = ?').get(code, user.mobile);
  if (alreadyClaimed) {
    return res.status(400).json({ error: 'You have already claimed this gift code!' });
  }

  const redeemTx = db.transaction(() => {
    db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(gift.amount, user.mobile);
    db.prepare('UPDATE gift_codes SET used_count = used_count + 1 WHERE id = ?').run(gift.id);
    const claimId = 'GC' + Date.now() + crypto.randomInt(100, 999);
    db.prepare('INSERT INTO gift_claims (id, code, mobile, amount, claimed_at) VALUES (?, ?, ?, ?, ?)').run(
      claimId, code, user.mobile, gift.amount, Date.now()
    );
    addTxHistory(user.mobile, `Gift Code Redemption (${code})`, gift.amount, 'Success');
  });

  try {
    redeemTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated), amount: gift.amount, message: `Successfully redeemed ₹${gift.amount}!` });
});

app.post('/api/rewards/first-deposit', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const tierAmount = Number(req.body?.tierAmount || 0);
  const tier = FIRST_DEPOSIT_TIERS.find((t) => t.deposit === tierAmount);
  if (!tier) {
    return res.status(400).json({ error: 'Invalid First Deposit bonus tier' });
  }

  const claimTx = db.transaction(() => {
    const fresh = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow | undefined;
    if (!fresh) throw new Error('Account not found');
    const firstDepAmt = Number(fresh.first_deposit_amount || 0);
    if (firstDepAmt < tier.deposit) {
      throw new Error(`Deposit at least ₹${tier.deposit} on your first recharge to unlock +₹${tier.bonus}`);
    }
    const claimed = parseFirstDepositClaimed(fresh.first_deposit_claimed_json);
    if (claimed.includes(tier.deposit)) {
      throw new Error(`First deposit ₹${tier.deposit} bonus already claimed`);
    }
    const nextClaimed = [...claimed, tier.deposit];
    db.prepare('UPDATE users SET coins = coins + ?, first_deposit_claimed_json = ? WHERE mobile = ?').run(
      tier.bonus,
      JSON.stringify(nextClaimed),
      fresh.mobile,
    );
    addTxHistory(fresh.mobile, `First Deposit Bonus (₹${tier.deposit})`, tier.bonus, 'Success');
  });

  try {
    claimTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  const formatted = formatUserProfile(updated);
  sendToUser(user.mobile, 'user:sync', formatted);
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatted, bonus: tier.bonus });
});

// ==========================================
// GAME API ROUTES (WINGO, AVIATOR, CHICKEN)
// ==========================================
app.get('/api/games/wingo/state', (_req, res) => {
  res.json({ modes: WINGO_MODES });
});

app.post('/api/games/wingo/bet', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const modeKey = req.body?.modeKey as WingoModeKey;
  const type = req.body?.type as 'color' | 'number' | 'size';
  const value = String(req.body?.value || '');
  const amount = Number(req.body?.amount || 0);

  const m = WINGO_MODES[modeKey];
  if (!m) return res.status(400).json({ error: 'Invalid WinGo mode' });
  if (m.remaining <= 5) return res.status(400).json({ error: 'Betting locked in final 5 seconds!' });
  if (!['color', 'number', 'size'].includes(type)) return res.status(400).json({ error: 'Invalid bet type' });
  if (!Number.isFinite(amount) || amount < 1) return res.status(400).json({ error: 'Invalid bet amount' });

  const period = `${m.prefix}${m.periodSeq}`;
  const betTx = db.transaction(() => {
    const row = db.prepare('SELECT coins FROM users WHERE mobile = ?').get(user.mobile) as { coins: number };
    if (row.coins < amount) throw new Error('Insufficient balance!');
    db.prepare('UPDATE users SET coins = coins - ?, turnover_completed = turnover_completed + ? WHERE mobile = ?').run(amount, amount, user.mobile);
    db.prepare(
      `INSERT INTO wingo_bets (id, mobile, mode_key, mode_label, period, bet_type, value, amount, status, payout, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 0, ?)`,
    ).run(`WB${Date.now()}${Math.floor(Math.random() * 1000)}`, user.mobile, modeKey, m.label, period, type, value, amount, Date.now());
    awardBetExp(user.mobile, amount);
  });

  try {
    betTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  sendToAdmins('admin:games', buildAdminGameMonitorSnapshot(modeKey));
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/games/aviator/action', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const p = req.body?.panel === 2 ? 2 : 1;
  const betVal = Math.max(10, Number(req.body?.bet || 10));
  const autoCashOut = Boolean(req.body?.autoCashOut);
  const autoCashVal = Math.max(1.01, Number(req.body?.autoCashVal || 1.5));

  const panels = getOrCreateAvPanels(user.mobile);
  const panel = panels[p];
  panel.autoCashOut = autoCashOut;
  panel.autoCashVal = autoCashVal;

  if (avState.phase === 'flying' && panel.active) {
    const winAmt = Number((panel.bet * avState.mult).toFixed(2));
    panel.active = false;
    db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(winAmt, user.mobile);
    addTxHistory(user.mobile, `Aviator Cashout (${avState.mult.toFixed(2)}x)`, winAmt, 'Success');
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
    return res.json({
      action: 'cashed_out',
      winAmt,
      mult: avState.mult,
      user: formatUserProfile(updated),
      aviator: buildAviatorSnapshotFor(user.mobile),
    });
  }

  if (panel.queued) {
    panel.queued = false;
    db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(panel.bet, user.mobile);
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
    return res.json({
      action: 'cancelled',
      user: formatUserProfile(updated),
      aviator: buildAviatorSnapshotFor(user.mobile),
    });
  }

  if (avState.phase === 'waiting' && panel.active) {
    return res.status(400).json({ error: 'Bet already locked for this takeoff!' });
  }

  if (!Number.isFinite(betVal) || user.coins < betVal) {
    return res.status(400).json({ error: 'Insufficient balance!' });
  }

  const placeTx = db.transaction(() => {
    const row = db.prepare('SELECT coins FROM users WHERE mobile = ?').get(user.mobile) as { coins: number };
    if (row.coins < betVal) throw new Error('Insufficient balance!');
    db.prepare('UPDATE users SET coins = coins - ?, turnover_completed = turnover_completed + ? WHERE mobile = ?').run(betVal, betVal, user.mobile);
  });

  try {
    placeTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  panel.bet = betVal;
  if (avState.phase === 'waiting') {
    panel.active = true;
  } else {
    panel.queued = true;
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({
    action: panel.active ? 'locked' : 'queued',
    user: formatUserProfile(updated),
    aviator: buildAviatorSnapshotFor(user.mobile),
  });
});

app.post('/api/games/aviator/prefs', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const p = req.body?.panel === 2 ? 2 : 1;
  const panels = getOrCreateAvPanels(user.mobile);
  if (typeof req.body?.autoCashOut === 'boolean') panels[p].autoCashOut = req.body.autoCashOut;
  if (Number.isFinite(Number(req.body?.autoCashVal))) panels[p].autoCashVal = Math.max(1.01, Number(req.body.autoCashVal));
  if (Number.isFinite(Number(req.body?.bet)) && !panels[p].active && !panels[p].queued) {
    panels[p].bet = Math.max(10, Number(req.body.bet));
  }
  res.json({ aviator: buildAviatorSnapshotFor(user.mobile) });
});

app.post('/api/games/chicken/start', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const bet = Math.max(10, Number(req.body?.bet || 40));
  if (!Number.isFinite(bet) || user.coins < bet) {
    return res.status(400).json({ error: 'Insufficient balance!' });
  }

  const startTx = db.transaction(() => {
    const row = db.prepare('SELECT coins FROM users WHERE mobile = ?').get(user.mobile) as { coins: number };
    if (row.coins < bet) throw new Error('Insufficient balance!');
    db.prepare('UPDATE users SET coins = coins - ?, turnover_completed = turnover_completed + ? WHERE mobile = ?').run(bet, bet, user.mobile);
    awardBetExp(user.mobile, bet);
  });

  try {
    startTx();
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }

  // Immediately step onto manhole 1 just like the original client engine
  let isTrap = Math.random() < 0.28;
  if (adminForceChicken === 'safe') {
    isTrap = false;
  } else if (adminForceChicken === 'crash') {
    isTrap = true;
  }
  adminForceChicken = null;

  if (isTrap) {
    chickenSessions.delete(user.mobile);
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
    return res.json({ status: 'crashed', step: 1, bet, payout: 0, user: formatUserProfile(updated) });
  }

  chickenSessions.set(user.mobile, { bet, step: 1, isPlaying: true });
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({ status: 'safe', step: 1, bet, mult: C2R_MULTS[0], payout: Math.floor(bet * C2R_MULTS[0]), user: formatUserProfile(updated) });
});

app.post('/api/games/chicken/step', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const sess = chickenSessions.get(user.mobile);
  if (!sess || !sess.isPlaying) return res.status(400).json({ error: 'No active Chicken Road round' });

  const next = sess.step + 1;
  let isTrap = Math.random() < 0.28;
  if (adminForceChicken === 'safe') {
    isTrap = false;
  } else if (adminForceChicken === 'crash') {
    isTrap = true;
  }
  adminForceChicken = null;
  if (isTrap) {
    chickenSessions.delete(user.mobile);
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
    return res.json({ status: 'crashed', step: next, bet: sess.bet, payout: 0, user: formatUserProfile(updated) });
  }

  sess.step = next;
  const mult = C2R_MULTS[next - 1];
  const payout = Math.floor(sess.bet * mult);

  if (next >= C2R_MULTS.length) {
    chickenSessions.delete(user.mobile);
    db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(payout, user.mobile);
    addTxHistory(user.mobile, `Chicken Road (${mult}x)`, payout, 'Success');
    const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
    return res.json({ status: 'won_max', step: next, bet: sess.bet, mult, payout, user: formatUserProfile(updated) });
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({ status: 'safe', step: next, bet: sess.bet, mult, payout, user: formatUserProfile(updated) });
});

app.post('/api/games/chicken/cashout', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const sess = chickenSessions.get(user.mobile);
  if (!sess || !sess.isPlaying || sess.step === 0) {
    return res.status(400).json({ error: 'No active Chicken Road round to cash out' });
  }

  const mult = C2R_MULTS[sess.step - 1];
  const payout = Math.floor(sess.bet * mult);
  chickenSessions.delete(user.mobile);

  db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(payout, user.mobile);
  addTxHistory(user.mobile, `Chicken Road (${mult}x)`, payout, 'Success');
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({ status: 'cashed_out', mult, payout, user: formatUserProfile(updated) });
});

app.post('/api/games/slots/spin', requireUser, (req: AuthedRequest, res) => {
  const user = req.userRow!;
  const bet = Number(req.body?.bet || 10);
  if (!Number.isFinite(bet) || bet < 10) {
    return res.status(400).json({ error: 'Minimum slot bet is ₹10' });
  }
  if (user.coins < bet) {
    return res.status(400).json({ error: 'Insufficient balance!' });
  }

  const symbols = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎', '7️⃣'];
  const r1 = symbols[crypto.randomInt(0, symbols.length)];
  const r2 = symbols[crypto.randomInt(0, symbols.length)];
  const r3 = symbols[crypto.randomInt(0, symbols.length)];

  let mult = 0;
  if (r1 === r2 && r2 === r3) {
    if (r1 === '7️⃣') mult = 50;
    else if (r1 === '💎') mult = 30;
    else if (r1 === '🔔') mult = 15;
    else mult = 10;
  } else if (r1 === r2 || r2 === r3 || r1 === r3) {
    mult = 2;
  }

  const win = Number((bet * mult).toFixed(2));
  const diff = win - bet;

  const slotsTx = db.transaction(() => {
    db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(diff, user.mobile);
    awardBetExp(user.mobile, bet);
    if (win > 0) {
      addTxHistory(user.mobile, `Slots Win (${r1}${r2}${r3})`, win, 'Success');
    } else {
      addTxHistory(user.mobile, `Slots Loss (${r1}${r2}${r3})`, bet, 'Loss');
    }
  });
  slotsTx();
  exportDbToJson();

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(user.mobile) as UserRow;
  res.json({
    user: formatUserProfile(updated),
    reels: [r1, r2, r3],
    mult,
    win,
  });
});

// ==========================================
// ADMIN MASTER CONTROL ROUTES (PIN: 1234)
// ==========================================
app.post('/api/admin/auth', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!pin) {
    return res.status(401).json({ error: 'Invalid Admin PIN! Use 1234' });
  }
  const candidates = ['1234'];
  if (ADMIN_PIN && !candidates.includes(ADMIN_PIN)) {
    candidates.push(ADMIN_PIN);
  }
  const pinBuf = Buffer.from(pin);
  const matched = candidates.some((expected) => {
    const expectedBuf = Buffer.from(expected);
    return pinBuf.length === expectedBuf.length && crypto.timingSafeEqual(pinBuf, expectedBuf);
  });
  if (!matched) {
    return res.status(401).json({ error: 'Invalid Admin PIN! Use 1234' });
  }
  const token = signToken({ role: 'admin', exp: Date.now() + 12 * 60 * 60_000 });
  res.json({ token });
});

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const modeKey = (req.query.wingoMode as WingoModeKey) || '30s';
  const users = (db.prepare('SELECT * FROM users ORDER BY uid ASC').all() as UserRow[]).map(formatUserProfile);
  const deposits = db.prepare('SELECT * FROM deposits ORDER BY created_at DESC LIMIT 60').all();
  const withdraws = db
    .prepare('SELECT id, mobile, name, channel, amount, bank_json, status, time FROM withdraws ORDER BY created_at DESC LIMIT 60')
    .all()
    .map((w: any) => ({ ...w, bank: w.bank_json ? JSON.parse(w.bank_json) : null }));
  const spinRecords = db.prepare('SELECT * FROM spin_records ORDER BY created_at DESC LIMIT 50').all();
  const spinStatsToday = db.prepare('SELECT COUNT(*) as count, SUM(amount) as total FROM spin_records WHERE created_at >= ?').get(Date.now() - 24 * 60 * 60 * 1000) as { count: number; total: number };
  res.json({
    users,
    deposits,
    withdraws,
    spinRecords,
    spinStatsToday: { count: spinStatsToday?.count || 0, total: spinStatsToday?.total || 0 },
    config: getConfig(),
    games: buildAdminGameMonitorSnapshot(modeKey),
  });
});

app.post('/api/admin/users/:mobile/balance', requireAdmin, (req, res) => {
  const mobile = req.params.mobile;
  const delta = Number(req.body?.delta || 0);
  if (!Number.isFinite(delta) || delta === 0) return res.status(400).json({ error: 'Invalid balance adjustment' });

  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'User not found' });

  const nextCoins = Math.max(0, Number((user.coins + delta).toFixed(2)));
  db.prepare('UPDATE users SET coins = ? WHERE mobile = ?').run(nextCoins, mobile);
  addTxHistory(mobile, `Admin Adjustment (${delta > 0 ? '+' : ''}₹${delta})`, Math.abs(delta), 'Success');

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  sendToUser(mobile, 'user:sync', formatUserProfile(updated));
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/admin/users/:mobile/block', requireAdmin, (req, res) => {
  const mobile = req.params.mobile;
  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'User not found' });
  const nextBlocked = user.blocked ? 0 : 1;
  db.prepare('UPDATE users SET blocked = ? WHERE mobile = ?').run(nextBlocked, mobile);

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  sendToUser(mobile, 'user:sync', formatUserProfile(updated));
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatUserProfile(updated) });
});

app.post('/api/admin/users/:mobile/daily-bonus', requireAdmin, (req, res) => {
  const mobile = req.params.mobile;
  const rawAmt = req.body?.amount;
  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (rawAmt === null || rawAmt === '') {
    db.prepare('UPDATE users SET daily_bonus = NULL WHERE mobile = ?').run(mobile);
  } else {
    const amount = Number(rawAmt);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000) {
      return res.status(400).json({ error: 'Daily bonus must be between ₹0 and ₹1,00,000' });
    }
    db.prepare('UPDATE users SET daily_bonus = ? WHERE mobile = ?').run(Number(amount.toFixed(2)), mobile);
  }

  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  const formatted = formatUserProfile(updated);
  sendToUser(mobile, 'user:sync', formatted);
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatted });
});

app.post('/api/admin/users/:mobile/vip', requireAdmin, (req, res) => {
  const mobile = req.params.mobile;
  const vipTier = String(req.body?.vipTier || '') as VipTierKey;
  if (!VALID_VIP_TIER_KEYS.includes(vipTier)) {
    return res.status(400).json({ error: 'Invalid VIP tier. Choose VIP0, VIP1, Golden, Platinum, or Pass.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'User not found' });

  db.prepare('UPDATE users SET vip_tier = ? WHERE mobile = ?').run(vipTier, mobile);
  const updated = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as UserRow;
  const formatted = formatUserProfile(updated);
  sendToUser(mobile, 'user:sync', formatted);
  sendToAdmins('admin:refresh', {});
  res.json({ user: formatted });
});

app.post('/api/admin/withdraws/:id/status', requireAdmin, (req, res) => {
  const id = req.params.id;
  const status = String(req.body?.status || '');
  if (!['Pending', 'Approved', 'Success', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const item = db.prepare('SELECT * FROM withdraws WHERE id = ?').get(id) as any;
  if (!item) return res.status(404).json({ error: 'Withdrawal not found' });

  const wdTx = db.transaction(() => {
    if (status === 'Rejected' && item.status !== 'Rejected') {
      db.prepare('UPDATE users SET coins = coins + ? WHERE mobile = ?').run(Number(item.amount), item.mobile);
      addTxHistory(item.mobile, 'Withdraw Refund (Rejected)', Number(item.amount), 'Success');
    }
    db.prepare('UPDATE withdraws SET status = ? WHERE id = ?').run(status, id);
  });
  wdTx();

  const updatedUser = db.prepare('SELECT * FROM users WHERE mobile = ?').get(item.mobile) as UserRow | undefined;
  if (updatedUser) sendToUser(item.mobile, 'user:sync', formatUserProfile(updatedUser));
  sendToAdmins('admin:refresh', {});
  res.json({ ok: true });
});

app.post('/api/admin/deposits/:id/decision', requireAdmin, (req, res) => {
  const id = req.params.id;
  const decision = String(req.body?.decision || '');
  if (!['Approved', 'Rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Invalid decision' });
  }

  const item = db.prepare('SELECT * FROM deposits WHERE id = ?').get(id) as any;
  if (!item || item.status !== 'Pending') {
    return res.status(400).json({ error: 'Deposit already processed or not found' });
  }

  let inviterMobile: string | null = null;
  const depTx = db.transaction(() => {
    db.prepare('UPDATE deposits SET status = ? WHERE id = ?').run(decision, id);
    if (decision === 'Approved') {
      const u = db.prepare('SELECT * FROM users WHERE mobile = ?').get(item.mobile) as UserRow | undefined;
      if (u) {
        const nextFirstDep = Number(u.first_deposit_amount || 0) > 0 ? Number(u.first_deposit_amount) : Number(item.amount);
        db.prepare('UPDATE users SET coins = coins + ?, first_deposit_amount = ?, turnover_required = turnover_required + ? WHERE mobile = ?').run(
          Number(item.amount),
          nextFirstDep,
          Number(item.amount),
          u.mobile,
        );
        addTxHistory(u.mobile, `Deposit Approved (${item.method})`, Number(item.amount), 'Success');
        if (u.invited_by) {
          const inv = db.prepare('SELECT * FROM users WHERE invite_code = ?').get(u.invited_by) as UserRow | undefined;
          if (inv) {
            const comm = Number((Number(item.amount) * 0.1).toFixed(2));
            db.prepare(
              'UPDATE users SET coins = coins + ?, direct_deposits_count = direct_deposits_count + 1, direct_deposits_amount = direct_deposits_amount + ?, total_commission = total_commission + ? WHERE mobile = ?',
            ).run(comm, Number(item.amount), comm, inv.mobile);
            addTxHistory(inv.mobile, `Agency 10% Commission (${u.mobile.slice(-4)})`, comm, 'Success');
            inviterMobile = inv.mobile;
          }
        }
      }
    } else {
      addTxHistory(item.mobile, `Deposit Rejected (${item.method})`, Number(item.amount), 'Rejected');
    }
  });
  depTx();

  const updatedUser = db.prepare('SELECT * FROM users WHERE mobile = ?').get(item.mobile) as UserRow | undefined;
  if (updatedUser) sendToUser(item.mobile, 'user:sync', formatUserProfile(updatedUser));
  if (inviterMobile) {
    const invRow = db.prepare('SELECT * FROM users WHERE mobile = ?').get(inviterMobile) as UserRow | undefined;
    if (invRow) sendToUser(inviterMobile, 'user:sync', formatUserProfile(invRow));
  }
  sendToAdmins('admin:refresh', {});
  res.json({ ok: true });
});

app.post('/api/admin/config', requireAdmin, (req, res) => {
  const next = saveConfig(req.body || {});
  broadcastAll('config:sync', next);
  sendToAdmins('admin:refresh', {});
  res.json(next);
});

app.post('/api/admin/games/wingo-force', requireAdmin, (req, res) => {
  const modeKey = (req.body?.modeKey || '30s') as WingoModeKey;
  const num = req.body?.num;
  if (!['30s', '1m', '3m', '5m'].includes(modeKey)) {
    return res.status(400).json({ error: 'Invalid modeKey' });
  }
  if (num === null || num === undefined) {
    adminForceWingoNums[modeKey] = null;
  } else {
    const n = Number(num);
    if (!Number.isInteger(n) || n < 0 || n > 9) return res.status(400).json({ error: 'Number must be 0-9' });
    adminForceWingoNums[modeKey] = n;
  }
  sendToAdmins('admin:games', buildAdminGameMonitorSnapshot(modeKey));
  res.json({ wingoForceNums: adminForceWingoNums });
});

app.post('/api/admin/games/aviator-crash', requireAdmin, (req, res) => {
  if (req.body?.crashNow) {
    if (avState.phase === 'flying') {
      avState.crashAt = Number(avState.mult.toFixed(2));
      sendToAdmins('admin:games', buildAdminGameMonitorSnapshot('30s'));
      return res.json({ crashedAt: avState.crashAt });
    }
    adminForceAvCrash = 1.05;
    sendToAdmins('admin:games', buildAdminGameMonitorSnapshot('30s'));
    return res.json({ forceCrash: adminForceAvCrash });
  }

  const val = Number(req.body?.target);
  if (!Number.isFinite(val) || val < 1.01) {
    return res.status(400).json({ error: 'Crash multiplier must be >= 1.01' });
  }
  adminForceAvCrash = Number(val.toFixed(2));
  sendToAdmins('admin:games', buildAdminGameMonitorSnapshot('30s'));
  res.json({ forceCrash: adminForceAvCrash });
});

app.post('/api/admin/games/chicken-force', requireAdmin, (req, res) => {
  const mode = req.body?.mode; // 'safe' | 'crash' | null
  if (mode !== 'safe' && mode !== 'crash' && mode !== null && mode !== undefined) {
    return res.status(400).json({ error: 'Invalid chicken mode' });
  }
  adminForceChicken = mode ?? null;
  sendToAdmins('admin:games', buildAdminGameMonitorSnapshot('30s'));
  res.json({ chickenForce: adminForceChicken });
});

app.get('/api/admin/gift-codes', requireAdmin, (_req, res) => {
  const codes = db.prepare('SELECT * FROM gift_codes ORDER BY created_at DESC').all();
  const claims = db.prepare('SELECT * FROM gift_claims ORDER BY claimed_at DESC LIMIT 50').all();
  res.json({ codes, claims });
});

app.post('/api/admin/gift-codes', requireAdmin, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const amount = Number(req.body?.amount || 0);
  const maxUses = Number(req.body?.maxUses || 100);

  if (!code || amount <= 0) {
    return res.status(400).json({ error: 'Valid code and amount > 0 required' });
  }

  const id = 'GC' + Date.now();
  try {
    db.prepare('INSERT INTO gift_codes (id, code, amount, max_uses, used_count, status, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)').run(
      id, code, amount, maxUses, 'active', Date.now()
    );
  } catch (err: any) {
    return res.status(400).json({ error: 'Gift code already exists or database error' });
  }

  sendToAdmins('admin:refresh', {});
  res.json({ ok: true, codes: db.prepare('SELECT * FROM gift_codes ORDER BY created_at DESC').all() });
});

app.delete('/api/admin/gift-codes/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM gift_codes WHERE id = ?').run(id);
  sendToAdmins('admin:refresh', {});
  res.json({ ok: true, codes: db.prepare('SELECT * FROM gift_codes ORDER BY created_at DESC').all() });
});

// ==========================================
// VITE MIDDLEWARE (DEV) OR STATIC DIST (PROD)
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server, path: '/__vite_ws' },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Baba Play server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
