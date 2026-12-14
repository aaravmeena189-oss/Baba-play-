import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { DEFAULT_QR_SVG } from '../utils/audio';
import type { AppConfig, UserProfile } from '../types';

const DEPOSIT_METHODS = [
  { id: 'UPI-QR', icon: '📱', label: 'UPI-QR' },
  { id: 'UPI x QR', icon: '📲', label: 'UPI x QR' },
  { id: 'E-Wallet', icon: '👛', label: 'E-Wallet' },
  { id: 'Paytm x QR', icon: '💠', label: 'Paytm x QR' },
  { id: 'USDT-TRC20', icon: '₮', label: 'USDT-TRC20' },
  { id: 'ARPay', icon: '🅰️', label: 'ARPay' },
];

const PRESET_AMOUNTS = [
  { val: 100, label: '₹ 100' },
  { val: 500, label: '₹ 500' },
  { val: 1000, label: '₹ 1K' },
  { val: 5000, label: '₹ 5K' },
  { val: 10000, label: '₹ 10K' },
  { val: 50000, label: '₹ 50K' },
];

interface DepositScreenProps {
  user: UserProfile;
  config: AppConfig;
  onBack: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenHistory: () => void;
  onRefreshWallet: () => Promise<void>;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
}

export const DepositScreen: React.FC<DepositScreenProps> = ({
  user,
  config,
  onBack,
  onUserUpdated,
  onOpenHistory,
  onRefreshWallet,
  notify,
  playTone,
}) => {
  const [method, setMethod] = useState('UPI-QR');
  const [amount, setAmount] = useState('500');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [utr, setUtr] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(900);

  useEffect(() => {
    if (!qrModalOpen) {
      setTimeLeft(900);
      return;
    }
    const t = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [qrModalOpen]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const openPaymentApp = (app: 'paytm' | 'phonepe') => {
    const val = Number(amount || 500);
    const upi = config.upiId || 'babaplay@upi';
    playTone('hop');
    notify(`Opening ${app === 'paytm' ? 'Paytm' : 'PhonePe'} App...`, 'info');
    const upiLink = `upi://pay?pa=${encodeURIComponent(upi)}&pn=BabaPlay&am=${val}&cu=INR`;
    if (app === 'paytm') {
      window.location.href = `paytm://pay?pa=${encodeURIComponent(upi)}&am=${val}`;
      setTimeout(() => {
        window.open(upiLink, '_blank');
      }, 400);
    } else {
      window.location.href = `phonepe://pay?pa=${encodeURIComponent(upi)}&am=${val}`;
      setTimeout(() => {
        window.open(upiLink, '_blank');
      }, 400);
    }
  };

  const openCheckout = () => {
    const val = Number(amount || 0);
    if (val < 100) {
      notify('Minimum deposit amount is ₹100', 'err');
      return;
    }
    setUtr('');
    setQrModalOpen(true);
  };

  const handleSubmitUtr = async () => {
    const val = Number(amount || 0);
    if (!/^[A-Za-z0-9]{6,20}$/.test(utr.trim())) {
      notify('Please enter a valid UTR / Reference number (6+ chars)', 'err');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitDeposit({ method, amount: val, utr: utr.trim() });
      onUserUpdated(res.user);
      setQrModalOpen(false);
      playTone('safe');
      notify('UTR Submitted! Waiting for Admin Approval.', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] pb-24">
      <div className="px-3.5 py-3 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
        <button type="button" onClick={onBack} className="text-xl font-black text-slate-700 px-2">
          ‹
        </button>
        <span className="text-base font-extrabold text-slate-900">Deposit</span>
        <button type="button" onClick={onOpenHistory} className="text-xs font-bold text-slate-600">
          Deposit history
        </button>
      </div>

      <div className="p-3.5 space-y-3.5">
        <div className="coral-grad rounded-2xl p-4 text-white shadow-md">
          <div className="text-xs font-bold text-white/90">👛 Balance</div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xl font-black tabular-nums">₹{user.coins.toFixed(2)}</span>
            <button
              type="button"
              onClick={async () => {
                setSpinning(true);
                await onRefreshWallet();
                setTimeout(() => setSpinning(false), 350);
              }}
              className="text-white/90 text-base transition-transform duration-300"
              style={{ transform: spinning ? 'rotate(360deg)' : 'rotate(0deg)' }}
            >
              ↻
            </button>
          </div>
          <div className="text-right text-xs tracking-widest text-white/70 mt-3">**** &nbsp; ****</div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {DEPOSIT_METHODS.map((m) => {
            const active = m.id === method;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={`rounded-xl p-2.5 flex flex-col items-center justify-center gap-1 ${
                  active
                    ? 'coral-grad text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-100'
                }`}
              >
                <span className="text-xl">{m.icon}</span>
                <span className={`text-[11px] ${active ? 'font-extrabold' : 'font-bold'}`}>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl p-3 border border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl coral-grad text-white flex items-center justify-center text-base">✨</span>
            <div>
              <div className="text-[10px] text-slate-400 font-bold">Deposit channel</div>
              <div className="text-xs font-extrabold text-slate-900">Smart pick</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-rose-50 text-[#ff5442] text-[10px] font-extrabold">
            ✓ Auto-assigned
          </span>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-slate-100 space-y-3">
          <div className="text-sm font-extrabold text-slate-900">💰 Deposit amount</div>
          <div className="grid grid-cols-3 gap-2 text-xs font-extrabold">
            {PRESET_AMOUNTS.map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => setAmount(String(p.val))}
                className="py-2 rounded-lg border border-slate-200 text-[#ff5442]"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-full bg-[#f7f8ff] border border-slate-200 px-3.5 py-2.5">
            <span className="text-base font-black text-[#ff5442] pr-2">₹</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Please enter the amount"
              className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-slate-200 p-3 flex items-center justify-between z-30">
        <div className="text-[11px]">
          <div className="text-slate-500">
            Recharge Method · <b className="text-slate-900">{method}</b>
          </div>
          <div className="text-[#ff5442] font-bold">Channel · Smart pick</div>
        </div>
        <button type="button" onClick={openCheckout} className="btn-coral px-8 py-2.5 rounded-full text-sm font-extrabold text-white">
          Deposit
        </button>
      </div>

      {/* ArUpiPay QR Checkout Modal matching reference */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 overflow-y-auto">
          <div className="w-full max-w-[390px] rounded-3xl bg-[#fdfcfb] text-slate-900 p-4 space-y-3.5 shadow-2xl my-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setQrModalOpen(false)} className="text-xl font-black text-slate-700">
                  ‹
                </button>
                <span className="text-sm font-black text-slate-900">ArUpiPay</span>
              </div>
              <button
                type="button"
                onClick={() => notify('Contacting Customer Support...', 'info')}
                className="px-3 py-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold shadow"
              >
                Customer Service
              </button>
            </div>

            {/* Amount & Timer Card */}
            <div className="bg-white rounded-2xl p-3.5 border border-amber-200/50 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xl font-black text-slate-900 tabular-nums">₹{Number(amount || 0).toFixed(2)}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(String(amount || 0));
                    notify(`Copied amount: ₹${amount}`, 'win');
                  }}
                  className="text-slate-400 hover:text-slate-600 text-xs"
                >
                  📋
                </button>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 text-[#ff5442] font-black text-sm tracking-wider tabular-nums">
                <span>⏱️</span>
                <span>{formatTimer(timeLeft)}</span>
              </div>
            </div>

            {/* Choose a payment method to pay */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#ff5442]"></span>
                <span>Choose a payment method to pay</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openPaymentApp('paytm')}
                  className="rounded-2xl p-3 bg-gradient-to-br from-sky-50 to-blue-100 border border-sky-200 flex flex-col items-center justify-center gap-1 hover:shadow transition-all"
                >
                  <div className="flex items-center gap-1 text-blue-600 font-black text-sm">
                    <span>💠</span> Paytm
                  </div>
                  <span className="text-[10px] font-extrabold text-slate-600 bg-white/80 px-2 py-0.5 rounded-full">
                    Wake up support
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openPaymentApp('phonepe')}
                  className="rounded-2xl p-3 bg-gradient-to-br from-purple-50 to-indigo-100 border border-purple-200 flex flex-col items-center justify-center gap-1 hover:shadow transition-all"
                >
                  <div className="flex items-center gap-1 text-purple-700 font-black text-sm">
                    <span>🟣</span> PhonePe
                  </div>
                  <span className="text-[10px] font-extrabold text-slate-600 bg-white/80 px-2 py-0.5 rounded-full">
                    Wake up support
                  </span>
                </button>
              </div>
            </div>

            {/* Use Mobile Scan code to pay */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#ff5442]"></span>
                <span>Use Mobile Scan code to pay</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-center space-y-2 shadow-xs">
                <img
                  src={config.qrImage || DEFAULT_QR_SVG}
                  alt="Payment QR"
                  referrerPolicy="no-referrer"
                  className="w-40 h-40 mx-auto rounded-xl object-contain bg-white p-1 border border-slate-100"
                />
                <div className="flex items-center justify-center gap-2 text-xs">
                  <span className="font-mono font-black text-slate-800">{config.upiId || 'babaplay@upi'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = config.upiId || 'babaplay@upi';
                      navigator.clipboard?.writeText(txt);
                      notify(`Copied UPI ID: ${txt}`, 'win');
                    }}
                    className="px-2.5 py-0.5 rounded bg-rose-100 text-[#ff5442] font-extrabold text-[10px]"
                  >
                    Copy
                  </button>
                </div>
                <div className="text-[10px] text-slate-500 text-left space-y-0.5 pt-1 border-t border-slate-100">
                  <div>1. Please use another device to scan the QR code with your payment app</div>
                  <div>2. If you scan the QR code from this device's gallery, the payment amount may be limited (&le;2000).</div>
                </div>
              </div>
            </div>

            {/* UTR Input */}
            <div className="text-left space-y-1">
              <label className="block text-[11px] font-extrabold text-slate-700">
                Enter 12-Digit UTR / Ref Number after payment
              </label>
              <input
                type="text"
                maxLength={12}
                inputMode="numeric"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 433819284712"
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-center font-mono text-sm font-black tracking-widest focus:border-[#ff5442] focus:outline-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="py-2.5 rounded-full bg-slate-200 text-slate-700 text-xs font-black"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitUtr}
                className="btn-coral py-2.5 rounded-full text-xs font-black text-white disabled:opacity-60 shadow"
              >
                {utr.trim().length === 12 ? 'Submit UTR' : 'Submit (UTR not entered)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface WithdrawScreenProps {
  user: UserProfile;
  onBack: () => void;
  onOpenBankBind: () => void;
  onOpenHistory: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
}

export const WithdrawScreen: React.FC<WithdrawScreenProps> = ({
  user,
  onBack,
  onOpenBankBind,
  onOpenHistory,
  onUserUpdated,
  notify,
  playTone,
}) => {
  const [channel, setChannel] = useState<'BANK' | 'UPI' | 'USDT'>('BANK');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const previewVal = Number(amount || 0);
  const remainingTurnover = Math.max(0, (user.turnoverRequired || 0) - (user.turnoverCompleted || 0));

  const handleWithdraw = async () => {
    if (!user.bank || !user.bank.accountNo) {
      notify('Please bind your bank account first!', 'err');
      onOpenBankBind();
      return;
    }
    if (previewVal < 110) {
      notify('Minimum withdrawal amount is ₹110', 'err');
      return;
    }
    if (user.coins < previewVal) {
      notify('Insufficient balance!', 'err');
      return;
    }
    if (remainingTurnover > 0) {
      notify(`Please play games and meet the turnover requirement! Need to bet ₹${remainingTurnover.toFixed(2)} more.`, 'err');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitWithdraw({ channel, amount: previewVal });
      onUserUpdated(res.user);
      setAmount('');
      playTone('safe');
      notify('Withdrawal request sent to Admin!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const presetAmounts = [110, 500, 1000, 2000, 3000, 5000, 10000, 20000];

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] pb-24">
      <div className="px-3.5 py-3 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
        <button type="button" onClick={onBack} className="text-xl font-black text-slate-700 px-2">
          ‹
        </button>
        <span className="text-base font-extrabold text-slate-900">Withdraw</span>
        <button type="button" onClick={onOpenHistory} className="text-xs font-bold text-slate-600">
          Withdrawal history
        </button>
      </div>

      <div className="p-3.5 space-y-3.5">
        {/* Top Coral Balance Banner */}
        <div className="coral-grad rounded-2xl p-4 text-white shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tabular-nums">₹{user.coins.toFixed(2)}</span>
              <button
                type="button"
                onClick={async () => {
                  setSpinning(true);
                  try {
                    const res = await api.getMe();
                    onUserUpdated(res.user);
                  } catch {}
                  setTimeout(() => setSpinning(false), 350);
                }}
                className="text-white/90 text-base transition-transform duration-300"
                style={{ transform: spinning ? 'rotate(360deg)' : 'rotate(0deg)' }}
              >
                ↻
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs tracking-widest text-white/80 pt-1">
            <span>****</span>
            <span>****</span>
            <span>****</span>
            <span>****</span>
          </div>
        </div>

        {/* ARPay Notice Banner */}
        <div className="bg-white rounded-2xl p-3 border border-orange-200 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center text-xl shrink-0">
            🅰️
          </span>
          <div>
            <div className="text-xs font-black text-slate-900">ARPay</div>
            <div className="text-[11px] text-slate-500">Supports UPI for fast payment, and bonuses for withdrawals</div>
          </div>
        </div>

        {/* 3 Channel Cards */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setChannel('BANK')}
            className={`rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 ${
              channel === 'BANK' ? 'coral-grad text-white shadow' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <span className="text-xl">💳</span>
            <span className="text-xs font-extrabold">BANK CARD</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel('UPI')}
            className={`rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 ${
              channel === 'UPI' ? 'coral-grad text-white shadow' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <span className="text-xl">📱</span>
            <span className="text-xs font-extrabold">UPI</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel('USDT')}
            className={`rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 ${
              channel === 'USDT' ? 'coral-grad text-white shadow' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <span className="text-xl">₮</span>
            <span className="text-xs font-extrabold">USDT</span>
          </button>
        </div>

        {/* Bound Bank Account Card */}
        <div
          onClick={onOpenBankBind}
          className="cursor-pointer bg-white rounded-2xl p-4 border border-slate-200 flex items-center justify-between hover:border-orange-400 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-xl">
              🔥
            </div>
            <div>
              {user.bank && user.bank.accountNo ? (
                <>
                  <div className="text-xs font-black text-slate-900">{user.bank.bankName || 'Punjab National Bank'}</div>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">
                    {user.bank.accountNo.slice(0, 6)}****{user.bank.accountNo.slice(-4)}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-black text-slate-900">Add Bank Account</div>
                  <div className="text-[11px] text-rose-500">Tap here to bind your bank account</div>
                </>
              )}
            </div>
          </div>
          <span className="text-slate-400 font-black text-lg">›</span>
        </div>

        {/* Withdrawal Amount Section */}
        <div className="bg-white rounded-2xl p-4 border border-slate-100 space-y-3.5">
          <div className="text-sm font-black text-slate-900">🎁 Withdrawal Amount</div>

          {/* Quick Amount Presets Grid */}
          <div className="grid grid-cols-4 gap-2">
            {presetAmounts.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(String(val))}
                className={`py-2 rounded-xl border text-xs font-black transition-all ${
                  previewVal === val
                    ? 'bg-rose-50 border-[#ff5442] text-[#ff5442]'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                {val >= 1000 ? `${val / 1000}K` : val}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-full bg-[#f7f8ff] border border-slate-200 px-4 py-3">
            <span className="text-base font-black text-[#ff5442] pr-2">₹</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Please enter the amount"
              className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Withdrawable balance <b className="text-amber-500 tabular-nums">₹{user.coins.toFixed(2)}</b>
            </span>
            <button
              type="button"
              onClick={() => setAmount(String(Math.floor(user.coins)))}
              className="px-3 py-1 rounded-full border border-[#ff5442] text-[#ff5442] font-extrabold text-[11px]"
            >
              All
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Withdrawal amount received</span>
            <span className="font-black text-amber-500 tabular-nums text-sm">
              ₹{previewVal > 0 ? previewVal.toFixed(2) : '0.00'}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleWithdraw}
            className="btn-coral w-full py-3.5 rounded-full text-sm font-extrabold text-white shadow-lg disabled:opacity-60"
          >
            Withdraw
          </button>

          {/* Rules / Instructions */}
          <ul className="text-[11px] text-slate-500 space-y-1.5 pt-3 border-t border-slate-100 leading-relaxed">
            <li>
              ◆ Need to bet <span className={`font-bold ${remainingTurnover > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>₹{remainingTurnover.toFixed(2)}</span> to be able to withdraw (Play games to complete turnover)
            </li>
            <li>
              ◆ Withdraw time <span className="text-[#ff5442] font-bold">00:00-23:55</span>
            </li>
            <li>
              ◆ Inday Remaining Withdrawal Times <span className="text-[#ff5442] font-bold">3</span>
            </li>
            <li>
              ◆ Withdrawal amount range <span className="text-[#ff5442] font-bold">₹110.00-₹10,000,000.00</span>
            </li>
            <li>
              ◆ Please check your registered bank information again before making a withdrawal. If your registered bank information is incorrect, our company will not be responsible for any losses you may incur.
            </li>
          </ul>
        </div>

        {/* Withdrawal History Card */}
        <div className="bg-white rounded-2xl p-4 border border-slate-100 space-y-3 text-center">
          <div className="flex items-center justify-between text-left">
            <span className="text-sm font-black text-slate-900">📄 Withdrawal history</span>
            <button type="button" onClick={onOpenHistory} className="text-xs font-bold text-[#ff5442]">
              All history →
            </button>
          </div>
          <div className="py-6 text-slate-400 text-xs font-medium space-y-2">
            <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-2xl">
              📋
            </div>
            <div>No data</div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface BankBindScreenProps {
  user: UserProfile;
  onBackToWithdraw: () => void;
  onUserUpdated: (user: UserProfile) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
}

export const BankBindScreen: React.FC<BankBindScreenProps> = ({
  user,
  onBackToWithdraw,
  onUserUpdated,
  notify,
  playTone,
}) => {
  const [bankName, setBankName] = useState(user.bank?.bankName || '');
  const [holderName, setHolderName] = useState(user.bank?.holderName || '');
  const [accountNo, setAccountNo] = useState(user.bank?.accountNo || '');
  const [phone, setPhone] = useState(user.bank?.phone || '');
  const [ifsc, setIfsc] = useState(user.bank?.ifsc || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBankName(user.bank?.bankName || '');
    setHolderName(user.bank?.holderName || '');
    setAccountNo(user.bank?.accountNo || '');
    setPhone(user.bank?.phone || '');
    setIfsc(user.bank?.ifsc || '');
  }, [user.bank]);

  const handleSave = async () => {
    if (!bankName.trim() || !holderName.trim() || !accountNo.trim() || !ifsc.trim()) {
      notify('Please fill all bank account fields', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveBank({
        bankName: bankName.trim(),
        holderName: holderName.trim(),
        accountNo: accountNo.trim(),
        phone: phone.trim(),
        ifsc: ifsc.trim().toUpperCase(),
      });
      onUserUpdated(res.user);
      playTone('safe');
      notify('Bank account bound successfully!', 'win');
      onBackToWithdraw();
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] pb-10">
      <div className="px-3.5 py-3 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
        <button type="button" onClick={onBackToWithdraw} className="text-xl font-black text-slate-700 px-2">
          ‹
        </button>
        <span className="text-base font-extrabold text-slate-900">Add a bank account number</span>
        <span className="w-6" />
      </div>

      <div className="p-4 space-y-3.5">
        <div className="rounded-full bg-rose-50 border border-rose-200 px-3.5 py-2 text-[11px] font-semibold text-rose-600">
          ⓘ To ensure the safety of your funds, please bind your bank account
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-800 mb-1">🏛️ Bank name</label>
          <input
            type="text"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Please enter your bank name (e.g. SBI, HDFC, PNB)"
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-800 mb-1">👤 Full recipient's name</label>
          <input
            type="text"
            value={holderName}
            onChange={(e) => setHolderName(e.target.value)}
            placeholder="Please enter the recipient's name"
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-800 mb-1">💳 Bank account number</label>
          <input
            type="text"
            value={accountNo}
            onChange={(e) => setAccountNo(e.target.value)}
            placeholder="Please enter your bank account number"
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-800 mb-1">📱 Phone number</label>
          <input
            type="tel"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Please enter your phone number"
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-800 mb-1">🔑 IFSC code</label>
          <input
            type="text"
            value={ifsc}
            onChange={(e) => setIfsc(e.target.value.toUpperCase())}
            placeholder="Please enter IFSC code"
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-900 uppercase focus:outline-none"
          />
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-coral w-full py-3.5 rounded-full text-sm font-extrabold text-white mt-2 disabled:opacity-60"
        >
          Save
        </button>
      </div>
    </div>
  );
};
