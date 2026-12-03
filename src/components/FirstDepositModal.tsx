import React, { useState } from 'react';
import { api } from '../services/api';
import { FIRST_DEPOSIT_TIERS } from '../constants/vip';
import type { ToneType } from '../utils/audio';
import type { UserProfile } from '../types';

interface FirstDepositModalProps {
  user: UserProfile;
  noMoreToday: boolean;
  onToggleNoMoreToday: (checked: boolean) => void;
  onOpenDeposit: () => void;
  onOpenActivity: () => void;
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: ToneType) => void;
  onConfetti: () => void;
}

export const FirstDepositModal: React.FC<FirstDepositModalProps> = ({
  user,
  noMoreToday,
  onToggleNoMoreToday,
  onOpenDeposit,
  onOpenActivity,
  onClose,
  onUserUpdated,
  notify,
  playTone,
  onConfetti,
}) => {
  const [claimingTier, setClaimingTier] = useState<number | null>(null);

  const handleClaim = async (depositAmount: number) => {
    if (claimingTier !== null) return;
    setClaimingTier(depositAmount);
    try {
      const res = await api.claimFirstDeposit(depositAmount);
      onUserUpdated(res.user);
      playTone('coin');
      onConfetti();
      notify(`First Deposit +₹${res.bonus.toFixed(2)} Bonus Credited!`, 'win');
    } catch (err: any) {
      playTone('err');
      notify(err.message, 'err');
    } finally {
      setClaimingTier(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[1px] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-[355px] rounded-2xl bg-[#f7f8ff] text-slate-900 overflow-hidden shadow-2xl border border-white/60">
        {/* Header */}
        <div className="bg-white px-4 pt-4 pb-3 text-center border-b border-slate-100">
          <h3 className="text-[15px] font-black text-slate-900">Extra first deposit bonus</h3>
          <p className="text-[11px] font-medium text-slate-500 mt-1">
            Each account can only receive rewards once
          </p>
        </div>

        {/* Tier Cards List */}
        <div className="p-3 space-y-2.5 max-h-[54dvh] overflow-y-auto">
          {FIRST_DEPOSIT_TIERS.map((tier) => {
            const progress = Math.min(user.firstDepositAmount || 0, tier.deposit);
            const unlocked = (user.firstDepositAmount || 0) >= tier.deposit;
            const claimed = (user.firstDepositClaimed || []).includes(tier.deposit);
            const pct = Math.min(100, Math.round((progress / tier.deposit) * 100));

            return (
              <div
                key={tier.deposit}
                className="bg-white rounded-xl p-3 border border-slate-100 shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold text-slate-800">
                    First deposit{' '}
                    <span className="text-[#fb923c] font-black tabular-nums">{tier.deposit}</span>
                  </div>
                  <div className="text-xs font-black text-[#fb923c] tabular-nums">
                    + {tier.bonus.toFixed(2)}
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">
                  Deposit {tier.deposit} for the first time and you will receive {tier.bonus} bonus
                </p>

                <div className="flex items-center justify-between gap-2.5 pt-0.5">
                  <div className="flex-1 h-4 rounded-full bg-[#f4f5f8] relative overflow-hidden flex items-center justify-center">
                    <div
                      className="absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r from-[#ff8a4c] to-[#ff5442]/70 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                    <span className="relative z-10 text-[10px] font-extrabold text-slate-700 tabular-nums">
                      {Math.floor(progress)}/{tier.deposit}
                    </span>
                  </div>

                  {claimed ? (
                    <span className="px-3.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-600 text-[11px] font-extrabold shrink-0">
                      Claimed ✓
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      disabled={claimingTier === tier.deposit}
                      onClick={() => handleClaim(tier.deposit)}
                      className="px-4 py-1 rounded-md btn-coral text-white text-[11px] font-extrabold shrink-0"
                    >
                      {claimingTier === tier.deposit ? '...' : 'Claim'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playTone('wallet');
                        onOpenDeposit();
                      }}
                      className="px-4 py-1 rounded-md border border-[#fb923c] text-[#fb923c] bg-white hover:bg-orange-50 text-[11px] font-extrabold shrink-0"
                    >
                      Deposit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="bg-white px-3.5 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playTone('tap');
              onToggleNoMoreToday(!noMoreToday);
            }}
            className="flex items-center gap-2 text-[11px] font-semibold text-slate-500"
          >
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                noMoreToday
                  ? 'border-[#ff5442] bg-[#ff5442] text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {noMoreToday ? '✓' : ''}
            </span>
            <span>No more reminders today</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTone('nav');
              onOpenActivity();
            }}
            className="btn-coral px-5 py-1.5 rounded-full text-xs font-extrabold text-white shadow-sm"
          >
            Activity
          </button>
        </div>
      </div>

      {/* Bottom Circle Close Icon matching IMG_3883 */}
      <button
        type="button"
        onClick={() => {
          playTone('tap');
          onClose();
        }}
        aria-label="Close First Deposit Bonus"
        className="mt-3.5 w-9 h-9 rounded-full border-2 border-white/90 text-white bg-black/25 flex items-center justify-center text-base font-bold shadow-lg active:scale-95"
      >
        ✕
      </button>
    </div>
  );
};
