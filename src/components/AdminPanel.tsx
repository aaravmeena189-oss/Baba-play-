import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { VIP_TIERS } from '../constants/vip';
import { DEFAULT_QR_SVG } from '../utils/audio';
import type {
  AdminLiveGameSnapshot,
  AppConfig,
  BannerActionType,
  DepositRecord,
  HeroBannerSlide,
  UserProfile,
  VipTierKey,
  WithdrawRecord,
  WingoModeKey,
} from '../types';

type AdminTab = 'users' | 'withdraw' | 'deposit' | 'games' | 'cms' | 'spins' | 'gifts';

interface AdminPanelProps {
  liveGames: AdminLiveGameSnapshot | null;
  refreshSignal: number;
  onExit: () => void;
  onConfigUpdated: (cfg: AppConfig) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  liveGames,
  refreshSignal,
  onExit,
  onConfigUpdated,
  notify,
}) => {
  const [tab, setTab] = useState<AdminTab>('users');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [withdraws, setWithdraws] = useState<WithdrawRecord[]>([]);
  const [spinRecords, setSpinRecords] = useState<any[]>([]);
  const [spinStatsToday, setSpinStatsToday] = useState<{ count: number; total: number }>({ count: 0, total: 0 });
  const [games, setGames] = useState<AdminLiveGameSnapshot | null>(liveGames);

  const [qrPreview, setQrPreview] = useState(DEFAULT_QR_SVG);
  const [upiInput, setUpiInput] = useState('babaplay@upi');
  const [cmsAnn, setCmsAnn] = useState('');
  const [cmsSupportContact, setCmsSupportContact] = useState('');
  const [cmsSupportMsg, setCmsSupportMsg] = useState('');
  const [avCrashInp, setAvCrashInp] = useState('');

  const [customBalTarget, setCustomBalTarget] = useState<string | null>(null);
  const [customBalDelta, setCustomBalDelta] = useState('');
  const [dailyBonusTarget, setDailyBonusTarget] = useState<string | null>(null);
  const [dailyBonusCustom, setDailyBonusCustom] = useState('');
  const [vipTarget, setVipTarget] = useState<string | null>(null);
  const [defaultDailyInput, setDefaultDailyInput] = useState('5');
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>([]);
  const [spinLocked, setSpinLocked] = useState(true);
  const [giftCodes, setGiftCodes] = useState<any[]>([]);
  const [newCodeInp, setNewCodeInp] = useState('');
  const [newAmountInp, setNewAmountInp] = useState('100');
  const [maxUsesInp, setMaxUsesInp] = useState('100');
  const [historyTargetMobile, setHistoryTargetMobile] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const res = await api.adminOverview('30s');
      setUsers(res.users);
      setDeposits(res.deposits);
      setWithdraws(res.withdraws);
      setGames(res.games);
      setQrPreview(res.config.qrImage || DEFAULT_QR_SVG);
      setUpiInput(res.config.upiId || '');
      setCmsAnn(res.config.announcement || '');
      setCmsSupportContact(res.config.supportContact || '');
      setCmsSupportMsg(res.config.supportMsg || '');
      setDefaultDailyInput(String(res.config.defaultDailyBonus ?? 5));
      setHeroBanners(res.config.heroBanners || []);
      setSpinRecords(res.spinRecords || []);
      setSpinStatsToday(res.spinStatsToday || { count: 0, total: 0 });
      setSpinLocked(res.config.spinLocked ?? true);

      const resGift = await api.getAdminGiftCodes();
      setGiftCodes(resGift.codes || []);
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const handleCreateGiftCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCodeInp.trim()) {
      notify('Enter a gift code', 'err');
      return;
    }
    try {
      const res = await api.createAdminGiftCode({
        code: newCodeInp.trim().toUpperCase(),
        amount: Number(newAmountInp) || 100,
        maxUses: Number(maxUsesInp) || 100,
      });
      setGiftCodes(res.codes || []);
      setNewCodeInp('');
      notify('Gift code created successfully!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const handleDeleteGiftCode = async (id: string) => {
    try {
      const res = await api.deleteAdminGiftCode(id);
      setGiftCodes(res.codes || []);
      notify('Gift code deleted', 'info');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const toggleSpinLock = async () => {
    try {
      const nextLocked = !spinLocked;
      const nextCfg = await api.adminUpdateConfig({ spinLocked: nextLocked });
      setSpinLocked(nextCfg.spinLocked ?? nextLocked);
      onConfigUpdated(nextCfg);
      notify(nextLocked ? 'Lucky Spin is now LOCKED for users 🔒' : 'Lucky Spin is now UNLOCKED for users 🔓', nextLocked ? 'err' : 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  useEffect(() => {
    loadOverview();
  }, [refreshSignal]);

  useEffect(() => {
    if (liveGames) setGames(liveGames);
  }, [liveGames]);

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.mobile.includes(q) || u.uid.includes(q);
  });

  const adjustBalance = async (mobile: string, delta: number) => {
    try {
      const res = await api.adminAdjustBalance(mobile, delta);
      setUsers((prev) => prev.map((u) => (u.mobile === mobile ? res.user : u)));
      notify(`Updated ${res.user.name} balance by ₹${delta}`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const setWheelBal = async (mobile: string, amount: number) => {
    try {
      const res = await api.adminSetWheelBalance(mobile, amount);
      setUsers((prev) => prev.map((u) => (u.mobile === mobile ? res.user : u)));
      notify(`Updated ${res.user.name}'s Invite Wheel balance to ₹${amount}`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const toggleBlock = async (mobile: string) => {
    try {
      const res = await api.adminToggleBlock(mobile);
      setUsers((prev) => prev.map((u) => (u.mobile === mobile ? res.user : u)));
      notify(res.user.blocked ? 'User Blocked' : 'User Unblocked', 'info');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const setUserDailyBonus = async (mobile: string, amount: number | null) => {
    try {
      const res = await api.adminSetDailyBonus(mobile, amount);
      setUsers((prev) => prev.map((u) => (u.mobile === mobile ? res.user : u)));
      notify(
        amount === 0
          ? `Disabled Daily Bonus for ${res.user.name}`
          : `Set Daily Bonus ₹${res.user.dailyBonus} for ${res.user.name}`,
        'win',
      );
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const setUserVipTier = async (mobile: string, vipTier: VipTierKey) => {
    try {
      const res = await api.adminSetVipTier(mobile, vipTier);
      setUsers((prev) => prev.map((u) => (u.mobile === mobile ? res.user : u)));
      notify(`Set ${res.user.name} VIP tier to ${vipTier}`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const saveDefaultDailyBonus = async (val: number) => {
    if (!Number.isFinite(val) || val < 0) return;
    try {
      const nextCfg = await api.adminUpdateConfig({ defaultDailyBonus: val });
      onConfigUpdated(nextCfg);
      setDefaultDailyInput(String(val));
      await loadOverview();
      notify(`Default Daily Bonus set to ₹${val}`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const updateWithdraw = async (id: string, status: 'Pending' | 'Approved' | 'Success' | 'Rejected') => {
    try {
      await api.adminWithdrawStatus(id, status);
      await loadOverview();
      notify(`Withdrawal marked as ${status}`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const decideDeposit = async (id: string, decision: 'Approved' | 'Rejected') => {
    try {
      await api.adminDepositDecision(id, decision);
      await loadOverview();
      notify(`Deposit ${decision}!`, decision === 'Approved' ? 'win' : 'err');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const handleQrUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = String(e.target?.result || '');
      setQrPreview(dataUrl);
      try {
        const nextCfg = await api.adminUpdateConfig({ qrImage: dataUrl });
        onConfigUpdated(nextCfg);
        notify('QR Code Image Updated!', 'win');
      } catch (err: any) {
        notify(err.message, 'err');
      }
    };
    reader.readAsDataURL(file);
  };

  const savePaymentConfig = async () => {
    try {
      const nextCfg = await api.adminUpdateConfig({ upiId: upiInput.trim() });
      onConfigUpdated(nextCfg);
      notify('Payment QR & UPI Settings Saved!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const [selectedWingoMode, setSelectedWingoMode] = useState<WingoModeKey>('30s');

  const forceWingo = async (num: number | null) => {
    try {
      await api.adminWingoForce(selectedWingoMode, num);
      await loadOverview();
      if (num === null) notify(`WinGo (${selectedWingoMode}) set to Auto Random`, 'win');
      else notify(`WinGo (${selectedWingoMode}) locked to Next: #${num} (${num >= 5 ? 'BIG' : 'SMALL'})`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const forceWingoCategory = (cat: 'BIG' | 'SMALL' | 'GREEN' | 'RED' | 'VIOLET') => {
    const pools: Record<string, number[]> = {
      BIG: [5, 6, 7, 8, 9],
      SMALL: [0, 1, 2, 3, 4],
      GREEN: [1, 3, 7, 9],
      RED: [2, 4, 6, 8],
      VIOLET: [0, 5],
    };
    const arr = pools[cat];
    forceWingo(arr[Math.floor(Math.random() * arr.length)]);
  };

  const setAvCrashTarget = async (target: number) => {
    if (!Number.isFinite(target) || target < 1.01) return;
    try {
      await api.adminAviatorCrash({ target });
      setAvCrashInp(target.toFixed(2));
      await loadOverview();
      notify(`Next Aviator crash locked to ${target.toFixed(2)}x`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const crashAvNow = async () => {
    try {
      const res = await api.adminAviatorCrash({ crashNow: true });
      await loadOverview();
      if (res.crashedAt) notify(`Aviator crashed immediately at ${res.crashedAt.toFixed(2)}x!`, 'err');
      else notify('Next Aviator crash locked to 1.05x', 'err');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const uploadCardImage = (gameKey: 'aviator' | 'chicken' | 'wingo', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = String(e.target?.result || '');
      try {
        const currentCfg = await api.getConfig();
        const nextCfg = await api.adminUpdateConfig({
          cardImages: { ...currentCfg.cardImages, [gameKey]: dataUrl },
        });
        onConfigUpdated(nextCfg);
        notify(`Updated ${gameKey} lobby card image!`, 'win');
      } catch (err: any) {
        notify(err.message, 'err');
      }
    };
    reader.readAsDataURL(file);
  };

  const resetCardImages = async () => {
    try {
      const nextCfg = await api.adminUpdateConfig({ cardImages: { aviator: '', chicken: '', wingo: '' } });
      onConfigUpdated(nextCfg);
      notify('Reset lobby card images to default', 'info');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const saveCms = async () => {
    try {
      const nextCfg = await api.adminUpdateConfig({
        announcement: cmsAnn.trim(),
        supportContact: cmsSupportContact.trim(),
        supportMsg: cmsSupportMsg.trim(),
      });
      onConfigUpdated(nextCfg);
      notify('CMS & Customer Support Updated!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const persistBanners = async (nextBanners: HeroBannerSlide[], toastMsg?: string) => {
    setHeroBanners(nextBanners);
    try {
      const nextCfg = await api.adminUpdateConfig({ heroBanners: nextBanners });
      setHeroBanners(nextCfg.heroBanners || nextBanners);
      onConfigUpdated(nextCfg);
      if (toastMsg) notify(toastMsg, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const handleUploadBanners = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files);
    const added: HeroBannerSlide[] = [];
    for (const file of fileArr) {
      if (file.size > 2_000_000) {
        notify(`${file.name} is over 2MB, skipped`, 'err');
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(String(e.target?.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        added.push({
          id: `b_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          image: dataUrl,
          title: '',
          subtitle: '',
          cta: '',
          action: 'deposit',
          enabled: true,
        });
      }
    }
    if (added.length > 0) {
      await persistBanners([...added, ...heroBanners], `Uploaded ${added.length} banner image(s)!`);
    }
  };

  const toggleBannerEnabled = async (id: string) => {
    const next = heroBanners.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b));
    const target = next.find((b) => b.id === id);
    await persistBanners(next, target?.enabled ? 'Banner Shown to Customers' : 'Banner Hidden from Customers');
  };

  const updateBannerField = async (id: string, patch: Partial<HeroBannerSlide>) => {
    const next = heroBanners.map((b) => (b.id === id ? { ...b, ...patch } : b));
    await persistBanners(next);
  };

  const moveBanner = async (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= heroBanners.length) return;
    const next = [...heroBanners];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    await persistBanners(next, 'Banner order updated');
  };

  const deleteBanner = async (id: string) => {
    const next = heroBanners.filter((b) => b.id !== id);
    await persistBanners(next, 'Banner deleted');
  };

  const resetDefaultBanners = async () => {
    try {
      const nextCfg = await api.adminUpdateConfig({ heroBanners: [] });
      setHeroBanners(nextCfg.heroBanners || []);
      onConfigUpdated(nextCfg);
      notify('Restored default 8 promotional banners!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#0a0c12] text-white">
      <div className="px-3.5 py-3 bg-[#11131a] border-b border-white/10 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <span className="text-lg">🛡️</span>
          <span className="font-logo text-base font-black text-amber-400">Admin Master Control</span>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="px-3 py-1 rounded-full bg-white/10 text-xs font-extrabold text-slate-200"
        >
          ✕ Exit
        </button>
      </div>

      {/* 7 Admin Tabs */}
      <div className="p-2 bg-[#0f1118] border-b border-white/5 grid grid-cols-7 gap-1 text-[10px] font-black">
        {[
          { key: 'users', label: '👥 Users' },
          { key: 'withdraw', label: '🏧 Withdraw' },
          { key: 'deposit', label: '💳 Deposit' },
          { key: 'games', label: '🎮 Games' },
          { key: 'cms', label: '🖼️ CMS' },
          { key: 'spins', label: '🎡 Spins' },
          { key: 'gifts', label: '🎁 Gifts' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as AdminTab)}
            className={`py-2 rounded-lg ${
              tab === t.key ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 p-3 overflow-y-auto space-y-3">
        {tab === 'gifts' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="text-xs font-extrabold text-amber-400">🎁 Create / Manage Gift Codes</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Create custom gift redemption codes and set the exact bonus amount and max usage limit for customers.
              </p>

              <form onSubmit={handleCreateGiftCode} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Gift Code (e.g. BABA500)</label>
                  <input
                    type="text"
                    value={newCodeInp}
                    onChange={(e) => setNewCodeInp(e.target.value.toUpperCase())}
                    placeholder="Enter code name"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs font-bold text-white uppercase tracking-wider focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Bonus Amount (₹)</label>
                    <input
                      type="number"
                      value={newAmountInp}
                      onChange={(e) => setNewAmountInp(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs font-bold text-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Max Uses</label>
                    <input
                      type="number"
                      value={maxUsesInp}
                      onChange={(e) => setMaxUsesInp(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs font-bold text-sky-400"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black shadow-lg hover:brightness-110"
                >
                  Create Gift Code
                </button>
              </form>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-400">Active Gift Codes List</div>
              <div className="space-y-2 max-h-[50vh] overflow-y-auto text-xs">
                {giftCodes.length ? (
                  giftCodes.map((gc) => (
                    <div key={gc.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div>
                        <div className="font-mono font-black text-amber-300 tracking-wider text-sm">{gc.code}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Amount: <span className="text-emerald-400 font-bold">₹{gc.amount}</span> • Used: {gc.used_count}/{gc.max_uses}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteGiftCode(gc.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white text-[11px] font-bold transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-slate-500 py-6 text-xs">No active gift codes found</div>
                )}
              </div>
            </div>
          </div>
        )}
        {/* SYSTEM 6: SPINS HISTORY & STATS */}
        {tab === 'spins' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400">🔒 Lucky Spin Lock Status</span>
                <button
                  type="button"
                  onClick={toggleSpinLock}
                  className={`px-4 py-2 rounded-xl text-xs font-black shadow ${
                    spinLocked ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                  }`}
                >
                  {spinLocked ? 'LOCKED 🔒 (Click to Unlock)' : 'UNLOCKED 🔓 (Click to Lock)'}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                When locked, customers cannot spin the lucky wheel. When unlocked, customers can spin once every 24 hours.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400">🎡 Daily Lucky Spin Statistics (24h)</span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[10px] font-black text-amber-300">
                  {spinStatsToday.count} Spins Today
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center text-xs bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <div className="text-[10px] text-slate-400">Total Spins Count</div>
                  <div className="text-lg font-black text-sky-400">{spinStatsToday.count}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Total Bonus Distributed</div>
                  <div className="text-lg font-black text-emerald-400">₹{spinStatsToday.total.toFixed(2)}</div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-400">📜 Recent Spin Winner Records</div>
              <div className="space-y-2 max-h-[60vh] overflow-y-auto text-xs">
                {spinRecords.length ? (
                  spinRecords.map((r, i) => (
                    <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <img src={r.avatar} alt="" className="w-8 h-8 rounded-full object-cover bg-slate-800" />
                        <div>
                          <div className="font-black text-white">{r.name}</div>
                          <div className="text-[10px] text-slate-400">Mobile: {r.mobile} • {r.time}</div>
                        </div>
                      </div>
                      <span className="font-black text-emerald-400 tabular-nums">+₹{r.amount}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-slate-500 py-6 text-xs">No spin records found</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SYSTEM 1: USERS */}
        {tab === 'users' && (
          <div className="space-y-2.5">
            {/* Global Default Daily Bonus Selector */}
            <div className="rounded-2xl bg-slate-900 border border-amber-500/30 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-amber-400">🎁 Default Daily Bonus (All Customers)</span>
                <span className="text-[11px] font-black text-emerald-400">₹{defaultDailyInput || 0}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-[10px] font-black">
                {[0, 50, 100, 250, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => saveDefaultDailyBonus(amt)}
                    className={`py-1.5 rounded-lg border ${
                      Number(defaultDailyInput) === amt
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                  >
                    {amt === 0 ? 'Off' : `₹${amt}`}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={defaultDailyInput}
                  onChange={(e) => setDefaultDailyInput(e.target.value)}
                  placeholder="Custom default ₹"
                  className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => saveDefaultDailyBonus(Number(defaultDailyInput || 0))}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
                >
                  Save Default
                </button>
              </div>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Search user by name, mobile, or UID..."
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-xs text-white focus:outline-none"
            />
            <div className="space-y-2">
              {filteredUsers.length ? (
                filteredUsers.map((u) => (
                  <div key={u.mobile} className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2 text-xs">
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <img
                          src={u.avatar || '/src/assets/images/korean_boy_avatar_one_1796299290340.jpg'}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/50 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-black text-white truncate">
                            {u.name} <span className="text-amber-400">({u.mobile})</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            UID: {u.uid} • Invite: <b className="text-slate-200">{u.inviteCode}</b>
                          </div>
                          <div className="text-[10px] text-amber-300 font-bold mt-0.5 flex flex-wrap items-center gap-2">
                            <span>🎁 Daily Bonus: {u.dailyBonus > 0 ? `₹${u.dailyBonus}` : 'Off (₹0)'}</span>
                            <span className="px-1.5 py-0.2 rounded bg-indigo-500/25 border border-indigo-400/40 text-indigo-200">
                              👑 {u.vipTier} • {u.exp} EXP
                            </span>
                          </div>
                          {u.bank && (
                            <div className="text-[10px] text-emerald-400 mt-0.5">
                              🏛️ {u.bank.bankName} • {u.bank.accountNo} ({u.bank.ifsc})
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-emerald-400 tabular-nums">₹{u.coins.toFixed(2)}</div>
                        <button
                          type="button"
                          onClick={() => toggleBlock(u.mobile)}
                          className={`mt-1 px-2 py-0.5 rounded text-[10px] font-black ${
                            u.blocked ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {u.blocked ? 'Unblock' : 'Block'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => adjustBalance(u.mobile, 500)}
                        className="py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-bold"
                      >
                        +₹500
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustBalance(u.mobile, -500)}
                        className="py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 font-bold"
                      >
                        -₹500
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomBalTarget(customBalTarget === u.mobile ? null : u.mobile);
                          setCustomBalDelta('');
                        }}
                        className="py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold"
                      >
                        ± Bal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDailyBonusTarget(dailyBonusTarget === u.mobile ? null : u.mobile);
                          setDailyBonusCustom(String(u.dailyBonus));
                        }}
                        className="py-1.5 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-300 font-bold"
                      >
                        🎁 Daily
                      </button>
                      <button
                        type="button"
                        onClick={() => setVipTarget(vipTarget === u.mobile ? null : u.mobile)}
                        className="py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 font-bold"
                      >
                        👑 VIP
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHistoryTargetMobile(historyTargetMobile === u.mobile ? null : u.mobile)}
                      className="w-full mt-1.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 font-bold"
                    >
                      📋 View Complete User History & Bets ({u.txHistory?.length || 0} Transactions, {u.wingoBets?.length || 0} WinGo Bets)
                    </button>

                    {historyTargetMobile === u.mobile && (
                      <div className="rounded-xl bg-slate-950 border border-sky-500/30 p-3 space-y-3 text-[11px]">
                        <div className="flex justify-between items-center border-b border-slate-800 pb-1.5">
                          <span className="font-extrabold text-amber-400">📜 Transaction History ({u.txHistory?.length || 0})</span>
                          <span className="text-[10px] text-slate-400">Registered: {u.registeredAt}</span>
                        </div>
                        <div className="max-h-36 overflow-y-auto space-y-1">
                          {u.txHistory?.length ? (
                            u.txHistory.map((tx: any, i: number) => (
                              <div key={i} className="flex justify-between border-b border-slate-900 py-0.5 text-[10px]">
                                <div>
                                  <span className="font-bold text-white">{tx.type}</span>
                                  <span className="text-slate-400 ml-1.5">{tx.time}</span>
                                </div>
                                <div className={`font-bold tabular-nums ${tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {tx.amount >= 0 ? `+₹${tx.amount}` : `-₹${Math.abs(tx.amount)}`} ({tx.status})
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-slate-500 text-center py-2">No transactions recorded yet</div>
                          )}
                        </div>

                        <div className="border-t border-slate-800 pt-2 space-y-1.5">
                          <div className="font-extrabold text-amber-400">🎯 WinGo & Game Bets ({u.wingoBets?.length || 0})</div>
                          <div className="max-h-36 overflow-y-auto space-y-1">
                            {u.wingoBets?.length ? (
                              u.wingoBets.map((b: any, i: number) => (
                                <div key={i} className="flex justify-between items-center border-b border-slate-900 py-0.5 text-[10px]">
                                  <div>
                                    <span className="font-bold text-white">{b.modeLabel || b.modeKey}</span>
                                    <span className="text-slate-400 ml-1">#{b.period} • {b.value}</span>
                                  </div>
                                  <div className="text-right">
                                    <span className="text-amber-300 font-bold">₹{b.amount}</span>
                                    <span className={`ml-1.5 font-bold ${b.status === 'Win' ? 'text-emerald-400' : b.status === 'Loss' ? 'text-rose-400' : 'text-amber-400'}`}>
                                      {b.status} {b.payout > 0 ? `(+₹${b.payout})` : ''}
                                    </span>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="text-slate-500 text-center py-2">No game bets recorded yet</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {customBalTarget === u.mobile && (
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="number"
                          value={customBalDelta}
                          onChange={(e) => setCustomBalDelta(e.target.value)}
                          placeholder="e.g. 1000 or -200"
                          className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = Number(customBalDelta);
                            if (!Number.isNaN(val) && val !== 0) {
                              adjustBalance(u.mobile, val);
                              setCustomBalTarget(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black text-xs"
                        >
                          Apply
                        </button>
                      </div>
                    )}

                    {dailyBonusTarget === u.mobile && (
                      <div className="rounded-xl bg-slate-950 border border-purple-500/30 p-2.5 space-y-2">
                        <div className="text-[10px] font-extrabold text-purple-300">
                          Select Daily Bonus for {u.name}
                        </div>
                        <div className="grid grid-cols-5 gap-1 text-[10px] font-black">
                          {[0, 50, 100, 250, 500].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => {
                                setUserDailyBonus(u.mobile, amt);
                                setDailyBonusCustom(String(amt));
                              }}
                              className={`py-1.5 rounded-lg border ${
                                u.dailyBonus === amt
                                  ? 'bg-purple-500 text-white border-purple-300'
                                  : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                            >
                              {amt === 0 ? 'Off' : `₹${amt}`}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={dailyBonusCustom}
                            onChange={(e) => setDailyBonusCustom(e.target.value)}
                            placeholder="Custom daily bonus ₹"
                            className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = Number(dailyBonusCustom);
                              if (!Number.isNaN(val) && val >= 0) {
                                setUserDailyBonus(u.mobile, val);
                                setDailyBonusTarget(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-purple-500 text-white font-black text-xs"
                          >
                            Set
                          </button>
                        </div>
                      </div>
                    )}

                    {vipTarget === u.mobile && (
                      <div className="rounded-xl bg-slate-950 border border-indigo-500/30 p-2.5 space-y-2">
                        <div className="text-[10px] font-extrabold text-indigo-300">
                          Assign VIP Tier for {u.name}
                        </div>
                        <div className="grid grid-cols-5 gap-1 text-[10px] font-black">
                          {VIP_TIERS.map((tier) => (
                            <button
                              key={tier.key}
                              type="button"
                              onClick={() => {
                                setUserVipTier(u.mobile, tier.key);
                                setVipTarget(null);
                              }}
                              className={`py-1.5 rounded-lg border ${
                                u.vipTier === tier.key
                                  ? 'bg-indigo-500 text-white border-indigo-300'
                                  : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                            >
                              {tier.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center text-slate-500 py-6 text-xs">No users found</div>
              )}
            </div>
          </div>
        )}

        {/* SYSTEM 2: WITHDRAW */}
        {tab === 'withdraw' && (
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold text-amber-400">
              🏧 Customer Withdrawal Requests (Approve / Success / Pending / Reject)
            </div>
            <div className="space-y-2">
              {withdraws.length ? (
                withdraws.map((w) => (
                  <div key={w.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <div>
                        <div className="font-black text-white">
                          {w.name} ({w.mobile})
                        </div>
                        <div className="text-amber-400 font-black text-sm mt-0.5 tabular-nums">
                          ₹{w.amount} • <span className="text-xs">{w.status}</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400">{w.time}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] space-y-0.5 text-slate-300">
                      <div>
                        <b>Bank:</b> {w.bank?.bankName || '-'}
                      </div>
                      <div>
                        <b>Holder:</b> {w.bank?.holderName || '-'}
                      </div>
                      <div>
                        <b>A/C No:</b> <span className="font-mono text-amber-300">{w.bank?.accountNo || '-'}</span>
                      </div>
                      <div>
                        <b>IFSC:</b> <span className="font-mono">{w.bank?.ifsc || '-'}</span> • <b>Phone:</b>{' '}
                        {w.bank?.phone || '-'}
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 text-[10px] font-black">
                      <button
                        type="button"
                        onClick={() => updateWithdraw(w.id, 'Approved')}
                        className="py-1.5 rounded-lg bg-sky-600 text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWithdraw(w.id, 'Success')}
                        className="py-1.5 rounded-lg bg-emerald-600 text-white"
                      >
                        Success
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWithdraw(w.id, 'Pending')}
                        className="py-1.5 rounded-lg bg-amber-500 text-slate-950"
                      >
                        Pending
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWithdraw(w.id, 'Rejected')}
                        className="py-1.5 rounded-lg bg-rose-600 text-white"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-slate-500 py-8 text-xs">No withdrawal requests yet</div>
              )}
            </div>
          </div>
        )}

        {/* SYSTEM 3: DEPOSIT QR & UTR APPROVAL */}
        {tab === 'deposit' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-400">📲 Payment QR Code & UPI ID Settings</div>
              <div className="flex items-center gap-3">
                <img
                  src={qrPreview}
                  alt="Admin QR Preview"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl bg-white p-1 object-contain"
                />
                <div className="flex-1 space-y-2">
                  <label className="block text-center py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer">
                    📤 Upload New QR Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleQrUpload(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={upiInput}
                    onChange={(e) => setUpiInput(e.target.value)}
                    placeholder="Enter UPI ID (e.g. name@upi)"
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={savePaymentConfig}
                className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
              >
                Save QR & UPI
              </button>
            </div>

            <div className="text-xs font-extrabold text-amber-400">📥 Customer UTR Deposit Requests</div>
            <div className="space-y-2">
              {deposits.length ? (
                deposits.map((d) => (
                  <div key={d.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <div>
                        <div className="font-black text-white">
                          {d.name} ({d.mobile})
                        </div>
                        <div className="text-emerald-400 font-black tabular-nums">
                          ₹{d.amount} • {d.method}
                        </div>
                        <div className="font-mono text-[11px] text-amber-300">UTR: {d.utr}</div>
                      </div>
                      <span
                        className={`font-black ${
                          d.status === 'Approved'
                            ? 'text-emerald-400'
                            : d.status === 'Rejected'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    {d.status === 'Pending' && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => decideDeposit(d.id, 'Approved')}
                          className="py-1.5 rounded-lg bg-emerald-600 text-white font-black"
                        >
                          ✓ Approve & Credit
                        </button>
                        <button
                          type="button"
                          onClick={() => decideDeposit(d.id, 'Rejected')}
                          className="py-1.5 rounded-lg bg-rose-600 text-white font-black"
                        >
                          ✕ Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center text-slate-500 py-6 text-xs">No UTR deposit requests yet</div>
              )}
            </div>
          </div>
        )}

        {/* SYSTEM 4: LIVE GAME MONITOR & CONTROL */}
        {tab === 'games' && !games && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center text-xs text-slate-400">
            Loading live game monitor...
          </div>
        )}
        {tab === 'games' && games && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400">🎯 WinGo Live Monitor & Prediction</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-[10px] font-black text-emerald-300">
                  {games.wingoForceNums[selectedWingoMode] === null
                    ? `${selectedWingoMode} Auto Random`
                    : `${selectedWingoMode} Next: #${games.wingoForceNums[selectedWingoMode]}`}
                </span>
              </div>

              {/* Mode Selector for Admin WinGo Control */}
              <div className="grid grid-cols-4 gap-1.5 text-xs font-black">
                {(['30s', '1m', '3m', '5m'] as WingoModeKey[]).map((mk) => {
                  const forced = games.wingoForceNums[mk];
                  return (
                    <button
                      key={mk}
                      type="button"
                      onClick={() => setSelectedWingoMode(mk)}
                      className={`py-2 rounded-xl border flex flex-col items-center justify-center ${
                        selectedWingoMode === mk
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold shadow'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900'
                      }`}
                    >
                      <span>{mk === '30s' ? '30 Sec' : mk === '1m' ? '1 Min' : mk === '3m' ? '3 Min' : '5 Min'}</span>
                      <span className="text-[9px] opacity-80">{forced !== null && forced !== undefined ? `#${forced}` : 'Auto'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] bg-slate-950 p-2 rounded-xl border border-slate-800 tabular-nums">
                <div>
                  <div className="text-slate-400">30sec</div>
                  <div className="font-black text-amber-400">{games.wingoModes['30s'].remaining}s</div>
                </div>
                <div>
                  <div className="text-slate-400">1 Min</div>
                  <div className="font-black text-sky-400">{games.wingoModes['1m'].remaining}s</div>
                </div>
                <div>
                  <div className="text-slate-400">3 Min</div>
                  <div className="font-black text-purple-400">{games.wingoModes['3m'].remaining}s</div>
                </div>
                <div>
                  <div className="text-slate-400">5 Min</div>
                  <div className="font-black text-emerald-400">{games.wingoModes['5m'].remaining}s</div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-400 font-bold">
                  <span>
                    📊 Live Bets (<span className="font-mono text-white">{games.wingoLiveBets.period}</span>)
                  </span>
                  <span className="text-amber-400 font-black tabular-nums">₹{games.wingoLiveBets.totalAmt}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-extrabold pt-1 tabular-nums">
                  <div className="p-1.5 rounded bg-emerald-500/15 text-emerald-400">
                    Green: ₹{games.wingoLiveBets.byValue.Green}
                  </div>
                  <div className="p-1.5 rounded bg-rose-500/15 text-rose-400">
                    Red: ₹{games.wingoLiveBets.byValue.Red}
                  </div>
                  <div className="p-1.5 rounded bg-purple-500/15 text-purple-400">
                    Violet: ₹{games.wingoLiveBets.byValue.Violet}
                  </div>
                  <div className="p-1.5 rounded bg-amber-500/15 text-amber-300">
                    Big (5-9): ₹{games.wingoLiveBets.byValue.Big}
                  </div>
                  <div className="p-1.5 rounded bg-sky-500/15 text-sky-300">
                    Small (0-4): ₹{games.wingoLiveBets.byValue.Small}
                  </div>
                  <div className="p-1.5 rounded bg-slate-800 text-slate-300">
                    Numbers: ₹{games.wingoLiveBets.byValue.Numbers}
                  </div>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1 pt-1 text-[10px] text-slate-300">
                  {games.wingoLiveBets.feed.length ? (
                    games.wingoLiveBets.feed.map((b, i) => (
                      <div key={i} className="flex justify-between border-b border-slate-800/80 py-0.5">
                        <span>
                          <b>{b.userName}</b> → {b.value}
                        </span>
                        <span className="text-amber-300 font-bold tabular-nums">₹{b.amount}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-500 text-center py-1">No live bets on this period yet</div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-[11px] font-black">
                <button
                  type="button"
                  onClick={() => forceWingoCategory('BIG')}
                  className="py-2 rounded-lg bg-amber-500 text-slate-950"
                >
                  BIG (5-9)
                </button>
                <button
                  type="button"
                  onClick={() => forceWingoCategory('SMALL')}
                  className="py-2 rounded-lg bg-sky-500 text-slate-950"
                >
                  SMALL (0-4)
                </button>
                <button
                  type="button"
                  onClick={() => forceWingoCategory('GREEN')}
                  className="py-2 rounded-lg bg-emerald-600 text-white"
                >
                  GREEN
                </button>
                <button
                  type="button"
                  onClick={() => forceWingoCategory('RED')}
                  className="py-2 rounded-lg bg-rose-600 text-white"
                >
                  RED
                </button>
                <button
                  type="button"
                  onClick={() => forceWingoCategory('VIOLET')}
                  className="py-2 rounded-lg bg-purple-600 text-white"
                >
                  VIOLET
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-xs font-black">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                  const cls =
                    n === 0
                      ? 'bg-gradient-to-r from-rose-600 to-purple-600'
                      : n === 5
                      ? 'bg-gradient-to-r from-emerald-600 to-purple-600'
                      : [1, 3, 7, 9].includes(n)
                      ? 'bg-emerald-600'
                      : 'bg-rose-600';
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => forceWingo(n)}
                      className={`py-2 rounded-lg ${cls} text-white`}
                    >
                      {n} ({n >= 5 ? 'B' : 'S'})
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => forceWingo(null)}
                className="w-full py-1.5 rounded-lg bg-slate-800 text-[11px] font-bold text-slate-300"
              >
                Reset to Auto Random
              </button>
            </div>

            {/* Aviator Live Flight & Crash Control */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400">✈️ Aviator Live Flight & Crash Control</span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-black ${
                    games.aviator.phase === 'flying'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : games.aviator.phase === 'crashed'
                      ? 'bg-rose-500/20 text-rose-400'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {games.aviator.phase === 'flying'
                    ? '✈️ FLYING LIVE'
                    : games.aviator.phase === 'crashed'
                    ? '💥 FLEW AWAY'
                    : `⏳ WAITING (${games.aviator.waitLeft.toFixed(1)}s)`}
                </span>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 flex items-center justify-between text-xs tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">Current Multiplier</div>
                  <div
                    className={`text-2xl font-black ${
                      games.aviator.phase === 'flying'
                        ? 'text-emerald-400'
                        : games.aviator.phase === 'crashed'
                        ? 'text-rose-500'
                        : 'text-slate-300'
                    }`}
                  >
                    {(games.aviator.phase === 'waiting'
                      ? 1
                      : games.aviator.phase === 'crashed'
                      ? games.aviator.crashAt
                      : games.aviator.mult
                    ).toFixed(2)}
                    x
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] text-slate-400">Target Crash</div>
                  <div className="text-sm font-black text-amber-400">
                    {games.aviator.phase === 'flying'
                      ? `${games.aviator.crashAt.toFixed(2)}x`
                      : games.aviator.forceCrash
                      ? `${games.aviator.forceCrash.toFixed(2)}x`
                      : 'Auto'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400">Active Bets</div>
                  <div className="text-sm font-black text-emerald-400">₹{games.aviator.activeBetsTotal}</div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-[11px] font-black">
                <button
                  type="button"
                  onClick={crashAvNow}
                  className="col-span-2 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white shadow"
                >
                  💥 CRASH NOW
                </button>
                <button
                  type="button"
                  onClick={() => setAvCrashTarget(1.1)}
                  className="py-2 rounded-lg bg-slate-800 text-amber-300"
                >
                  1.10x
                </button>
                <button
                  type="button"
                  onClick={() => setAvCrashTarget(2.0)}
                  className="py-2 rounded-lg bg-slate-800 text-emerald-300"
                >
                  2.00x
                </button>
                <button
                  type="button"
                  onClick={() => setAvCrashTarget(10.0)}
                  className="py-2 rounded-lg bg-slate-800 text-purple-300"
                >
                  10.0x
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={avCrashInp}
                  onChange={(e) => setAvCrashInp(e.target.value)}
                  placeholder="Custom next crash (e.g. 3.50)"
                  className="flex-1 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setAvCrashTarget(parseFloat(avCrashInp))}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black"
                >
                  Lock Crash
                </button>
              </div>
            </div>

            {/* Chicken Road Control */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400">🐔 Chicken Road Game Control</span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[11px] font-black text-amber-300">
                  Admin Rigging
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-black">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.adminChickenForce('safe');
                      notify('Next Chicken Road step forced SAFE (Win)', 'win');
                    } catch (err: any) {
                      notify(err.message, 'err');
                    }
                  }}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  Force Safe (Win)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.adminChickenForce('crash');
                      notify('Next Chicken Road step forced CRASH (Trap)', 'err');
                    } catch (err: any) {
                      notify(err.message, 'err');
                    }
                  }}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white"
                >
                  Force Crash (Trap)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.adminChickenForce(null);
                      notify('Chicken Road set to Auto Random', 'info');
                    } catch (err: any) {
                      notify(err.message, 'err');
                    }
                  }}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Reset Auto
                </button>
              </div>
            </div>

            {/* Lobby Card Images */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-400">🖼️ Lobby Game Card Images (Select & Upload)</div>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                <label className="p-2 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer hover:bg-slate-700">
                  ✈️ Aviator
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => uploadCardImage('aviator', e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
                <label className="p-2 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer hover:bg-slate-700">
                  🐔 Chicken 2
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => uploadCardImage('chicken', e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
                <label className="p-2 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer hover:bg-slate-700">
                  🎱 WinGo 30s
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => uploadCardImage('wingo', e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={resetCardImages}
                className="w-full py-1.5 rounded-lg bg-slate-800 text-[11px] font-bold text-slate-300"
              >
                Reset Default Card Artwork
              </button>
            </div>
          </div>
        )}

        {/* SYSTEM 5: CMS & PROMO BANNERS */}
        {tab === 'cms' && (
          <div className="space-y-3 text-xs">
            {/* Home Banner Carousel Upload & Show/Hide Manager */}
            <div className="rounded-2xl bg-slate-900 border border-amber-500/30 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-amber-400">🖼️ Home Promotional Banners</div>
                  <div className="text-[10px] text-slate-400">
                    Upload images & choose which slides are shown to customers (
                    {heroBanners.filter((b) => b.enabled).length}/{heroBanners.length} Active)
                  </div>
                </div>
                <label className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-[11px] cursor-pointer shrink-0">
                  + Upload Image
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      handleUploadBanners(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5">
                {heroBanners.map((b, idx) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-2.5 space-y-2 ${
                      b.enabled ? 'bg-slate-950 border-emerald-500/40' : 'bg-slate-950/60 border-slate-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {b.image ? (
                        <img
                          src={b.image}
                          alt={b.title || `Banner ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-24 h-14 rounded-lg object-cover border border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-24 h-14 rounded-lg bg-gradient-to-br from-emerald-800 to-amber-700 border border-slate-700 flex items-center justify-center text-2xl shrink-0">
                          🔐
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1">
                        <input
                          type="text"
                          value={b.title}
                          onChange={(e) => updateBannerField(b.id, { title: e.target.value })}
                          placeholder="Optional overlay headline (blank = pure image)"
                          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] text-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <select
                            value={b.action}
                            onChange={(e) => updateBannerField(b.id, { action: e.target.value as BannerActionType })}
                            className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[10px] text-slate-200 font-bold"
                          >
                            <option value="deposit">Tap → Deposit</option>
                            <option value="vip">Tap → VIP</option>
                            <option value="promo">Tap → Promotion</option>
                            <option value="wingo">Tap → WinGo</option>
                            <option value="aviator">Tap → Aviator</option>
                            <option value="chicken">Tap → Chicken 2</option>
                            <option value="spin">Tap → Lucky Spin</option>
                            <option value="none">No Action</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => toggleBannerEnabled(b.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                              b.enabled
                                ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                                : 'bg-slate-800 border border-slate-700 text-slate-400'
                            }`}
                          >
                            {b.enabled ? '👁️ Shown' : '🚫 Hidden'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                      <span>Slide #{idx + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBanner(idx, -1)}
                          className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === heroBanners.length - 1}
                          onClick={() => moveBanner(idx, 1)}
                          className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBanner(b.id)}
                          className="px-2 py-0.5 rounded bg-rose-600/25 text-rose-300 font-bold"
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={resetDefaultBanners}
                className="w-full py-1.5 rounded-lg bg-slate-800 text-[11px] font-bold text-slate-300"
              >
                Reset Default 8 Promotional Banners
              </button>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
              <div className="font-extrabold text-amber-400">🎧 Edit Customer Support & Announcements</div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Home Announcement Marquee</label>
                <input
                  type="text"
                  value={cmsAnn}
                  onChange={(e) => setCmsAnn(e.target.value)}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Telegram / WhatsApp Support Contact</label>
                <input
                  type="text"
                  value={cmsSupportContact}
                  onChange={(e) => setCmsSupportContact(e.target.value)}
                  placeholder="@babaplay_support or +91..."
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Support Help Message</label>
                <textarea
                  rows={2}
                  value={cmsSupportMsg}
                  onChange={(e) => setCmsSupportMsg(e.target.value)}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <button
                type="button"
                onClick={saveCms}
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black"
              >
                Save CMS Changes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
