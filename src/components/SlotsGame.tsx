import React, { useState } from 'react';
import { api } from '../services/api';
import type { UserProfile } from '../types';

interface SlotsGameProps {
  user: UserProfile;
  soundOn: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onOpenDeposit: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
  onConfetti: () => void;
}

const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎', '7️⃣'];

export const SlotsGame: React.FC<SlotsGameProps> = ({
  user,
  soundOn,
  onToggleSound,
  onBack,
  onOpenDeposit,
  onUserUpdated,
  notify,
  playTone,
  onConfetti,
}) => {
  const [bet, setBet] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [reels, setReels] = useState(['🍒', '7️⃣', '💎']);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [lastMult, setLastMult] = useState<number | null>(null);

  const spinSlots = async () => {
    if (user.coins < bet) {
      notify('Insufficient balance!', 'err');
      return;
    }
    setSpinning(true);
    setLastWin(null);
    setLastMult(null);
    playTone('takeoff');

    // Quick rolling animation frames
    let counter = 0;
    const interval = setInterval(() => {
      setReels([
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ]);
      counter += 1;
      if (counter >= 12) {
        clearInterval(interval);
      }
    }, 80);

    try {
      const res = await api.spinSlots({ bet });
      setTimeout(() => {
        setReels(res.reels);
        onUserUpdated(res.user);
        setSpinning(false);
        setLastWin(res.win);
        setLastMult(res.mult);
        if (res.win > 0) {
          playTone('win');
          if (res.mult >= 10) onConfetti();
          notify(`🎰 Jackpots! Won +₹${res.win} (${res.mult}x)`, 'win');
        } else {
          playTone('safe');
          notify('Try again! Better luck next spin.', 'info');
        }
      }, 1050);
    } catch (err: any) {
      clearInterval(interval);
      setSpinning(false);
      notify(err.message, 'err');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#0d0f17] text-white">
      {/* Header */}
      <div className="px-3 py-2.5 bg-[#141622] flex items-center justify-between border-b border-white/10 sticky top-0 z-20">
        <button type="button" onClick={onBack} className="text-xs font-extrabold text-slate-200 px-3 py-1.5 rounded-full bg-white/10">
          ‹ Lobby
        </button>
        <span className="font-logo text-lg font-black text-amber-400 tracking-wider">🎰 LUCKY SLOTS</span>
        <div
          onClick={onOpenDeposit}
          className="cursor-pointer flex items-center gap-1.5 bg-[#1b1e2e] border border-amber-400/30 px-3 py-1 rounded-full"
        >
          <span className="text-amber-400 text-xs">🪙</span>
          <span className="text-xs font-black tabular-nums">₹{user.coins.toFixed(2)}</span>
          <span className="text-xs font-black text-amber-400">+</span>
        </div>
      </div>

      {/* Main Slots Cabinet */}
      <div className="p-4 flex-1 flex flex-col items-center justify-center max-w-md mx-auto w-full space-y-6">
        {/* Machine Header Banner */}
        <div className="w-full rounded-2xl bg-gradient-to-r from-purple-900 via-pink-900 to-amber-900 border-2 border-amber-400/50 p-4 text-center shadow-[0_0_30px_rgba(245,158,11,0.3)]">
          <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">Mega Jackpot Payouts</div>
          <div className="flex justify-around items-center mt-2 text-xs font-bold text-white/90">
            <span>7️⃣7️⃣7️⃣ = 50x</span>
            <span>💎💎💎 = 30x</span>
            <span>🔔🔔🔔 = 15x</span>
          </div>
        </div>

        {/* Reels Frame */}
        <div className="w-full rounded-3xl bg-gradient-to-b from-[#1a1c29] to-[#090b10] border-4 border-amber-400/70 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.8)] relative">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 font-black text-[10px] uppercase px-4 py-0.5 rounded-full tracking-wider shadow">
            Payline
          </div>
          <div className="grid grid-cols-3 gap-3">
            {reels.map((symbol, idx) => (
              <div
                key={idx}
                className={`h-32 rounded-2xl bg-[#090a0f] border-2 border-white/15 flex items-center justify-center text-6xl shadow-inner transition-all ${
                  spinning ? 'animate-pulse scale-95 opacity-80' : 'scale-100 opacity-100'
                }`}
              >
                {symbol}
              </div>
            ))}
          </div>

          {lastWin !== null && lastWin > 0 && (
            <div className="mt-4 text-center animate-bounce">
              <span className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm shadow-lg">
                🎉 WIN +₹{lastWin.toFixed(2)} ({lastMult}x)
              </span>
            </div>
          )}
        </div>

        {/* Bet Controls */}
        <div className="w-full rounded-2xl bg-[#141622] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>Select Bet Amount</span>
            <span className="text-amber-400 font-black">₹{bet}</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[10, 50, 100, 500].map((v) => (
              <button
                key={v}
                type="button"
                disabled={spinning}
                onClick={() => setBet(v)}
                className={`py-2 rounded-xl text-xs font-black transition-all ${
                  bet === v ? 'bg-amber-400 text-slate-950 shadow-md' : 'bg-[#1b1e2e] text-slate-300 hover:bg-[#25293d]'
                }`}
              >
                ₹{v}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={spinSlots}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white font-black text-lg tracking-wider shadow-[0_6px_25px_rgba(245,158,11,0.4)] active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            {spinning ? 'SPINNING...' : `SPIN NOW (₹${bet})`}
          </button>
        </div>
      </div>
    </div>
  );
};
