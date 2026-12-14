import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import type { AppConfig, DepositRecord, UserProfile, WithdrawRecord } from '../types';

export const SupportModal: React.FC<{ config: AppConfig; onClose: () => void }> = ({ config, onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
    <div className="w-full max-w-[350px] rounded-2xl bg-white text-slate-900 p-5 space-y-3 text-center">
      <div className="flex items-center justify-between">
        <span className="text-base font-black text-[#ff5442]">🎧 Customer Service</span>
        <button type="button" onClick={onClose} className="text-slate-400 font-bold">
          ✕
        </button>
      </div>
      <p className="text-xs text-slate-600 leading-relaxed">{config.supportMsg}</p>
      <div className="p-3 rounded-xl bg-[#f7f8ff] border border-slate-200 font-mono text-sm font-black text-[#ff5442]">
        {config.supportContact}
      </div>
      <button type="button" onClick={onClose} className="btn-coral w-full py-2.5 rounded-full text-xs font-extrabold text-white">
        Close
      </button>
    </div>
  </div>
);

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
    <div className="w-full max-w-[350px] rounded-2xl bg-white text-slate-900 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-black text-[#ff5442]">How To Play WinGo</h3>
        <button type="button" onClick={onClose} className="text-slate-400 font-bold">
          ✕
        </button>
      </div>
      <ul className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
        <li>
          • <b>Green (1, 3, 7, 9):</b> Pays 2x (5 pays 1.5x).
        </li>
        <li>
          • <b>Red (2, 4, 6, 8):</b> Pays 2x (0 pays 1.5x).
        </li>
        <li>
          • <b>Violet (0, 5):</b> Pays 4.5x.
        </li>
        <li>
          • <b>Exact Number (0–9):</b> Pays 9x.
        </li>
        <li>
          • <b>Big (5–9) / Small (0–4):</b> Pays 2x.
        </li>
      </ul>
      <button type="button" onClick={onClose} className="btn-coral w-full py-2.5 rounded-full text-xs font-extrabold text-white">
        Got It
      </button>
    </div>
  </div>
);

export const HistoryModal: React.FC<{
  type: 'game' | 'tx' | 'deposit' | 'withdraw';
  user: UserProfile;
  deposits: DepositRecord[];
  withdraws: WithdrawRecord[];
  onClose: () => void;
  notify?: (msg: string, style?: 'info' | 'win' | 'err') => void;
  onFillPendingOrder?: (orderNo: string, amount: number) => void;
  onCancelPendingOrder?: (orderNo: string) => void;
}> = ({ type, user, deposits, withdraws, onClose, notify, onFillPendingOrder, onCancelPendingOrder }) => {
  const [activeView, setActiveView] = useState<'deposit' | 'withdraw' | 'tx' | 'game'>(
    type === 'deposit' ? 'deposit' : type === 'withdraw' ? 'withdraw' : type === 'tx' ? 'tx' : 'game',
  );
  const [statusFilter, setStatusFilter] = useState('All');
  const [channelFilter, setChannelFilter] = useState('All');

  const copyText = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    notify?.('Copied to clipboard!', 'win');
  };

  const filteredDeposits = deposits.filter((d) => {
    if (statusFilter !== 'All' && d.status !== statusFilter) return false;
    if (channelFilter !== 'All' && d.method !== channelFilter) return false;
    return true;
  });

  const filteredWithdraws = withdraws.filter((w) => {
    if (statusFilter !== 'All' && w.status !== statusFilter) return false;
    if (channelFilter !== 'All' && w.channel !== channelFilter) return false;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-[420px] rounded-3xl bg-[#f7f8ff] text-slate-900 overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="coral-grad text-white px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-xl font-bold active:bg-white/15"
            >
              ‹
            </button>
            <h2 className="text-base font-extrabold tracking-wide">
              {activeView === 'deposit' ? 'Deposit history' : activeView === 'withdraw' ? 'Withdrawal history' : 'Transaction & Game History'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-full bg-white/20 text-white text-xs font-black">
            ✕
          </button>
        </div>

        {/* View Selector Tabs */}
        <div className="grid grid-cols-2 bg-white border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveView('deposit')}
            className={`py-3 text-xs font-black transition-all ${
              activeView === 'deposit' ? 'text-[#ff5442] border-b-2 border-[#ff5442] bg-rose-50/40' : 'text-slate-500'
            }`}
          >
            📥 Deposit History
          </button>
          <button
            type="button"
            onClick={() => setActiveView('withdraw')}
            className={`py-3 text-xs font-black transition-all ${
              activeView === 'withdraw' ? 'text-[#ff5442] border-b-2 border-[#ff5442] bg-rose-50/40' : 'text-slate-500'
            }`}
          >
            📤 Withdrawal History
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-3 bg-white border-b border-slate-100 flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending / To Be Paid</option>
            <option value="Approved">Approved</option>
            <option value="Success">Success</option>
            <option value="Rejected">Rejected</option>
            <option value="Failed">Failed</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="flex-1 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
          >
            <option value="All">All Channels</option>
            {activeView === 'deposit' ? (
              <>
                <option value="UPI-QR">UPI-QR</option>
                <option value="ArUpi Pay">ArUpi Pay</option>
                <option value="UPI x QR">UPI x QR</option>
              </>
            ) : (
              <>
                <option value="BANK">BANK CARD</option>
                <option value="UPI">UPI</option>
              </>
            )}
          </select>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {activeView === 'deposit' ? (
            filteredDeposits.length ? (
              filteredDeposits.map((d) => (
                <div
                  key={d.id}
                  onClick={() => {
                    if (d.status === 'Pending') {
                      onFillPendingOrder?.(d.id, d.amount);
                    }
                  }}
                  className={`bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5 ${d.status === 'Pending' ? 'cursor-pointer hover:border-[#ff5442] transition-all' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-black">
                      Deposit
                    </span>
                    <span
                      className={`text-xs font-black ${
                        d.status === 'Approved'
                          ? 'text-emerald-600'
                          : d.status === 'Rejected'
                          ? 'text-rose-600'
                          : 'text-amber-500'
                      }`}
                    >
                      {d.status === 'Pending' ? 'To Be Paid (Tap to Fill UTR)' : d.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-semibold">Order amount</span>
                      <span className="text-sm font-black text-amber-600 tabular-nums">₹{Number(d.amount).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-semibold">Type</span>
                      <span className="font-bold text-slate-800">{d.method}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-semibold">Time</span>
                      <span className="font-bold text-slate-700">{d.time}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <span className="text-slate-400 font-semibold">Order number</span>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-600">
                        <span className="truncate max-w-[170px]">{d.id}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyText(d.id);
                          }}
                          className="text-[#ff5442] hover:bg-rose-50 p-1 rounded"
                          title="Copy order number"
                        >
                          ❐
                        </button>
                      </div>
                    </div>

                    {d.status === 'Pending' && (
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFillPendingOrder?.(d.id, d.amount);
                          }}
                          className="py-2 rounded-xl bg-[#ff5442] text-white text-xs font-black"
                        >
                          Fill UTR / Pay
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCancelPendingOrder?.(d.id);
                          }}
                          className="py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-black"
                        >
                          Cancel Order
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-16 text-center space-y-3">
                <div className="w-16 h-16 mx-auto rounded-full bg-slate-200 flex items-center justify-center text-3xl">
                  📄
                </div>
                <div className="text-xs font-bold text-slate-400">No data</div>
              </div>
            )
          ) : filteredWithdraws.length ? (
            filteredWithdraws.map((w) => (
              <div key={w.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-black">
                    Withdrawal
                  </span>
                  <span
                    className={`text-xs font-black ${
                      w.status === 'Success' || w.status === 'Approved'
                        ? 'text-emerald-600'
                        : w.status === 'Rejected'
                        ? 'text-rose-600'
                        : 'text-amber-500'
                    }`}
                  >
                    {w.status}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Order amount</span>
                    <span className="text-sm font-black text-amber-600 tabular-nums">₹{Number(w.amount).toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Channel</span>
                    <span className="font-bold text-slate-800">{w.bank?.bankName || w.channel}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Time</span>
                    <span className="font-bold text-slate-700">{w.time}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="text-slate-400 font-semibold">Order number</span>
                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-600">
                      <span className="truncate max-w-[170px]">{w.id}</span>
                      <button
                        type="button"
                        onClick={() => copyText(w.id)}
                        className="text-[#ff5442] hover:bg-rose-50 p-1 rounded"
                        title="Copy order number"
                      >
                        ❐
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-full bg-slate-200 flex items-center justify-center text-3xl">
                📄
              </div>
              <div className="text-xs font-bold text-slate-400">No data</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const DailySpinModal: React.FC<{
  user: UserProfile;
  config: AppConfig;
  onUserUpdated: (user: UserProfile) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
  onConfetti: () => void;
}> = ({ user, config, onUserUpdated, onClose, notify, playTone, onConfetti }) => {
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [records, setRecords] = useState<any[]>([]);

  useEffect(() => {
    api.getSpinRecords().then((res) => setRecords(res.records || [])).catch(() => {});
  }, []);

  const handleSpin = async () => {
    if (config.spinLocked) {
      notify('Lucky Spin is currently locked by Admin!', 'err');
      return;
    }
    if (spinning) return;
    setSpinning(true);
    try {
      const res = await api.spinWheel();
      setRot((r) => r + 1440 + Math.floor(Math.random() * 360));
      setTimeout(() => {
        onUserUpdated(res.user);
        if (res.records) setRecords(res.records);
        playTone('win');
        onConfetti();
        notify(`Lucky Spin Won +₹${res.won}! Added to Wallet`, 'win');
        setSpinning(false);
      }, 2000);
    } catch (err: any) {
      notify(err.message, 'err');
      setSpinning(false);
    }
  };

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const canSpin = now - (user.lastSpinTime || 0) >= dayMs;
  const hoursLeft = Math.ceil((dayMs - (now - (user.lastSpinTime || 0))) / (60 * 60 * 1000));

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-[380px] rounded-3xl bg-gradient-to-b from-[#e11d48] via-[#dc2626] to-[#991b1b] text-white p-5 space-y-4 shadow-2xl border border-red-500/40 relative">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center text-white font-bold">
            ‹
          </button>
          <h3 className="text-base font-black tracking-wide text-amber-200">Daily Lucky Spin</h3>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setHelpOpen(true)} className="w-7 h-7 rounded-full bg-black/30 flex items-center justify-center text-xs font-bold text-amber-300">
              ?
            </button>
            <button type="button" onClick={() => setHistoryOpen(true)} className="w-7 h-7 rounded-full bg-black/30 flex items-center justify-center text-xs font-bold text-amber-300">
              📋
            </button>
          </div>
        </div>

        {/* Status / Main Wallet */}
        <div className="text-center space-y-1 bg-black/20 p-3 rounded-2xl border border-white/10">
          <div className="text-[11px] text-red-200 font-semibold">Wallet Balance</div>
          <div className="text-2xl font-black text-amber-300 tabular-nums">₹{user.coins.toFixed(2)}</div>
        </div>

        {config.spinLocked && (
          <div className="p-3 rounded-2xl bg-rose-600/95 border border-rose-400 text-center text-xs font-black text-white shadow animate-pulse">
            🔒 LUCKY SPIN IS LOCKED BY ADMIN
          </div>
        )}

        {/* Wheel Graphic */}
        <div className="relative w-56 h-56 mx-auto flex items-center justify-center my-2">
          <div className="absolute -top-3 z-20 text-2xl text-amber-300 drop-shadow">▼</div>
          <div
            className="w-52 h-52 rounded-full border-4 border-amber-300 shadow-2xl flex items-center justify-center transition-transform duration-[2000ms] ease-out relative overflow-hidden"
            style={{
              transform: `rotate(${rot}deg)`,
              background:
                'conic-gradient(#ef4444 0deg 51.4deg, #f59e0b 51.4deg 102.8deg, #10b981 102.8deg 154.2deg, #3b82f6 154.2deg 205.6deg, #a855f7 205.6deg 257deg, #ec4899 257deg 308.4deg, #06b6d4 308.4deg 360deg)',
            }}
          >
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs font-black text-white">
              <span className="absolute top-3 text-[11px] drop-shadow">₹5</span>
              <span className="absolute top-10 right-4 text-[11px] drop-shadow">₹10</span>
              <span className="absolute bottom-10 right-6 text-[11px] drop-shadow">₹100</span>
              <span className="absolute bottom-3 text-[11px] drop-shadow">₹250</span>
              <span className="absolute bottom-10 left-6 text-[11px] drop-shadow">₹500</span>
              <span className="absolute top-10 left-4 text-[11px] drop-shadow">₹12</span>
              <span className="absolute top-16 left-12 text-[10px] drop-shadow">₹7</span>
            </div>
            {config.spinLocked && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-rose-400 font-black text-sm z-20">
                <span className="text-2xl">🔒</span>
                <span>LOCKED</span>
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={spinning || !canSpin || config.spinLocked}
            onClick={handleSpin}
            className="absolute z-10 w-16 h-16 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 border-2 border-white shadow-xl flex flex-col items-center justify-center text-slate-950 font-black cursor-pointer hover:scale-105 transition-transform disabled:opacity-50"
          >
            <span className="text-[10px] uppercase leading-none">X1</span>
            <span className="text-[9px] font-extrabold leading-none mt-0.5">SPIN</span>
          </button>
        </div>

        {/* Spin Button */}
        <div className="space-y-1.5 text-center">
          <button
            type="button"
            onClick={handleSpin}
            disabled={spinning || !canSpin || config.spinLocked}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 text-slate-950 text-sm font-black shadow-xl hover:brightness-110 tracking-wide uppercase disabled:opacity-60"
          >
            {config.spinLocked ? 'LOCKED BY ADMIN 🔒' : canSpin ? 'SPIN NOW (FREE 24H)' : `NEXT SPIN IN ${hoursLeft}H`}
          </button>
          <div className="text-xs text-amber-200 font-bold">
            Win up to ₹500 directly added to wallet! (1 spin / 24h)
          </div>
        </div>

        {/* Record Ticker Preview */}
        {records.length > 0 && (
          <div className="bg-black/30 rounded-xl p-2.5 space-y-1.5 text-xs">
            <div className="text-[10px] text-amber-300 font-bold">Recent Spin Winners</div>
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <img src={records[0].avatar} alt="" className="w-6 h-6 rounded-full bg-slate-700 object-cover" />
                <span className="font-semibold text-slate-200">{records[0].name}</span>
              </div>
              <span className="text-amber-300 font-black tabular-nums">+₹{records[0].amount}</span>
            </div>
          </div>
        )}
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-[320px] rounded-3xl bg-white text-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-red-600">Daily Spin Rules</h4>
              <button type="button" onClick={() => setHelpOpen(false)} className="text-slate-400 font-bold">✕</button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              1. You can spin the lucky wheel once every 24 hours.<br />
              2. All bonus winnings are credited directly to your main wallet coins.<br />
              3. Prizes include ₹5, ₹10, ₹12, ₹7, ₹100, ₹250, and ₹500!
            </p>
            <button type="button" onClick={() => setHelpOpen(false)} className="w-full py-2.5 rounded-full bg-red-600 text-white text-xs font-bold">
              Got It
            </button>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-[340px] rounded-3xl bg-white text-slate-900 p-5 space-y-3 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-red-600">Spin Records History</h4>
              <button type="button" onClick={() => setHistoryOpen(false)} className="text-slate-400 font-bold">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 text-xs">
              {records.map((r, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <img src={r.avatar} alt="" className="w-7 h-7 rounded-full object-cover bg-slate-200" />
                    <div>
                      <div className="font-black text-slate-800">{r.name}</div>
                      <div className="text-[10px] text-slate-400">{r.time}</div>
                    </div>
                  </div>
                  <span className="font-black text-emerald-600 tabular-nums">+₹{r.amount}</span>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setHistoryOpen(false)} className="w-full py-2.5 rounded-full bg-slate-800 text-white text-xs font-bold">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const SafeModal: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}> = ({ user, onUserUpdated, onClose, notify }) => {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const handleTransfer = async (dir: 'in' | 'out') => {
    const val = Number(amount || 0);
    if (val <= 0) {
      notify('Enter valid amount', 'err');
      return;
    }
    setBusy(true);
    try {
      const res = await api.transferSafe(dir, val);
      onUserUpdated(res.user);
      setAmount('');
      notify('Safe transfer completed!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-[340px] rounded-2xl bg-white text-slate-900 p-5 space-y-3 text-center">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-amber-500">🔐 Safe Vault (0.1%/min)</h3>
          <button type="button" onClick={onClose} className="text-slate-400 font-bold">
            ✕
          </button>
        </div>
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
          <div className="text-xs text-slate-500">Safe Balance</div>
          <div className="text-2xl font-black text-amber-600 tabular-nums">₹{user.safeCoins.toFixed(2)}</div>
        </div>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Enter amount"
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-extrabold"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleTransfer('in')}
            className="btn-coral py-2.5 rounded-full text-xs font-extrabold text-white"
          >
            Transfer In
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleTransfer('out')}
            className="py-2.5 rounded-full bg-slate-800 text-xs font-extrabold text-white"
          >
            Transfer Out
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminPinModal: React.FC<{
  onUnlocked: (token: string) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}> = ({ onUnlocked, onClose, notify }) => {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const verify = async () => {
    if (busy) return;
    const trimmed = pin.trim();
    if (!trimmed) {
      setErrorMsg('Please enter Admin PIN (1234)');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await api.adminAuth(trimmed);
      onUnlocked(res.token);
    } catch (err: any) {
      const msg = err.message || 'Invalid Admin PIN! Use 1234';
      setErrorMsg(msg);
      notify(msg, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[330px] rounded-3xl bg-[#11131a] border border-amber-400/30 p-6 text-center space-y-4 text-white shadow-2xl">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-2xl">
          🛡️
        </div>
        <div>
          <div className="font-logo text-lg font-black text-amber-400">Admin Security Gate</div>
          <p className="text-xs text-slate-400 mt-0.5">
            Enter Master PIN (<b className="text-white">1234</b>)
          </p>
        </div>
        <input
          type="password"
          maxLength={16}
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && verify()}
          placeholder="1234"
          className="w-full rounded-2xl bg-[#090a0f] border border-white/15 px-4 py-3.5 text-center font-logo text-xl font-black tracking-[0.35em] text-white focus:border-amber-400 focus:outline-none"
        />
        {errorMsg && <div className="text-xs font-bold text-rose-400">{errorMsg}</div>}
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onClose} className="py-3 rounded-xl bg-white/10 text-xs font-extrabold text-slate-300">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={verify}
            className="py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black shadow-lg disabled:opacity-60"
          >
            {busy ? 'Checking...' : 'Unlock Panel'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const WingoResultModal: React.FC<{
  data: {
    type: 'win' | 'loss';
    amount: number;
    winNum: number;
    winSize: string;
    winColors: string[];
    period: string;
    modeLabel: string;
  };
  onClose: () => void;
}> = ({ data, onClose }) => {
  const [autoClose, setAutoClose] = useState(true);

  useEffect(() => {
    if (!autoClose) return;
    const timer = window.setTimeout(() => {
      onClose();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [autoClose, onClose]);

  const isWin = data.type === 'win';
  const colorName = data.winColors.includes('Green') ? 'Green' : data.winColors.includes('Red') ? 'Red' : 'Violet';
  const colorBg = colorName === 'Green' ? 'bg-emerald-500' : colorName === 'Red' ? 'bg-rose-500' : 'bg-purple-600';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className={`w-full max-w-[340px] rounded-3xl ${isWin ? 'coral-grad' : 'bg-slate-900'} text-white p-6 text-center space-y-4 shadow-2xl relative`}>
        <div className="w-16 h-16 mx-auto rounded-full bg-white/20 border-2 border-white flex items-center justify-center text-3xl shadow-lg">
          {isWin ? '🏆' : '😢'}
        </div>

        <div>
          <h3 className="text-xl font-black uppercase tracking-wider">
            {isWin ? 'Congratulations' : 'Sorry, You Lost'}
          </h3>
          <p className="text-xs text-white/80 mt-1">
            {isWin ? 'Winning Bonus Credited' : 'Better luck next time'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 text-slate-900 space-y-3 shadow-inner">
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs font-bold text-slate-500">Lottery results</span>
            <span className={`px-2.5 py-0.5 rounded-full text-white text-[11px] font-black ${colorBg}`}>
              {colorName}
            </span>
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-black inline-flex items-center justify-center">
              {data.winNum}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
              {data.winSize}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs text-slate-400 font-bold">{isWin ? 'Bonus' : 'Loss Amount'}</div>
            <div className={`text-2xl font-black tabular-nums ${isWin ? 'text-emerald-600' : 'text-rose-600'}`}>
              {isWin ? `+₹${data.amount.toFixed(2)}` : `-₹${data.amount.toFixed(2)}`}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 font-mono">
              Period: {data.modeLabel} {data.period}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs font-bold text-white/90">
          <input
            type="checkbox"
            id="autoCloseCheck"
            checked={autoClose}
            onChange={(e) => setAutoClose(e.target.checked)}
            className="rounded accent-emerald-500 w-4 h-4 cursor-pointer"
          />
          <label htmlFor="autoCloseCheck" className="cursor-pointer">3 seconds auto close</label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/20 border-2 border-white text-white text-sm font-black mx-auto flex items-center justify-center shadow-lg hover:bg-white/30"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

export const GiftRedeemModal: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
  onConfetti: () => void;
}> = ({ user, onUserUpdated, onClose, notify, playTone, onConfetti }) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      notify('Please enter a gift redemption code', 'err');
      return;
    }
    setLoading(true);
    try {
      const res = await api.redeemGift(code);
      onUserUpdated(res.user);
      playTone('win');
      onConfetti();
      notify(res.message, 'win');
      onClose();
    } catch (err: any) {
      notify(err.message, 'err');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] rounded-3xl bg-white text-slate-900 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎁</span>
            <h3 className="text-base font-black text-[#ff5442]">Gift Redemption Code</h3>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold">
            ✕
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Enter your official gift code below to claim instant bonus cash directly to your wallet!
        </p>

        <form onSubmit={handleRedeem} className="space-y-3">
          <div>
            <label className="block text-[11px] font-extrabold text-slate-700 uppercase mb-1">Gift Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Enter gift code"
              className="w-full rounded-xl bg-slate-100 border border-slate-200 px-3.5 py-3 text-sm font-black text-slate-900 uppercase tracking-wider focus:outline-none focus:border-[#ff5442]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !code.trim()}
            className="btn-coral w-full py-3.5 rounded-full text-sm font-extrabold text-white shadow-lg disabled:opacity-50"
          >
            {loading ? 'Redeeming...' : 'Claim Gift Reward'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const PendingOrderModal: React.FC<{
  orderNo: string;
  amount: number;
  onContinue: () => void;
  onFillUtr: () => void;
  onCancelOrder: () => void;
  notify?: (msg: string, style?: 'info' | 'win' | 'err') => void;
}> = ({ orderNo, amount, onContinue, onFillUtr, onCancelOrder, notify }) => {
  const [timeLeft, setTimeLeft] = useState(900); // 15 mins countdown
  useEffect(() => {
    const t = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] rounded-3xl bg-white text-slate-900 overflow-hidden shadow-2xl animate-fade-in text-center">
        {/* Red header banner */}
        <div className="bg-[#ff3b30] text-white py-3.5 px-4 font-black text-base tracking-wide shadow">
          Order not completed
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <div className="text-[11px] text-slate-400 font-bold">Order number:</div>
            <div className="flex items-center justify-center gap-1.5 font-mono text-xs font-black text-slate-800 bg-slate-100 py-1.5 px-3 rounded-xl border border-slate-200">
              <span className="truncate">{orderNo}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(orderNo);
                  notify?.('Order number copied!', 'win');
                }}
                className="text-[#ff5442] hover:scale-110 font-bold text-xs shrink-0"
              >
                📋
              </button>
            </div>
          </div>

          <p className="text-xs font-bold text-slate-700 leading-relaxed px-2">
            You still have an order that has not been completed, Please complete it first!
          </p>

          <div className="space-y-1">
            <div className="text-[11px] text-slate-400 font-bold">Deposit amount:</div>
            <div className="text-2xl font-black text-[#ff5442] tabular-nums">₹{amount.toFixed(2)}</div>
          </div>

          <div className="font-mono text-sm font-black text-amber-600 tabular-nums">
            {formatTimer(timeLeft)}
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3 rounded-full bg-gradient-to-r from-rose-500 to-[#ff5442] text-white text-xs font-black shadow-lg hover:opacity-95 transition-all flex flex-col items-center justify-center"
            >
              <span className="text-sm">Continue to Purchase</span>
              <span className="text-[10px] font-normal text-white/90">I want to continue to complete this purchase</span>
            </button>

            <button
              type="button"
              onClick={onFillUtr}
              className="w-full py-3 rounded-full bg-white border-2 border-[#ff5442] text-[#ff5442] text-xs font-black shadow-sm hover:bg-rose-50 transition-all flex flex-col items-center justify-center"
            >
              <span className="text-sm">Fill in UTR</span>
              <span className="text-[10px] font-normal text-slate-600">I have transferred money to this order</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-500 pt-1">
            I want to cancel this order. Click{' '}
            <button
              type="button"
              onClick={onCancelOrder}
              className="text-[#ff5442] font-black underline hover:text-rose-600"
            >
              Cancel order
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DepositProcessingModal: React.FC<{
  deposit: DepositRecord;
  onClose?: () => void;
  notify?: (msg: string, style?: 'info' | 'win' | 'err') => void;
}> = ({ deposit, onClose, notify }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] rounded-3xl bg-white text-slate-900 p-6 space-y-4 shadow-2xl text-center animate-fade-in">
        <div className="relative w-20 h-20 mx-auto">
          <div className="absolute inset-0 rounded-full border-4 border-rose-200 animate-ping"></div>
          <div className="absolute inset-0 rounded-full border-4 border-t-[#ff5442] border-r-transparent border-b-transparent border-l-transparent animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center text-2xl">
            ⏳
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900">Deposit Processing</h3>
          <p className="text-xs text-slate-500">
            Your payment & UTR have been submitted. Waiting for Admin verification and approval...
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-[#f7f8ff] border border-slate-200 text-xs space-y-1.5 text-left font-mono">
          <div className="flex justify-between">
            <span className="text-slate-400">Order ID:</span>
            <span className="font-bold text-slate-800">{deposit.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Amount:</span>
            <span className="font-bold text-amber-600">₹{Number(deposit.amount).toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">UTR:</span>
            <span className="font-bold text-emerald-600">{deposit.utr}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Status:</span>
            <span className="font-bold text-amber-500 animate-pulse">Pending Admin Approval</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-400">
          Please keep this screen open or check your deposit history. Once approved by admin, funds will be added instantly.
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-full bg-slate-200 text-slate-700 text-xs font-black"
          >
            Minimize / Hide (Keep Processing)
          </button>
        )}
      </div>
    </div>
  );
};

export const WingoWinModal: React.FC<{
  won: number;
  winNum: number;
  winSize: string;
  winColors: string[];
  period: string;
  modeLabel: string;
  onClose: () => void;
}> = ({ won, winNum, winSize, winColors, period, modeLabel, onClose }) => {
  const [autoClose, setAutoClose] = useState(true);

  useEffect(() => {
    if (!autoClose) return;
    const t = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearInterval(t);
  }, [autoClose, onClose]);

  const colorBg = winColors.includes('Green') ? 'bg-emerald-500' : winColors.includes('Violet') ? 'bg-purple-600' : 'bg-rose-500';
  const sizeBg = winSize === 'Big' ? 'bg-amber-500' : 'bg-sky-500';

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="relative w-full max-w-[340px] coral-grad rounded-3xl p-6 text-center text-white shadow-2xl border border-white/20">
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <span className="text-3xl">🕊️</span>
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-200 border-4 border-white shadow-lg flex items-center justify-center text-2xl mx-1">
              🚀
            </div>
            <span className="text-3xl">🕊️</span>
          </div>
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white font-black text-xs uppercase px-6 py-1 rounded-full shadow-md border border-white/40 tracking-wider -mt-2">
            Congratulations
          </div>
        </div>

        <div className="mt-8 space-y-4">
          <div className="text-2xl font-black tracking-tight">Congratulations</div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold text-white/80 uppercase tracking-wider">Lottery results</div>
            <div className="flex items-center justify-center gap-2">
              {winColors.map((c) => (
                <span key={c} className={`px-3 py-1 rounded-full text-xs font-black text-white shadow ${c === 'Green' ? 'bg-emerald-500' : c === 'Violet' ? 'bg-purple-600' : 'bg-rose-500'}`}>
                  {c}
                </span>
              ))}
              <span className={`w-8 h-8 rounded-full text-xs font-black text-white flex items-center justify-center shadow ${colorBg}`}>
                {winNum}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-black text-white shadow ${sizeBg}`}>
                {winSize}
              </span>
            </div>
          </div>

          <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-xl space-y-1 relative overflow-hidden">
            <div className="text-[11px] font-extrabold text-[#ff5442] uppercase tracking-wide">Bonus</div>
            <div className="text-3xl font-black text-[#ff5442] tabular-nums">
              ₹{won.toFixed(2)}
            </div>
            <div className="text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100">
              Period {modeLabel} <br />
              <span className="font-mono">{period}</span>
            </div>
          </div>

          <label className="flex items-center justify-center gap-2 text-xs font-bold text-white/90 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={autoClose}
              onChange={(e) => setAutoClose(e.target.checked)}
              className="accent-white rounded w-4 h-4"
            />
            <span>3 seconds auto close</span>
          </label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white font-black text-lg mx-auto flex items-center justify-center shadow-lg border border-white/40"
        >
          ✕
        </button>
      </div>
    </div>
  );
};



