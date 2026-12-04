import React, { useState } from 'react';
import { api } from '../services/api';
import { BabaPlayLogo } from './BabaPlayLogo';
import type { UserProfile, WingoModeKey, WingoModeState } from '../types';

interface WinGoGameProps {
  user: UserProfile;
  modes: Record<WingoModeKey, WingoModeState>;
  soundOn: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onOpenWithdraw: () => void;
  onOpenDeposit: () => void;
  onOpenHowToPlay: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
}

const BALL_ITEMS = [
  { num: 0, cls: 'ball-zero', hex: '#9333ea' },
  { num: 1, cls: 'ball-green', hex: '#10b981' },
  { num: 2, cls: 'ball-red', hex: '#ef4444' },
  { num: 3, cls: 'ball-green', hex: '#10b981' },
  { num: 4, cls: 'ball-red', hex: '#ef4444' },
  { num: 5, cls: 'ball-five', hex: '#9333ea' },
  { num: 6, cls: 'ball-red', hex: '#ef4444' },
  { num: 7, cls: 'ball-green', hex: '#10b981' },
  { num: 8, cls: 'ball-red', hex: '#ef4444' },
  { num: 9, cls: 'ball-green', hex: '#10b981' },
];

export const WinGoGame: React.FC<WinGoGameProps> = ({
  user,
  modes,
  soundOn,
  onToggleSound,
  onBack,
  onOpenWithdraw,
  onOpenDeposit,
  onOpenHowToPlay,
  onUserUpdated,
  notify,
  playTone,
}) => {
  const [activeModeKey, setActiveModeKey] = useState<WingoModeKey>('30s');
  const [subTab, setSubTab] = useState<'game' | 'chart' | 'my'>('game');
  const [slipOpen, setSlipOpen] = useState(false);
  const [betSlip, setBetSlip] = useState<{
    type: 'color' | 'number' | 'size';
    value: string;
    colorHex: string;
    amount: number;
    qty: number;
  }>({
    type: 'color',
    value: 'Green',
    colorHex: '#10b981',
    amount: 10,
    qty: 1,
  });
  const [placing, setPlacing] = useState(false);

  const activeMode = modes[activeModeKey];
  const mStr = String(Math.floor(activeMode.remaining / 60)).padStart(2, '0');
  const sStr = String(activeMode.remaining % 60).padStart(2, '0');
  const locked = activeMode.remaining <= 5;

  const openSlip = (type: 'color' | 'number' | 'size', value: string, colorHex: string) => {
    if (locked) {
      notify('Betting locked in final 5 seconds!', 'err');
      return;
    }
    setBetSlip({ type, value, colorHex, amount: 10, qty: 1 });
    setSlipOpen(true);
  };

  const confirmBet = async () => {
    if (locked) {
      setSlipOpen(false);
      notify('Period locked!', 'err');
      return;
    }
    const total = betSlip.amount * betSlip.qty;
    if (user.coins < total) {
      notify('Insufficient balance!', 'err');
      return;
    }
    setPlacing(true);
    try {
      const res = await api.placeWingoBet({
        modeKey: activeModeKey,
        type: betSlip.type,
        value: betSlip.value,
        amount: total,
      });
      onUserUpdated(res.user);
      setSlipOpen(false);
      playTone('safe');
      notify(`Bet ₹${total} placed on ${betSlip.value}!`, 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] relative">
      <div className="coral-grad pt-2 pb-4 px-3 text-white rounded-b-3xl">
        <div className="flex items-center justify-between py-1">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center font-black text-lg"
          >
            ‹
          </button>
          <BabaPlayLogo variant="dark" size="sm" suffix="• WinGo" />
          <button
            type="button"
            onClick={onToggleSound}
            className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center text-xs"
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
        </div>

        <div className="mt-2 rounded-2xl bg-white p-3.5 text-slate-900 shadow-md text-center">
          <div className="text-2xl font-black tabular-nums">₹{user.coins.toFixed(2)}</div>
          <div className="text-xs font-bold text-slate-500 mt-0.5">💳 Wallet balance</div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <button
              type="button"
              onClick={onOpenWithdraw}
              className="py-2 rounded-full bg-rose-500 text-xs font-extrabold text-white"
            >
              Withdraw
            </button>
            <button
              type="button"
              onClick={onOpenDeposit}
              className="py-2 rounded-full bg-emerald-500 text-xs font-extrabold text-white"
            >
              Deposit
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 px-3 -mt-2 pb-10 space-y-3 overflow-y-auto">
        <div className="grid grid-cols-4 rounded-2xl bg-white p-1 shadow-2xs border border-slate-100">
          {(['30s', '1m', '3m', '5m'] as WingoModeKey[]).map((k) => {
            const active = k === activeModeKey;
            const titleLines =
              k === '30s'
                ? ['WinGo', '30sec']
                : k === '1m'
                ? ['WinGo', '1 Min']
                : k === '3m'
                ? ['WinGo', '3 Min']
                : ['WinGo', '5 Min'];
            return (
              <button
                key={k}
                type="button"
                onClick={() => setActiveModeKey(k)}
                className={`rounded-xl py-2 text-[11px] ${
                  active ? 'coral-grad text-white font-extrabold' : 'text-slate-500 font-bold'
                }`}
              >
                {titleLines[0]}
                <br />
                {titleLines[1]}
              </button>
            );
          })}
        </div>

        {/* Ticket Header */}
        <div className="wingo-ticket p-3.5 grid grid-cols-2 items-center text-white">
          <div className="pr-2 border-r border-dashed border-white/60 space-y-1.5">
            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="w-full py-1 rounded-full border border-white text-[10px] font-extrabold"
            >
              📄 How To Play
            </button>
            <div className="text-xs font-extrabold">{activeMode.label}</div>
            <div className="flex items-center gap-1">
              {activeMode.history.slice(0, 5).map((item) => {
                const bgClass =
                  item.num === 0
                    ? 'ball-zero'
                    : item.num === 5
                    ? 'ball-five'
                    : item.colors.includes('Green')
                    ? 'ball-green'
                    : 'ball-red';
                return (
                  <span key={item.period} className={`mini-ball ${bgClass}`}>
                    <span>{item.num}</span>
                  </span>
                );
              })}
            </div>
          </div>
          <div className="pl-2 text-right flex flex-col items-end gap-1.5">
            <div className="text-xs font-extrabold">Time remaining</div>
            <div className="flex items-center gap-1">
              <span className="flip-digit">{mStr[0]}</span>
              <span className="flip-digit">{mStr[1]}</span>
              <span className="font-black text-base">:</span>
              <span className="flip-digit">{sStr[0]}</span>
              <span className="flip-digit">{sStr[1]}</span>
            </div>
            <div className="font-mono text-[10px] font-black">
              {activeMode.prefix}
              {activeMode.periodSeq}
            </div>
          </div>
        </div>

        {/* Betting Pad */}
        <div className="relative rounded-2xl bg-white p-3 border border-slate-100 shadow-2xs space-y-3">
          {locked && (
            <div className="absolute inset-0 z-20 rounded-2xl bg-slate-900/80 flex items-center justify-center gap-3">
              <div className="w-20 h-28 rounded-2xl bg-white flex items-center justify-center font-logo text-6xl font-black text-[#ff5442]">
                0
              </div>
              <div className="w-20 h-28 rounded-2xl bg-white flex items-center justify-center font-logo text-6xl font-black text-[#ff5442]">
                {activeMode.remaining}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => openSlip('color', 'Green', '#10b981')}
              className="py-2.5 rounded-xl bg-emerald-500 text-sm font-extrabold text-white"
            >
              Green
            </button>
            <button
              type="button"
              onClick={() => openSlip('color', 'Violet', '#9333ea')}
              className="py-2.5 rounded-xl bg-purple-600 text-sm font-extrabold text-white"
            >
              Violet
            </button>
            <button
              type="button"
              onClick={() => openSlip('color', 'Red', '#ef4444')}
              className="py-2.5 rounded-xl bg-rose-500 text-sm font-extrabold text-white"
            >
              Red
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2.5 p-2.5 rounded-xl bg-[#f7f8ff]">
            {BALL_ITEMS.map((b) => (
              <button
                key={b.num}
                type="button"
                onClick={() => openSlip('number', String(b.num), b.hex)}
                className={`wingo-ball ${b.cls}`}
              >
                <span className="wingo-ball-core">{b.num}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 rounded-full overflow-hidden font-extrabold text-sm">
            <button
              type="button"
              onClick={() => openSlip('size', 'Big', '#f59e0b')}
              className="py-2.5 bg-amber-400 text-white"
            >
              Big
            </button>
            <button
              type="button"
              onClick={() => openSlip('size', 'Small', '#60a5fa')}
              className="py-2.5 bg-sky-400 text-white"
            >
              Small
            </button>
          </div>
        </div>

        {/* History Tabs */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('game')}
            className={`py-2 rounded-xl text-xs ${
              subTab === 'game' ? 'coral-grad font-extrabold text-white' : 'bg-white font-bold text-slate-600'
            }`}
          >
            Game history
          </button>
          <button
            type="button"
            onClick={() => setSubTab('chart')}
            className={`py-2 rounded-xl text-xs ${
              subTab === 'chart' ? 'coral-grad font-extrabold text-white' : 'bg-white font-bold text-slate-600'
            }`}
          >
            Chart
          </button>
          <button
            type="button"
            onClick={() => setSubTab('my')}
            className={`py-2 rounded-xl text-xs ${
              subTab === 'my' ? 'coral-grad font-extrabold text-white' : 'bg-white font-bold text-slate-600'
            }`}
          >
            My history
          </button>
        </div>

        {subTab === 'game' ? (
          <div className="rounded-2xl bg-white border border-slate-100 overflow-hidden">
            <div className="grid grid-cols-4 px-3 py-2.5 coral-grad text-xs font-extrabold text-white">
              <span>Period</span>
              <span className="text-center">Number</span>
              <span className="text-center">Big Small</span>
              <span className="text-right">Color</span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {activeMode.history.slice(0, 10).map((row) => {
                const col = row.colors.includes('Green') ? 'text-emerald-600' : 'text-rose-600';
                return (
                  <div key={row.period} className="grid grid-cols-4 items-center px-3 py-2.5">
                    <span className="font-mono text-[10px] text-slate-600">{row.period}</span>
                    <span className={`text-center font-black text-base tabular-nums ${col}`}>{row.num}</span>
                    <span className="text-center font-bold text-slate-700">{row.size}</span>
                    <span className="flex justify-end gap-1">
                      {row.colors.map((c) => (
                        <span
                          key={c}
                          className={`inline-block w-2.5 h-2.5 rounded-full ${
                            c === 'Green' ? 'bg-emerald-500' : c === 'Red' ? 'bg-rose-500' : 'bg-purple-600'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : subTab === 'chart' ? (
          <div className="space-y-3">
            {/* Statistic Summary Table */}
            <div className="rounded-2xl bg-white border border-slate-100 p-3.5 space-y-3 text-xs shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-900">Statistic (last 100 Periods)</span>
                <span className="text-[10px] text-slate-400 font-bold">WinGo Trend Chart</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="py-1.5 text-left font-bold">Stat / Num</th>
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <th key={n} className="py-1.5 font-bold">
                          <span
                            className={`inline-block w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-black text-white ${
                              n === 0 ? 'bg-purple-600' : n === 5 ? 'bg-purple-500' : n % 2 === 1 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          >
                            {n}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                    <tr>
                      <td className="py-2 text-left font-bold text-slate-500">Missing</td>
                      {[7, 9, 1, 0, 40, 20, 13, 3, 18, 4].map((v, i) => (
                        <td key={i} className="py-2 tabular-nums">{v}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-left font-bold text-slate-500">Avg missing</td>
                      {[9, 8, 7, 11, 13, 6, 10, 4, 13, 5].map((v, i) => (
                        <td key={i} className="py-2 tabular-nums">{v}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-left font-bold text-slate-500">Frequency</td>
                      {[9, 10, 11, 7, 6, 12, 8, 16, 6, 15].map((v, i) => (
                        <td key={i} className="py-2 tabular-nums">{v}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-left font-bold text-slate-500">Max consecutive</td>
                      {[1, 2, 1, 1, 1, 2, 1, 3, 1, 2].map((v, i) => (
                        <td key={i} className="py-2 tabular-nums">{v}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Trend Chart Period Grid with Winning Numbers */}
            <div className="rounded-2xl bg-white border border-slate-100 p-3 space-y-2 text-xs">
              <div className="font-extrabold text-slate-900 pb-1 border-b border-slate-100">Trend History Grid</div>
              <div className="space-y-2">
                {activeMode.history.map((row) => {
                  const isBig = row.num >= 5;
                  return (
                    <div key={row.period} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-b-0">
                      <span className="font-mono text-[10px] text-slate-500">{row.period}</span>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                          const isWinning = n === row.num;
                          const ballBg =
                            n === 0
                              ? 'bg-purple-600 text-white'
                              : n === 5
                              ? 'bg-purple-500 text-white'
                              : n % 2 === 1
                              ? 'bg-emerald-500 text-white'
                              : 'bg-rose-500 text-white';
                          return (
                            <span
                              key={n}
                              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center transition-all ${
                                isWinning ? ballBg + ' shadow-md scale-110 ring-2 ring-offset-1 ring-amber-400' : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {n}
                            </span>
                          );
                        })}
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center text-white ${
                          isBig ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                      >
                        {isBig ? 'B' : 'S'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-100 p-3 text-xs">
            {user.wingoBets.length ? (
              user.wingoBets.slice(0, 10).map((b) => (
                <div key={b.id} className="py-2 flex justify-between border-b border-slate-100 last:border-b-0">
                  <div>
                    <div className="font-extrabold">
                      Select {b.value} ({b.modeLabel})
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{b.period}</div>
                  </div>
                  <div
                    className={`text-right font-black tabular-nums ${
                      b.status === 'Win'
                        ? 'text-emerald-600'
                        : b.status === 'Loss'
                        ? 'text-rose-500'
                        : 'text-amber-500'
                    }`}
                  >
                    {b.status === 'Win' ? `+₹${b.payout}` : `-₹${b.amount}`} ({b.status})
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-center text-slate-400">No bets placed yet</div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Bet Slip Drawer */}
      {slipOpen && !locked && (
        <>
          <div onClick={() => setSlipOpen(false)} className="fixed inset-0 z-40 bg-black/60" />
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-50 rounded-t-3xl bg-white shadow-2xl overflow-hidden">
            <div
              className="betslip-header-chevron pt-3 pb-5 px-5 text-center text-white"
              style={{ backgroundColor: betSlip.colorHex }}
            >
              <div className="text-sm font-extrabold">{activeMode.label}</div>
              <div className="mt-1.5 mx-auto max-w-[260px] py-1 px-4 rounded-lg bg-white text-slate-900 text-xs font-black">
                Select {betSlip.value}
              </div>
            </div>
            <div className="p-4 space-y-3.5 text-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Amount</span>
                <div className="flex gap-1.5">
                  {[10, 100, 500, 1000].map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setBetSlip((s) => ({ ...s, amount: a }))}
                      className={`px-3 py-1 rounded text-xs font-extrabold ${
                        betSlip.amount === a ? 'text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                      style={betSlip.amount === a ? { backgroundColor: betSlip.colorHex } : undefined}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Quantity</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBetSlip((s) => ({ ...s, qty: Math.max(1, s.qty - 1) }))}
                    className="w-7 h-7 rounded bg-slate-200 font-black"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={betSlip.qty}
                    onChange={(e) =>
                      setBetSlip((s) => ({ ...s, qty: Math.max(1, parseInt(e.target.value, 10) || 1) }))
                    }
                    className="w-14 h-7 rounded border border-slate-200 text-center text-xs font-black"
                  />
                  <button
                    type="button"
                    onClick={() => setBetSlip((s) => ({ ...s, qty: s.qty + 1 }))}
                    className="w-7 h-7 rounded bg-slate-200 font-black"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 text-xs font-extrabold">
              <button type="button" onClick={() => setSlipOpen(false)} className="py-3.5 bg-slate-200 text-slate-700">
                Cancel
              </button>
              <button
                type="button"
                disabled={placing}
                onClick={confirmBet}
                className="col-span-2 py-3.5 text-white disabled:opacity-60"
                style={{ backgroundColor: betSlip.colorHex }}
              >
                Total Amount ₹{(betSlip.amount * betSlip.qty).toFixed(2)}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
