import React, { useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import {
  getVipOrder,
  KOREAN_BOY_AVATARS,
  VIP_DISPLAY_TIERS,
  type VipTierConfig,
  type VipTierKey,
} from '../constants/vip';
import type { UserProfile } from '../types';

interface VipScreenProps {
  user: UserProfile;
  onBack: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenSupport: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}

const CARD_THEMES: Record<
  Exclude<VipTierKey, 'VIP0'>,
  { bg: string; badgeBg: string; crest: string; barFill: string }
> = {
  VIP1: {
    bg: 'from-[#94a3b8] via-[#7c93b2] to-[#5e728e]',
    badgeBg: 'bg-white/20 text-white',
    crest: '⭐',
    barFill: 'bg-white',
  },
  Golden: {
    bg: 'from-[#fbbf24] via-[#d97706] to-[#92400e]',
    badgeBg: 'bg-amber-950/30 text-amber-100',
    crest: '🏆',
    barFill: 'bg-amber-200',
  },
  Platinum: {
    bg: 'from-[#94a3b8] via-[#475569] to-[#1e293b]',
    badgeBg: 'bg-cyan-400/20 text-cyan-100',
    crest: '💠',
    barFill: 'bg-cyan-300',
  },
  Pass: {
    bg: 'from-[#7c3aed] via-[#c026d3] to-[#ea580c]',
    badgeBg: 'bg-white/20 text-amber-200',
    crest: '👑',
    barFill: 'bg-amber-300',
  },
};

export const VipScreen: React.FC<VipScreenProps> = ({
  user,
  onBack,
  onUserUpdated,
  onOpenSupport,
  notify,
}) => {
  const initialSelected: Exclude<VipTierKey, 'VIP0'> =
    user.vipTier === 'VIP0' ? 'VIP1' : (user.vipTier as Exclude<VipTierKey, 'VIP0'>);
  const [selectedKey, setSelectedKey] = useState<Exclude<VipTierKey, 'VIP0'>>(initialSelected);
  const [bottomTab, setBottomTab] = useState<'history' | 'rules'>('history');
  const [claiming, setClaiming] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const selectedTier: VipTierConfig =
    VIP_DISPLAY_TIERS.find((t) => t.key === selectedKey) || VIP_DISPLAY_TIERS[0];

  const daysUntilSettlement = useMemo(() => {
    const now = new Date();
    const nextMonthFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const diffMs = nextMonthFirst.getTime() - now.getTime();
    return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }, []);

  const isTierUnlocked = (tier: VipTierConfig) => {
    return getVipOrder(user.vipTier) >= tier.order || user.exp >= tier.minExp;
  };

  const selectTier = (tierKey: Exclude<VipTierKey, 'VIP0'>, index: number) => {
    setSelectedKey(tierKey);
    const el = carouselRef.current;
    if (el) {
      const card = el.children[index] as HTMLElement | undefined;
      card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const handleClaim = async () => {
    setClaiming(true);
    try {
      const res = await api.claimVipReward(selectedTier.key);
      onUserUpdated(res.user);
      notify(`Claimed +₹${res.rewardCoins} ${selectedTier.label} Level-Up Reward!`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setClaiming(false);
    }
  };

  const selectedUnlocked = isTierUnlocked(selectedTier);
  const selectedClaimed = user.vipClaimed.includes(selectedTier.key);
  const vipHistory = user.txHistory.filter((tx) => tx.type.toUpperCase().includes('VIP'));

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] relative pb-10">
      {/* Top Coral Header */}
      <div className="coral-grad text-white pt-3 pb-11 px-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full flex items-center justify-center text-xl font-bold active:bg-white/15"
            aria-label="Back"
          >
            ‹
          </button>
          <h1 className="text-base font-extrabold tracking-wide">VIP</h1>
          <span className="w-8" />
        </div>

        <div className="mt-3 flex items-center gap-3">
          <img
            src={user.avatar || KOREAN_BOY_AVATARS[0]}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border-2 border-white/80 shadow-md shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/25 border border-white/40 text-[11px] font-black">
                <span>🛡️</span>
                <span>{user.vipTier}</span>
              </span>
              <span className="text-xs font-bold text-white/95 truncate">{user.name}</span>
            </div>
            <div className="text-[11px] text-white/80 mt-0.5">UID {user.uid}</div>
          </div>
        </div>
      </div>

      {/* Overlapping Stat Cards */}
      <div className="px-3.5 -mt-6 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-3.5 text-center shadow-sm border border-slate-100">
            <div className="text-base font-black text-[#ff5442] tabular-nums">
              {user.exp.toLocaleString()} EXP
            </div>
            <div className="text-[11px] font-semibold text-slate-400 mt-0.5">My experience</div>
          </div>
          <div className="bg-white rounded-2xl p-3.5 text-center shadow-sm border border-slate-100">
            <div className="text-base font-black text-slate-900 tabular-nums">
              {daysUntilSettlement} <span className="text-xs font-bold text-slate-500">Days</span>
            </div>
            <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Payout time</div>
          </div>
        </div>

        {/* Settlement Notice */}
        <div className="bg-white rounded-xl py-2.5 px-3 text-center text-[11px] font-medium text-slate-400 border border-slate-100 shadow-2xs">
          VIP level rewards are settled at 2:00 am on the 1st of every month
        </div>

        {/* Tier Selector Chips (VIP1, Golden, Platinum, Pass) */}
        <div className="grid grid-cols-4 gap-1.5">
          {VIP_DISPLAY_TIERS.map((tier, idx) => {
            const key = tier.key as Exclude<VipTierKey, 'VIP0'>;
            const active = selectedKey === key;
            return (
              <button
                key={tier.key}
                type="button"
                onClick={() => selectTier(key, idx)}
                className={`py-1.5 rounded-xl text-[11px] font-black transition-all border ${
                  active
                    ? 'coral-grad text-white border-transparent shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal VIP Tier Cards */}
      <div
        ref={carouselRef}
        className="mt-3 px-3.5 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1"
      >
        {VIP_DISPLAY_TIERS.map((tier) => {
          const key = tier.key as Exclude<VipTierKey, 'VIP0'>;
          const theme = CARD_THEMES[key];
          const unlocked = isTierUnlocked(tier);
          const progressPct = unlocked ? 100 : Math.min(100, Math.round((user.exp / tier.minExp) * 100));
          const remaining = Math.max(0, tier.minExp - user.exp);

          return (
            <div
              key={tier.key}
              onClick={() => setSelectedKey(key)}
              className={`cursor-pointer w-[86%] shrink-0 snap-center rounded-2xl p-4 relative overflow-hidden text-white shadow-md bg-gradient-to-br ${theme.bg} ${
                selectedKey === key ? 'ring-2 ring-[#ff5442]/70' : 'opacity-90'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">👑</span>
                    <span className="text-xl font-black tracking-wide">{tier.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${theme.badgeBg}`}
                    >
                      <span>{unlocked ? '✓' : '🔒'}</span>
                      <span>{unlocked ? (user.vipTier === tier.key ? 'Active Tier' : 'Unlocked') : 'Not open yet'}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-white/90 font-medium leading-snug max-w-[205px]">
                    {unlocked
                      ? `${tier.label} benefits unlocked!`
                      : `Upgrading ${tier.label} requires ${tier.minExp}EXP`}
                  </p>
                </div>

                <div className="w-14 h-14 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center text-3xl shadow-inner shrink-0">
                  {theme.crest}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-md border border-white/40 bg-white/10 text-[10px] font-bold">
                  Bet ₹1=1EXP
                </span>
                <span className="text-xs font-extrabold text-white/90">{tier.label}</span>
              </div>

              {/* Progress Bar */}
              <div className="mt-2.5 space-y-1.5">
                <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${theme.barFill}`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-black/25 tabular-nums">
                    {Math.min(user.exp, tier.minExp)}/{tier.minExp}
                  </span>
                  <span className="text-white/90">
                    {unlocked ? 'Level reached' : `${remaining} EXP can be leveled up`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Benefits Level Card */}
      <div className="px-3.5 mt-3 space-y-3">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[#ff5442] text-base">💎</span>
              <h2 className="text-sm font-black text-slate-900">{selectedTier.label} Benefits level</h2>
            </div>
            {selectedUnlocked && (
              <button
                type="button"
                disabled={selectedClaimed || claiming}
                onClick={handleClaim}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                  selectedClaimed
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'btn-coral text-white shadow-xs'
                }`}
              >
                {selectedClaimed
                  ? 'Claimed ✓'
                  : claiming
                  ? 'Claiming...'
                  : `Claim ₹${selectedTier.rewardCoins}`}
              </button>
            )}
          </div>

          {/* Level up rewards */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center text-2xl shrink-0">
                🎁
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">Level up rewards</div>
                <div className="text-[10px] text-slate-400">Each account can only receive 1 time</div>
              </div>
            </div>
            <div className="space-y-1 shrink-0 text-[11px] font-black tabular-nums">
              <div className="px-2.5 py-0.5 rounded-md border border-amber-300 bg-amber-50/70 text-amber-600 flex items-center justify-between gap-2 min-w-[78px]">
                <span>👛</span>
                <span>{selectedTier.rewardCoins}</span>
              </div>
              <div className="px-2.5 py-0.5 rounded-md border border-rose-200 bg-rose-50/60 text-[#ff5442] flex items-center justify-between gap-2 min-w-[78px]">
                <span>💎</span>
                <span>{selectedTier.rewardDiamonds}</span>
              </div>
            </div>
          </div>

          {/* Safe */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center text-2xl shrink-0">
                🔐
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">Safe</div>
                <div className="text-[10px] text-slate-400">Increase the extra income of the safe</div>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50/60 text-[#ff5442] text-[11px] font-black flex items-center gap-1.5 min-w-[78px] justify-between shrink-0 tabular-nums">
              <span>🏦</span>
              <span>{selectedTier.safeRate}%</span>
            </div>
          </div>

          {/* Rebate rate */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center text-2xl shrink-0">
                🪙
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">Rebate rate</div>
                <div className="text-[10px] text-slate-400">Increase income of rebate</div>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50/60 text-[#ff5442] text-[11px] font-black flex items-center gap-1.5 min-w-[78px] justify-between shrink-0 tabular-nums">
              <span>💰</span>
              <span>{selectedTier.rebateRate}%</span>
            </div>
          </div>
        </div>

        {/* History | Rules Tabs */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-2xs overflow-hidden">
          <div className="grid grid-cols-2 border-b border-slate-100 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setBottomTab('history')}
              className={`py-3 relative ${
                bottomTab === 'history' ? 'text-[#ff5442]' : 'text-slate-400'
              }`}
            >
              History
              {bottomTab === 'history' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full bg-[#ff5442]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('rules')}
              className={`py-3 relative ${
                bottomTab === 'rules' ? 'text-[#ff5442]' : 'text-slate-400'
              }`}
            >
              Rules
              {bottomTab === 'rules' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full bg-[#ff5442]" />
              )}
            </button>
          </div>

          {bottomTab === 'history' ? (
            <div className="p-4">
              {vipHistory.length ? (
                <div className="space-y-2">
                  {vipHistory.map((tx, i) => (
                    <div
                      key={tx.id || i}
                      className="flex items-center justify-between text-xs py-2 border-b border-slate-100 last:border-0"
                    >
                      <div>
                        <div className="font-bold text-slate-800">{tx.type}</div>
                        <div className="text-[10px] text-slate-400">{tx.time}</div>
                      </div>
                      <span className="font-black text-emerald-600 tabular-nums">+₹{tx.amount}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center space-y-1.5 text-slate-400">
                  <div className="text-3xl opacity-50">📜</div>
                  <div className="text-xs font-semibold">No VIP reward history yet</div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-2 text-[11px] text-slate-600 leading-relaxed">
              <div className="font-extrabold text-slate-900">VIP Membership Rules</div>
              <p>• Every ₹1 wagered across WinGo, Aviator, and Chicken Road 2 awards 1 EXP automatically.</p>
              <p>
                • Tier thresholds: <b>VIP1</b> (3,000 EXP), <b>Golden</b> (10,000 EXP), <b>Platinum</b> (30,000 EXP),
                and <b>Pass</b> (100,000 EXP).
              </p>
              <p>• Level-up rewards can be claimed once per tier as soon as the tier is unlocked.</p>
              <p>• Monthly VIP settlements are processed at 2:00 AM on the 1st of every month.</p>
            </div>
          )}
        </div>
      </div>

      {/* Floating Support Button */}
      <button
        type="button"
        onClick={onOpenSupport}
        className="fixed bottom-6 right-4 z-20 w-12 h-12 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border-2 border-white shadow-lg flex items-center justify-center text-2xl"
        title="Customer Support"
      >
        🤖
      </button>
    </div>
  );
};
