import React, { useState } from 'react';
import { api } from '../services/api';
import type { UserProfile } from '../types';

const C2R_MULTS = [1.18, 1.46, 1.85, 2.4, 3.2, 4.5, 6.8, 10.5];

interface ChickenRoadGameProps {
  user: UserProfile;
  onBack: () => void;
  onOpenDeposit: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
  onConfetti: () => void;
  onPlayingChange: (playing: boolean) => void;
}

const ChickenHeroSvg: React.FC<{ crashed: boolean }> = ({ crashed }) => (
  <svg
    className={`w-16 h-16 drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)] transition-transform duration-200 ${
      crashed ? 'rotate-90 scale-90 opacity-70' : 'hover:scale-105'
    }`}
    viewBox="0 0 80 80"
    fill="none"
  >
    {/* Shadow */}
    <ellipse cx="40" cy="68" rx="18" ry="5" fill="rgba(0,0,0,0.35)" />
    {/* Feet */}
    <path d="M33 58 L31 66 M31 66 L26 67 M31 66 L35 67" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
    <path d="M46 58 L48 66 M48 66 L44 67 M48 66 L53 67" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
    {/* Body */}
    <ellipse cx="39" cy="44" rx="19" ry="17" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
    {/* Wing */}
    <path d="M25 41 C18 41 18 52 28 53 C34 54 36 45 25 41 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
    {/* Red Comb */}
    <path d="M32 28 C31 20 38 18 41 24 C43 17 50 19 49 26 C53 23 55 29 49 31 Z" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.5" />
    {/* Wattle */}
    <path d="M49 44 C53 46 53 52 48 51 C46 50 46 46 49 44 Z" fill="#ef4444" />
    {/* Beak */}
    <polygon points="54,36 66,40 54,44" fill="#f59e0b" stroke="#d97706" strokeWidth="1.5" strokeLinejoin="round" />
    {/* Eye */}
    <circle cx="48" cy="36" r="3.2" fill="#0f172a" />
    <circle cx="49" cy="35" r="1.1" fill="#ffffff" />
  </svg>
);

export const ChickenRoadGame: React.FC<ChickenRoadGameProps> = ({
  user,
  onBack,
  onOpenDeposit,
  onUserUpdated,
  notify,
  playTone,
  onConfetti,
  onPlayingChange,
}) => {
  const [betInput, setBetInput] = useState(40);
  const [isPlaying, setIsPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [crashedStep, setCrashedStep] = useState<number | null>(null);
  const [payout, setPayout] = useState(40);
  const [busy, setBusy] = useState(false);

  const activeStepPos = crashedStep !== null ? crashedStep : step;
  const chickenLeftPx = activeStepPos === 0 ? 86 : 152 + (activeStepPos - 1) * 142 + 71;
  const trackShiftPx = activeStepPos >= 2 ? (activeStepPos - 1) * 142 : 0;

  const handleBack = () => {
    if (isPlaying) {
      notify('Finish or Cash Out your active Chicken Road round first!', 'err');
      return;
    }
    onBack();
  };

  const startRound = async () => {
    if (busy || isPlaying) return;
    const bet = Math.max(10, Number(betInput) || 40);
    if (user.coins < bet) {
      notify('Insufficient balance!', 'err');
      return;
    }
    setBusy(true);
    setCrashedStep(null);
    setStep(0);
    try {
      const res = await api.chickenStart(bet);
      onUserUpdated(res.user);
      if (res.status === 'crashed') {
        setCrashedStep(res.step);
        setIsPlaying(false);
        onPlayingChange(false);
        playTone('crash');
        notify(`Crashed at Step ${res.step}!`, 'err');
      } else {
        setStep(res.step);
        setPayout(res.payout);
        setIsPlaying(true);
        onPlayingChange(true);
        playTone('safe');
      }
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const stepNext = async () => {
    if (busy || !isPlaying) return;
    setBusy(true);
    try {
      const res = await api.chickenStep();
      onUserUpdated(res.user);
      if (res.status === 'crashed') {
        setCrashedStep(res.step);
        setIsPlaying(false);
        onPlayingChange(false);
        playTone('crash');
        notify(`Crashed at Step ${res.step}!`, 'err');
      } else if (res.status === 'won_max') {
        setStep(res.step);
        setIsPlaying(false);
        onPlayingChange(false);
        playTone('win');
        onConfetti();
        notify(`Cashed Out +₹${res.payout}!`, 'win');
      } else {
        setStep(res.step);
        setPayout(res.payout);
        playTone('safe');
      }
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const cashOut = async () => {
    if (busy || !isPlaying || step === 0) return;
    setBusy(true);
    try {
      const res = await api.chickenCashout();
      onUserUpdated(res.user);
      setIsPlaying(false);
      onPlayingChange(false);
      playTone('win');
      onConfetti();
      notify(`Cashed Out +₹${res.payout}!`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const nextMult = step < C2R_MULTS.length ? C2R_MULTS[step] : C2R_MULTS[C2R_MULTS.length - 1];

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#26282b] text-white">
      <header className="px-3 py-2.5 bg-[#26282b] flex items-center justify-between gap-2 z-30">
        <button
          type="button"
          onClick={handleBack}
          className="px-3 py-1.5 rounded-full bg-[#1a1b1e] border border-[#3c3f45] text-xs font-extrabold"
        >
          ‹ Lobby
        </button>
        <div className="font-logo text-lg font-bold">
          CHICKEN <span className="px-1 rounded bg-orange-500 text-xs">2</span> ROAD
        </div>
        <div
          onClick={onOpenDeposit}
          className="cursor-pointer bg-[#3a3d42] px-3 py-1 rounded-lg text-xs font-extrabold tabular-nums"
        >
          {Math.floor(user.coins)} ₹
        </div>
      </header>

      <div className="road-viewport">
        <div className="road-track" style={{ transform: `translateX(-${trackShiftPx}px)` }}>
          <div className="start-sidewalk">
            <div className="grass-strip" />
            <div className="stone-tiles" />
            <div className="curb-blocks" />
          </div>
          <div className="flex items-stretch h-full">
            {C2R_MULTS.map((m, idx) => {
              const laneNum = idx + 1;
              const isPassed = step >= laneNum && crashedStep !== laneNum;
              const isCrashed = crashedStep === laneNum;
              return (
                <div key={laneNum} className="road-lane">
                  <div className={`manhole ${isPassed ? 'passed' : ''} ${isCrashed ? 'crashed' : ''}`}>
                    {isCrashed ? (
                      <span className="text-3xl">🔥</span>
                    ) : (
                      <span className="manhole-text tabular-nums">{m.toFixed(2)}x</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="chicken-actor" style={{ left: `${chickenLeftPx}px` }}>
            <ChickenHeroSvg crashed={crashedStep !== null} />
          </div>
        </div>
      </div>

      <div className="p-3 bg-[#26282b] border-t border-[#36393e]">
        <div className="rounded-2xl bg-[#2f3237] p-3 space-y-2.5">
          <div className="flex items-center justify-between bg-[#3d4046] rounded-xl p-1.5">
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setBetInput(10)}
              className="px-3 py-1.5 rounded bg-[#52565e] text-xs font-extrabold disabled:opacity-50"
            >
              MIN
            </button>
            <input
              type="number"
              disabled={isPlaying}
              value={betInput}
              onChange={(e) => setBetInput(Math.max(10, Number(e.target.value) || 10))}
              className="w-24 bg-transparent text-center text-base font-extrabold text-white focus:outline-none tabular-nums"
            />
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setBetInput(500)}
              className="px-3 py-1.5 rounded bg-[#52565e] text-xs font-extrabold disabled:opacity-50"
            >
              MAX
            </button>
          </div>

          {!isPlaying ? (
            <button
              type="button"
              disabled={busy}
              onClick={startRound}
              className="w-full py-3.5 rounded-xl bg-[#38b756] text-lg font-extrabold text-white disabled:opacity-60"
            >
              Play
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={stepNext}
                className="py-3 rounded-xl bg-[#38b756] font-black text-sm disabled:opacity-60"
              >
                GO ({nextMult.toFixed(2)}x)
              </button>
              <button
                type="button"
                disabled={busy || step === 0}
                onClick={cashOut}
                className="py-3 rounded-xl bg-amber-500 text-slate-950 font-black text-sm disabled:opacity-60"
              >
                CASH OUT ({payout} ₹)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
