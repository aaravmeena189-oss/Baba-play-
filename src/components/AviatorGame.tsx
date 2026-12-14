import React, { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { AviatorLiveState, UserProfile } from '../types';

interface AviatorGameProps {
  user: UserProfile;
  aviator: AviatorLiveState;
  soundOn: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onOpenDeposit: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onAviatorUpdated: (av: AviatorLiveState) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: 'hop' | 'takeoff' | 'safe' | 'win' | 'crash') => void;
}

export const AviatorGame: React.FC<AviatorGameProps> = ({
  user,
  aviator,
  soundOn,
  onToggleSound,
  onBack,
  onOpenDeposit,
  onUserUpdated,
  onAviatorUpdated,
  notify,
  playTone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevPhaseRef = useRef(aviator.phase);

  const [bet1Str, setBet1Str] = useState('10');
  const [bet2Str, setBet2Str] = useState('10');
  const [autoChk1, setAutoChk1] = useState(false);
  const [autoChk2, setAutoChk2] = useState(false);
  const [autoVal1, setAutoVal1] = useState(1.5);
  const [autoVal2, setAutoVal2] = useState(2.0);
  const [liveTab, setLiveTab] = useState<'all' | 'my' | 'top'>('all');

  // Sync takeoff/crash tones when server phase transitions
  useEffect(() => {
    if (prevPhaseRef.current !== aviator.phase) {
      if (aviator.phase === 'flying') playTone('takeoff');
      if (aviator.phase === 'crashed') playTone('crash');
      prevPhaseRef.current = aviator.phase;
    }
  }, [aviator.phase, playTone]);

  // Smooth 60fps canvas flight + upgraded radial radar + custom red stunt jet rendering
  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.offsetWidth || 380;
          const h = canvas.offsetHeight || 208;
          if (canvas.width !== w) canvas.width = w;
          if (canvas.height !== h) canvas.height = h;
          ctx.clearRect(0, 0, w, h);

          // Rotating ambient radar beams
          ctx.save();
          ctx.translate(20, h - 20);
          const rot = (Date.now() / 4200) % (Math.PI * 2);
          ctx.rotate(rot);
          for (let i = 0; i < 16; i++) {
            ctx.rotate((Math.PI * 2) / 16);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'transparent';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(520, -35);
            ctx.lineTo(520, 35);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          if (aviator.phase === 'flying') {
            const progress = Math.min(1, (aviator.mult - 1) / 4);
            const bob = Math.sin(Date.now() / 220) * 3.5;
            const endX = 36 + progress * (w - 98);
            const endY = h - 28 - progress * (h - 76) + bob;

            const grad = ctx.createLinearGradient(0, endY, 0, h - 20);
            grad.addColorStop(0, 'rgba(255, 42, 75, 0.38)');
            grad.addColorStop(1, 'rgba(255, 42, 75, 0.0)');
            ctx.beginPath();
            ctx.moveTo(20, h - 20);
            ctx.quadraticCurveTo(endX * 0.55, h - 20, endX, endY);
            ctx.lineTo(endX, h - 20);
            ctx.closePath();
            ctx.fillStyle = grad;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(20, h - 20);
            ctx.quadraticCurveTo(endX * 0.55, h - 20, endX, endY);
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#ff2a4b';
            ctx.shadowColor = '#ff2a4b';
            ctx.shadowBlur = 14;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Upgraded custom crimson stunt plane with cockpit & golden thrust flame
            ctx.save();
            ctx.translate(endX, endY);
            ctx.rotate(-0.24);

            // Exhaust flame glow
            const flameGrad = ctx.createLinearGradient(-34, 4, -18, 4);
            flameGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
            flameGrad.addColorStop(1, '#fbbf24');
            ctx.fillStyle = flameGrad;
            ctx.beginPath();
            ctx.moveTo(-36 - Math.random() * 5, 5);
            ctx.lineTo(-18, 2);
            ctx.lineTo(-18, 8);
            ctx.closePath();
            ctx.fill();

            // Plane fuselage & tail
            ctx.fillStyle = '#ff2a4b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-24, 3);
            ctx.lineTo(-27, -7);
            ctx.lineTo(-17, 1);
            ctx.lineTo(18, -1);
            ctx.lineTo(25, 4);
            ctx.lineTo(18, 8);
            ctx.lineTo(-15, 11);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Cockpit canopy
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.ellipse(5, -1, 7, 3, -0.1, 0, Math.PI * 2);
            ctx.fill();

            // Swept wing
            ctx.fillStyle = '#e11d48';
            ctx.beginPath();
            ctx.moveTo(-3, 3);
            ctx.lineTo(-11, -11);
            ctx.lineTo(-2, -11);
            ctx.lineTo(7, 2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Spinning propeller arc
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(26, -6);
            ctx.lineTo(26, 13);
            ctx.stroke();

            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [aviator.phase, aviator.mult]);

  const handleAction = async (panelNum: 1 | 2) => {
    const betVal = Math.max(10, Number(panelNum === 1 ? bet1Str : bet2Str) || 10);
    const autoCashOut = panelNum === 1 ? autoChk1 : autoChk2;
    const autoCashVal = panelNum === 1 ? autoVal1 : autoVal2;
    try {
      const res = await api.aviatorAction({
        panel: panelNum,
        bet: betVal,
        autoCashOut,
        autoCashVal,
      });
      onUserUpdated(res.user);
      onAviatorUpdated(res.aviator);
      if (res.action === 'cashed_out') {
        playTone('win');
        notify(`Cashed Out +₹${res.winAmt} @ ${Number(res.mult).toFixed(2)}x!`, 'win');
      } else if (res.action === 'cancelled') {
        notify('Next round bet cancelled', 'info');
      } else if (res.action === 'locked') {
        playTone('safe');
        notify(`Bet ₹${betVal} locked for takeoff!`, 'win');
      } else if (res.action === 'queued') {
        notify(`Plane in flight! Bet ₹${betVal} queued for NEXT round.`, 'info');
      }
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const syncPrefs = async (panelNum: 1 | 2, patch: { autoCashOut?: boolean; autoCashVal?: number }) => {
    try {
      const res = await api.aviatorPrefs({ panel: panelNum, ...patch });
      onAviatorUpdated(res.aviator);
    } catch {
      // ignore
    }
  };

  const renderPanel = (p: 1 | 2) => {
    const serverP = aviator.myPanels[p];
    const localBetStr = p === 1 ? bet1Str : bet2Str;
    const setLocalBetStr = p === 1 ? setBet1Str : setBet2Str;
    const localBet = Number(localBetStr) || 10;
    const autoChk = p === 1 ? autoChk1 : autoChk2;
    const setAutoChk = p === 1 ? setAutoChk1 : setAutoChk2;
    const autoVal = p === 1 ? autoVal1 : autoVal2;
    const setAutoVal = p === 1 ? setAutoVal1 : setAutoVal2;

    let btnCls =
      'h-full py-3 rounded-2xl bg-gradient-to-b from-[#34c759] to-[#249e42] text-white font-black text-sm leading-tight shadow-[0_4px_15px_rgba(40,167,69,0.35)]';
    let topText = 'BET';
    let subText = `${localBet.toFixed(2)} INR`;

    if (aviator.phase === 'flying' && serverP.active) {
      btnCls = 'h-full py-3 rounded-2xl bg-amber-500 text-slate-950 font-black text-sm leading-tight shadow';
      topText = 'CASH OUT';
      subText = `${(serverP.bet * aviator.mult).toFixed(2)} INR`;
    } else if (serverP.queued) {
      btnCls = 'h-full py-3 rounded-2xl bg-rose-600 text-white font-black text-xs leading-tight shadow';
      topText = 'CANCEL';
      subText = 'WAITING NEXT ROUND';
    } else if (serverP.active) {
      btnCls = 'h-full py-3 rounded-2xl bg-rose-600 text-white font-black text-xs leading-tight shadow';
      topText = 'BET LOCKED';
      subText = 'STARTING SOON';
    }

    return (
      <div key={p} className="rounded-2xl bg-[#14161d] border border-white/10 p-2.5 space-y-2 shadow-lg">
        <div className="grid grid-cols-2 gap-2 items-center">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between bg-[#090a0d] rounded-full px-2.5 py-1 border border-white/10">
              <button
                type="button"
                onClick={() => setLocalBetStr(String(Math.max(10, localBet - 10)))}
                className="text-slate-400 font-black px-1"
              >
                −
              </button>
              <input
                type="number"
                value={localBetStr}
                onChange={(e) => setLocalBetStr(e.target.value)}
                placeholder="10"
                className="w-16 bg-transparent text-center text-xs font-black text-white focus:outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={() => setLocalBetStr(String(localBet + 10))}
                className="text-slate-400 font-black px-1"
              >
                +
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
              {[
                { val: 10, label: '10' },
                { val: 100, label: '100' },
                { val: 500, label: '500' },
                { val: 1000, label: '1K' },
              ].map((b) => (
                <button
                  key={b.val}
                  type="button"
                  onClick={() => setLocalBetStr(String(b.val))}
                  className="py-1 rounded-lg bg-[#1e212b] hover:bg-[#282d3d] text-slate-200"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => handleAction(p)} className={btnCls}>
            {topText}
            <br />
            <span className="text-xs tabular-nums">{subText}</span>
          </button>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px]">
          <label className="flex items-center gap-1.5 text-slate-300 font-bold">
            <input
              type="checkbox"
              checked={autoChk}
              onChange={(e) => {
                setAutoChk(e.target.checked);
                syncPrefs(p, { autoCashOut: e.target.checked, autoCashVal: autoVal });
              }}
              className="accent-emerald-500"
            />
            <span>Auto Cash Out</span>
          </label>
          <input
            type="number"
            step="0.1"
            value={autoVal}
            onChange={(e) => {
              const v = Math.max(1.01, Number(e.target.value) || 1.5);
              setAutoVal(v);
              syncPrefs(p, { autoCashOut: autoChk, autoCashVal: v });
            }}
            className="w-16 rounded-full bg-[#090a0d] border border-white/10 px-2 py-0.5 text-center text-xs font-black tabular-nums"
          />
        </div>
      </div>
    );
  };

  const myBetsList = user.txHistory?.filter((t) => t.type.includes('Aviator')) || [];

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#090a0d] text-white">
      <div className="px-3 py-2 bg-[#12141a] flex items-center justify-between border-b border-white/5">
        <button type="button" onClick={onBack} className="text-xs font-extrabold text-slate-200 px-3 py-1.5 rounded-full bg-white/10">
          ‹ Lobby
        </button>
        <div
          onClick={onOpenDeposit}
          className="cursor-pointer flex items-center gap-1.5 bg-[#191d26] border border-amber-400/30 px-3 py-1 rounded-full"
        >
          <span className="text-amber-400 text-xs">🪙</span>
          <span className="text-xs font-black tabular-nums">₹{user.coins.toFixed(2)}</span>
          <span className="text-xs font-black text-amber-400">+</span>
        </div>
        <button type="button" onClick={onToggleSound} className="text-sm px-2.5 py-1 rounded-full bg-white/10">
          {soundOn ? '🔊' : '🔇'}
        </button>
      </div>

      <div className="px-3 py-1.5 bg-[#14161d] flex items-center justify-between">
        <span className="font-logo italic text-xl font-black text-[#ff2a4b] tracking-tight">Aviator</span>
        <div className="text-xs font-extrabold text-emerald-400 tabular-nums">
          {Math.floor(user.coins)} <span className="text-slate-400">INR</span>
        </div>
      </div>

      {/* Round History Multi Multipliers */}
      <div className="px-2 py-2 bg-[#0d0e12] flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] font-black border-b border-white/5">
        {aviator.history.slice(0, 12).map((m, idx) => {
          const col = m >= 10 ? 'text-pink-400 bg-pink-950/40 border-pink-500/30' : m >= 2 ? 'text-purple-400 bg-purple-950/40 border-purple-500/30' : 'text-sky-400 bg-sky-950/40 border-sky-500/30';
          return (
            <span key={`${m}-${idx}`} className={`px-2.5 py-1 rounded-xl border tabular-nums whitespace-nowrap shadow ${col}`}>
              {m.toFixed(2)}x
            </span>
          );
        })}
      </div>

      {/* Flight Viewport */}
      <div className="mx-2 mt-1 rounded-2xl bg-[radial-gradient(circle_at_20%_80%,#281118_0%,#0e1015_65%,#08090c_100%)] border border-white/10 relative h-52 overflow-hidden flex items-center justify-center shadow-inner">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

        {aviator.phase === 'waiting' ? (
          <div className="relative z-10 text-center space-y-2 px-6">
            <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#ff2a4b] flex items-center justify-center text-2xl av-prop-spin shadow-[0_0_20px_rgba(255,42,75,0.4)]">
              ⚙️
            </div>
            <div className="text-xs font-black uppercase tracking-widest text-white">WAITING FOR NEXT ROUND</div>
            <div className="w-44 h-2 mx-auto rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ff2a4b] to-amber-400 transition-all duration-100"
                style={{ width: `${(aviator.waitLeft / 5.0) * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="relative z-10 text-center">
            {aviator.phase === 'crashed' && (
              <div className="text-sm font-black uppercase text-[#ff2a4b] tracking-widest mb-1">FLEW AWAY!</div>
            )}
            <div
              className={`font-logo text-5xl font-black tracking-tight tabular-nums drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] ${
                aviator.phase === 'crashed' ? 'text-[#ff2a4b]' : 'text-white'
              }`}
            >
              {(aviator.phase === 'crashed' ? aviator.crashAt : aviator.mult).toFixed(2)}x
            </div>
          </div>
        )}
      </div>

      <div className="p-2 space-y-2">
        {renderPanel(1)}
        {renderPanel(2)}
      </div>

      {/* All Bets / My Bets / Top Tabs & Table */}
      <div className="px-2 pb-8 flex-1">
        <div className="rounded-2xl bg-[#14161d] border border-white/10 p-2.5 text-[11px]">
          <div className="flex items-center justify-center bg-[#090a0d] rounded-full p-1 border border-white/10 mb-2">
            {[
              { id: 'all', label: `All Bets (${aviator.liveFeed.length + 1400})` },
              { id: 'my', label: `My Bets (${myBetsList.length})` },
              { id: 'top', label: 'Top' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLiveTab(tab.id as any)}
                className={`flex-1 py-1.5 rounded-full text-xs font-black transition-all ${
                  liveTab === tab.id ? 'bg-[#ff2a4b] text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="font-extrabold text-slate-400 pb-1.5 border-b border-white/5 flex justify-between px-1">
            <span>User</span>
            <span>Bet INR</span>
            <span>X</span>
            <span>Cash out INR</span>
          </div>

          <div className="divide-y divide-white/5 mt-1 max-h-56 overflow-y-auto no-scrollbar">
            {liveTab === 'all' &&
              aviator.liveFeed.map((s, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-emerald-300 tabular-nums px-1">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <span className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-xs">👤</span>
                    {s.user}
                  </span>
                  <span className="font-bold text-white">₹{s.bet}</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 font-black text-emerald-400">{s.mult}</span>
                  <span className="font-black text-emerald-300">₹{s.win}</span>
                </div>
              ))}

            {liveTab === 'my' &&
              (myBetsList.length === 0 ? (
                <div className="py-6 text-center text-slate-500 font-bold">No bets placed yet in this session</div>
              ) : (
                myBetsList.map((t, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between text-emerald-300 tabular-nums px-1">
                    <span className="text-slate-300 font-bold">🕒 {t.time}</span>
                    <span className="font-bold text-white">₹{t.amount}</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 font-black text-amber-400">{t.status}</span>
                    <span className="font-black text-emerald-300">{t.type}</span>
                  </div>
                ))
              ))}

            {liveTab === 'top' &&
              [
                { user: '1***4', bet: '8,000.00', mult: '1.50x', win: '12,000.00' },
                { user: '1***7', bet: '8,000.00', mult: '2.15x', win: '17,200.00' },
                { user: '1***1', bet: '8,000.00', mult: '2.47x', win: '19,760.00' },
                { user: '1***1', bet: '6,800.00', mult: '2.64x', win: '17,952.00' },
              ].map((t, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-emerald-300 tabular-nums px-1">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <span className="w-6 h-6 rounded-full bg-amber-500/20 flex items-center justify-center text-xs">👑</span>
                    {t.user}
                  </span>
                  <span className="font-bold text-white">₹{t.bet}</span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-500/20 font-black text-purple-400">{t.mult}</span>
                  <span className="font-black text-amber-300">₹{t.win}</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
