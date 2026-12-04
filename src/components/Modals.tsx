import React, { useState } from 'react';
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
}> = ({ type, user, deposits, withdraws, onClose, notify }) => {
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
                <div key={d.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5">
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
                      {d.status === 'Pending' ? 'To Be Paid' : d.status}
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
                          onClick={() => copyText(d.id)}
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

export const SpinModal: React.FC<{
  onUserUpdated: (user: UserProfile) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
  onConfetti: () => void;
}> = ({ onUserUpdated, onClose, notify, playTone, onConfetti }) => {
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const handleSpin = async () => {
    if (spinning) return;
    setSpinning(true);
    try {
      const res = await api.spinWheel();
      setRot((r) => r + 1440 + Math.floor(Math.random() * 360));
      setTimeout(() => {
        onUserUpdated(res.user);
        playTone('win');
        onConfetti();
        notify(`Lucky Wheel Won +₹${res.won}!`, 'win');
        setSpinning(false);
      }, 2050);
    } catch (err: any) {
      notify(err.message, 'err');
      setSpinning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-[340px] rounded-2xl bg-white text-slate-900 p-5 text-center space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-[#ff5442]">🎡 Lucky Bonus Wheel</h3>
          <button type="button" onClick={onClose} className="text-slate-400 font-bold">
            ✕
          </button>
        </div>
        <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
          <div className="absolute -top-2 z-10 text-xl text-[#ff5442]">▼</div>
          <div
            className="w-40 h-40 rounded-full border-4 border-amber-400 shadow-xl flex items-center justify-center transition-transform duration-[2000ms] ease-out"
            style={{
              transform: `rotate(${rot}deg)`,
              background:
                'conic-gradient(#ef4444 0deg 60deg, #f59e0b 60deg 120deg, #10b981 120deg 180deg, #3b82f6 180deg 240deg, #a855f7 240deg 300deg, #ec4899 300deg 360deg)',
            }}
          >
            <div className="w-11 h-11 rounded-full bg-white border-2 border-amber-400 flex items-center justify-center text-xs font-black text-[#ff5442]">
              SPIN
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={spinning}
          onClick={handleSpin}
          className="btn-coral w-full py-3 rounded-full text-sm font-extrabold text-white disabled:opacity-60"
        >
          SPIN NOW (FREE)
        </button>
      </div>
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
