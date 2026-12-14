import React, { useEffect, useRef, useState } from 'react';
import { BabaPlayLogo } from './BabaPlayLogo';
import { getVipTierConfig } from '../constants/vip';
import type { ToneType } from '../utils/audio';
import type { AppConfig, BannerActionType, HeroBannerSlide, UserProfile, VipTierKey } from '../types';

export type LobbyTabKey = 'home' | 'activity' | 'promo' | 'account';

interface LobbyShellProps {
  user: UserProfile;
  config: AppConfig;
  activeTab: LobbyTabKey;
  onTabChange: (tab: LobbyTabKey) => void;
  onOpenGame: (game: 'wingo' | 'aviator' | 'chicken' | 'slots') => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenSettings: () => void;
  onOpenVip: () => void;
  onOpenFirstDeposit: () => void;
  onOpenGiftRedeem: () => void;
  onOpenAdminGate: () => void;
  onOpenSpin: () => void;
  onOpenSupport: () => void;
  onOpenSafe: () => void;
  onOpenHistory: (type: 'game' | 'tx' | 'deposit' | 'withdraw') => void;
  onOpenHowToPlay: () => void;
  onClaimDaily: () => void;
  onShuffleAvatar: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
  onLogout: () => void;
  playTone: (type: ToneType) => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}

const DEFAULT_ART = {
  aviator: '/src/assets/images/card_aviator_1796296130507.jpg',
  chicken: '/src/assets/images/card_chicken_1796296131115.jpg',
  wingo: '/src/assets/images/card_wingo_1796296130593.jpg',
  vipBanner: '/src/assets/images/promo_vip_banner_1796296131178.jpg',
};

const VIP_BADGE_STYLES: Record<VipTierKey, string> = {
  VIP0: 'bg-slate-200 text-slate-800',
  VIP1: 'bg-sky-200 text-slate-900',
  Golden: 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950',
  Platinum: 'bg-gradient-to-r from-slate-200 via-cyan-200 to-slate-300 text-slate-950',
  Pass: 'bg-gradient-to-r from-purple-600 via-pink-500 to-amber-400 text-white',
};

export const LobbyShell: React.FC<LobbyShellProps> = ({
  user,
  config,
  activeTab,
  onTabChange,
  onOpenGame,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenSettings,
  onOpenVip,
  onOpenFirstDeposit,
  onOpenGiftRedeem,
  onOpenAdminGate,
  onOpenSpin,
  onOpenSupport,
  onOpenSafe,
  onOpenHistory,
  onOpenHowToPlay,
  onClaimDaily,
  onShuffleAvatar,
  onRefreshWallet,
  onLogout,
  playTone,
  notify,
}) => {
  const [spinningRefresh, setSpinningRefresh] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const touchStartXRef = useRef<number | null>(null);
  const safeRate = getVipTierConfig(user.vipTier).safeRate;

  const visibleBanners: HeroBannerSlide[] = (config.heroBanners || []).filter((b) => b.enabled);
  const activeBannerIdx = visibleBanners.length > 0 ? bannerIdx % visibleBanners.length : 0;

  useEffect(() => {
    if (visibleBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % visibleBanners.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [visibleBanners.length]);

  const handleBannerAction = (action: BannerActionType) => {
    if (action === 'deposit') {
      playTone('wallet');
      onOpenDeposit();
    } else if (action === 'vip') {
      playTone('coin');
      onOpenVip();
    } else if (action === 'promo') {
      playTone('nav');
      onTabChange('promo');
    } else if (action === 'wingo') {
      playTone('tap');
      onOpenGame('wingo');
    } else if (action === 'aviator') {
      playTone('takeoff');
      onOpenGame('aviator');
    } else if (action === 'chicken') {
      playTone('hop');
      onOpenGame('chicken');
    } else if (action === 'spin') {
      playTone('bonus');
      onOpenSpin();
    } else {
      playTone('tap');
    }
  };

  const handleRefreshClick = async () => {
    setSpinningRefresh(true);
    await onRefreshWallet();
    setTimeout(() => setSpinningRefresh(false), 350);
  };

  const copyText = (val: string, msg: string) => {
    playTone('tap');
    navigator.clipboard?.writeText(val);
    notify(msg, 'win');
  };

  const aviatorImg = config.cardImages.aviator || DEFAULT_ART.aviator;
  const chickenImg = config.cardImages.chicken || DEFAULT_ART.chicken;
  const wingoImg = config.cardImages.wingo || DEFAULT_ART.wingo;

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] relative">
      {/* FLOATING RIGHT-EDGE QUICK DOCK */}
      <div className="fixed right-1.5 top-[42%] z-30 flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            playTone('bonus');
            onClaimDaily();
          }}
          className="w-11 h-11 rounded-full bg-gradient-to-br from-pink-500 to-rose-600 border-2 border-white shadow-lg flex items-center justify-center text-xl"
          title="Daily Gift"
        >
          🎁
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('bonus');
            onOpenSpin();
          }}
          className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 border-2 border-white shadow-lg flex items-center justify-center text-xl"
          title="Lucky Spin"
        >
          🎡
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('takeoff');
            onOpenGame('aviator');
          }}
          className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 border-2 border-white shadow-lg flex items-center justify-center text-xl"
          title="Aviator"
        >
          🐉
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('tap');
            onOpenSupport();
          }}
          className="w-11 h-11 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border-2 border-white shadow-lg flex items-center justify-center text-xl"
          title="Customer Service"
        >
          🤖
        </button>
      </div>

      {/* TAB 1: HOME */}
      {activeTab === 'home' && (
        <div className="flex-1 overflow-y-auto pb-24">
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
            <BabaPlayLogo variant="light" size="lg" onSecretTrigger={onOpenAdminGate} />

            <div className="flex items-center gap-2">
              <div
                onClick={() => {
                  playTone('wallet');
                  onOpenDeposit();
                }}
                className="cursor-pointer flex items-center gap-2 bg-[#f7f8ff] border border-slate-200 pl-3 pr-1.5 py-1 rounded-full shadow-2xs"
              >
                <div className="leading-tight">
                  <div className="text-xs font-black text-slate-900 tabular-nums">₹{user.coins.toFixed(2)}</div>
                  <div className="text-[9px] font-bold text-slate-400">Balance</div>
                </div>
                <span className="w-6 h-6 rounded-full coral-grad text-white flex items-center justify-center text-sm font-black shadow">
                  +
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTone('tap');
                  onOpenSupport();
                }}
                className="w-8 h-8 rounded-full bg-rose-50 text-[#ff5442] border border-rose-100 flex items-center justify-center text-sm shadow-2xs"
                title="Customer Service"
              >
                💬
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-3.5">
            {/* Multi-Slide Promotional Hero Banner Carousel (7-8+ Admin-Managed Images) */}
            {visibleBanners.length > 0 && (
              <div
                className="relative rounded-2xl overflow-hidden shadow-md h-[176px] bg-slate-950 select-none"
                onTouchStart={(e) => {
                  touchStartXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = touchStartXRef.current;
                  const endX = e.changedTouches[0]?.clientX ?? null;
                  if (startX !== null && endX !== null) {
                    const diff = startX - endX;
                    if (Math.abs(diff) > 35) {
                      setBannerIdx((prev) =>
                        diff > 0
                          ? (prev + 1) % visibleBanners.length
                          : (prev - 1 + visibleBanners.length) % visibleBanners.length,
                      );
                    }
                  }
                  touchStartXRef.current = null;
                }}
              >
                <div
                  className="flex h-full transition-transform duration-500 ease-out"
                  style={{ transform: `translateX(-${activeBannerIdx * 100}%)` }}
                >
                  {visibleBanners.map((slide) => {
                    const hasOverlayText = Boolean(slide.title?.trim() || slide.subtitle?.trim() || slide.cta?.trim());
                    return (
                      <div
                        key={slide.id}
                        onClick={() => handleBannerAction(slide.action)}
                        className="w-full h-full shrink-0 relative cursor-pointer overflow-hidden bg-gradient-to-br from-[#6b0f1a] via-[#b91c1c] to-[#d97706]"
                      >
                        {slide.image ? (
                          <img
                            src={slide.image}
                            alt={slide.title || 'BabaPlay Promotion'}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-[#064e3b] via-[#0f766e] to-[#b45309] flex items-center justify-end pr-6">
                            <span className="text-7xl opacity-35 drop-shadow-lg">🔐</span>
                          </div>
                        )}

                        {hasOverlayText && (
                          <>
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/25" />
                            <div className="relative z-10 h-full flex flex-col items-center justify-between py-2.5 px-4 text-center">
                              <span className="px-3 py-0.5 rounded-b-xl bg-black/55 border border-white/15 text-[11px] font-logo font-black text-white tracking-tight -mt-2.5 shadow">
                                BabaPlay
                              </span>
                              <div className="space-y-0.5 max-w-[90%]">
                                {slide.title && (
                                  <div className="font-logo text-base sm:text-lg font-black leading-tight bg-gradient-to-b from-[#fff8cc] via-[#ffd700] to-[#ff9500] bg-clip-text text-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                                    {slide.title}
                                  </div>
                                )}
                                {slide.subtitle && (
                                  <div className="text-[10px] font-bold text-amber-100/95 drop-shadow">
                                    {slide.subtitle}
                                  </div>
                                )}
                              </div>
                              {slide.cta ? (
                                <span className="px-4 py-1 rounded-full bg-gradient-to-b from-[#dc2626] to-[#7f1d1d] border border-amber-300/80 text-amber-100 text-[10px] font-black tracking-wide shadow-md mb-3">
                                  {slide.cta}
                                </span>
                              ) : (
                                <span className="h-3" />
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Dots matching IMG_3879 */}
                {visibleBanners.length > 1 && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-xs">
                    {visibleBanners.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerIdx(idx);
                        }}
                        aria-label={`Slide ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeBannerIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Announcement Bar */}
            <div className="px-3 py-2 rounded-full bg-white border border-slate-100 flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#ff5442] text-sm">🔊</span>
                <span className="text-[11px] font-semibold text-slate-600 truncate">{config.announcement}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTone('tap');
                  onOpenSupport();
                }}
                className="btn-coral px-3 py-1 rounded-full text-[10px] font-extrabold text-white shrink-0"
              >
                Detail
              </button>
            </div>

            {/* 8 Colorful Realistic Category Tiles */}
            <div className="grid grid-cols-4 gap-2.5 text-center text-[11px] font-extrabold relative">
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenGame('wingo');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-orange-50 via-amber-50 to-rose-100 border-2 border-orange-400 text-orange-600 shadow-md hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🔥</div>
                <span className="text-slate-900 font-black">Popular</span>
              </div>
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenGame('wingo');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-rose-50 via-pink-50 to-red-100 border border-rose-300 text-rose-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🎱</div>
                <span className="text-slate-900 font-black">Lottery</span>
              </div>
              <div
                onClick={() => {
                  playTone('coin');
                  onOpenGame('slots');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-purple-50 via-indigo-50 to-violet-100 border border-purple-300 text-purple-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🎰</div>
                <span className="text-slate-900 font-black">Slots</span>
              </div>
              <div
                onClick={() => {
                  playTone('takeoff');
                  onOpenGame('aviator');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 border border-sky-300 text-sky-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-sky-500 to-blue-600 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🎡</div>
                <span className="text-slate-900 font-black">Originals</span>
              </div>
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenGame('wingo');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-indigo-50 via-violet-50 to-purple-100 border border-indigo-300 text-indigo-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🎲</div>
                <span className="text-slate-900 font-black">Casino</span>
              </div>
              <div
                onClick={() => {
                  playTone('hop');
                  onOpenGame('chicken');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-100 border border-amber-300 text-orange-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">⚽</div>
                <span className="text-slate-900 font-black">Sports</span>
              </div>
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenGame('wingo');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-yellow-50 via-amber-50 to-orange-100 border border-yellow-300 text-amber-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-yellow-500 to-amber-600 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🃏</div>
                <span className="text-slate-900 font-black">PVC</span>
              </div>
              <div
                onClick={() => {
                  playTone('hop');
                  onOpenGame('chicken');
                }}
                className="cursor-pointer rounded-2xl p-2.5 bg-gradient-to-br from-cyan-50 via-teal-50 to-blue-100 border border-cyan-300 text-blue-600 shadow-sm hover:scale-[1.03] transition-transform"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-tr from-teal-500 to-cyan-600 text-white flex items-center justify-center text-xl mb-1.5 shadow-md">🐉</div>
                <span className="text-slate-900 font-black">Fishing</span>
              </div>

              {/* Floating Realistic Widgets on Right Side */}
              <div className="absolute -right-2 top-24 z-20 flex flex-col gap-3 pointer-events-auto">
                <div
                  onClick={() => {
                    playTone('bonus');
                    onOpenSpin();
                  }}
                  className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-300 border-2 border-white shadow-[0_4px_20px_rgba(245,158,11,0.6)] flex items-center justify-center text-2xl animate-spin cursor-pointer"
                  style={{ animationDuration: '10s' }}
                  title="Lucky Wheel"
                >
                  🎡
                </div>
                <div
                  onClick={() => {
                    playTone('tap');
                    onOpenSupport();
                  }}
                  className="w-12 h-12 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-600 border-2 border-white shadow-[0_4px_20px_rgba(14,165,233,0.6)] flex items-center justify-center text-xl text-white animate-bounce cursor-pointer"
                  title="AI Assistant / Support"
                >
                  🤖
                </div>
              </div>
            </div>

            {/* Platform Recommendation (Upgraded Game Cards) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-black text-slate-900">Platform recommendation</h2>
                <span className="text-[10px] font-bold text-[#ff5442]">HOT • LIVE</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {/* AVIATOR CARD */}
                <div
                  onClick={() => {
                    playTone('takeoff');
                    onOpenGame('aviator');
                  }}
                  className="cursor-pointer rounded-2xl overflow-hidden bg-slate-950 shadow-lg relative h-36 flex flex-col justify-end border border-rose-500/30 active:scale-[0.98] transition-transform"
                >
                  <img
                    src={aviatorImg}
                    alt="Aviator Crash Game"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="relative z-10 p-2 bg-gradient-to-t from-black via-black/65 to-transparent text-center">
                    <div className="font-logo text-xs font-black text-white tracking-wider">AVIATOR</div>
                  </div>
                </div>

                {/* CHICKEN ROAD 2 CARD */}
                <div
                  onClick={() => {
                    playTone('hop');
                    onOpenGame('chicken');
                  }}
                  className="cursor-pointer rounded-2xl overflow-hidden bg-slate-950 shadow-lg relative h-36 flex flex-col justify-end border border-amber-500/30 active:scale-[0.98] transition-transform"
                >
                  <img
                    src={chickenImg}
                    alt="Chicken Road 2"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="relative z-10 p-2 bg-gradient-to-t from-black via-black/65 to-transparent text-center">
                    <div className="font-logo text-[11px] font-black text-amber-300 leading-tight">CHICKEN ROAD 2</div>
                  </div>
                </div>

                {/* WINGO 30S CARD */}
                <div
                  onClick={() => {
                    playTone('tap');
                    onOpenGame('wingo');
                  }}
                  className="cursor-pointer rounded-2xl overflow-hidden bg-slate-950 shadow-lg relative h-36 flex flex-col justify-end border border-emerald-500/30 active:scale-[0.98] transition-transform"
                >
                  <img
                    src={wingoImg}
                    alt="WinGo 30s Lottery"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="relative z-10 p-2 bg-gradient-to-t from-black via-black/65 to-transparent text-center">
                    <div className="font-logo text-xs font-black text-emerald-300 tracking-wider">WINGO 30S</div>
                  </div>
                </div>

                {/* LUCKY SLOTS CARD */}
                <div
                  onClick={() => {
                    playTone('win');
                    onOpenGame('slots');
                  }}
                  className="cursor-pointer rounded-2xl overflow-hidden bg-slate-950 shadow-lg relative h-36 flex flex-col justify-end border border-purple-500/30 active:scale-[0.98] transition-transform"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-pink-900 flex items-center justify-center text-4xl">
                    🎰
                  </div>
                  <div className="relative z-10 p-2 bg-gradient-to-t from-black via-black/65 to-transparent text-center">
                    <div className="font-logo text-xs font-black text-amber-300 tracking-wider">LUCKY SLOTS</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITY */}
      {activeTab === 'activity' && (
        <div className="flex-1 overflow-y-auto pb-24 bg-[#f8f9fc]">
          {/* Top Coral Header */}
          <div className="coral-grad pt-6 pb-6 px-4 text-center text-white space-y-4 shadow-md">
            <div className="flex items-center justify-center gap-1.5 font-logo text-xl font-black tracking-wider text-amber-200">
              <span>👑 DmPlay</span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/20 py-1">
              <div>
                <div className="text-[11px] text-white/80 uppercase font-semibold">Today's bonus</div>
                <div className="text-xl font-black text-white tabular-nums mt-0.5">₹0.00</div>
              </div>
              <div>
                <div className="text-[11px] text-white/80 uppercase font-semibold">Total bonus</div>
                <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">₹{user.totalCommission.toFixed(2)}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playTone('tap');
                onOpenHistory('tx');
              }}
              className="px-6 py-2 rounded-full bg-white text-[#ff5442] text-xs font-black shadow hover:bg-slate-50 transition-colors"
            >
              Bonus details
            </button>
          </div>

          <div className="p-3.5 space-y-3.5">
            {/* Grid of 6 Feature Icons */}
            <div className="grid grid-cols-4 gap-2.5 bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenHistory('tx');
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  🎖️
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">Activity Award</span>
              </div>

              <div
                onClick={() => {
                  playTone('nav');
                  onTabChange('promo');
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  👤
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">Invitation bonus</span>
              </div>

              <div
                onClick={() => {
                  playTone('coin');
                  onOpenVip();
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  🪙
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">Betting rebate</span>
              </div>

              <div
                onClick={() => {
                  playTone('hop');
                  onOpenGame('wingo');
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  🏆
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">Super Jackpot</span>
              </div>

              <div
                onClick={() => {
                  playTone('coin');
                  onOpenFirstDeposit();
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  🎁
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">First gift</span>
              </div>

              <div
                onClick={() => {
                  playTone('bonus');
                  onOpenSpin();
                }}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-orange-50/50 cursor-pointer text-center group relative"
              >
                <div className="absolute top-1 right-2 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                <div className="absolute top-1 right-2 w-2.5 h-2.5 rounded-full bg-rose-500" />
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-105 transition-transform">
                  🎡
                </div>
                <span className="text-[10px] font-bold text-slate-700 mt-1.5 leading-tight">Invite Wheel</span>
              </div>
            </div>

            {/* Two Action Cards: Gifts & Attendance bonus */}
            <div className="grid grid-cols-2 gap-3">
              {/* Gifts Card */}
              <div
                onClick={() => {
                  playTone('tap');
                  onOpenGiftRedeem();
                }}
                className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col justify-between cursor-pointer hover:border-orange-300 transition-colors relative overflow-hidden group"
              >
                <div className="space-y-1">
                  <div className="text-sm font-black text-slate-900">Gifts</div>
                  <div className="text-[11px] text-slate-500 leading-snug">
                    Enter the redemption code to receive gift rewards
                  </div>
                </div>
                <div className="mt-4 pt-2 flex items-center justify-between">
                  <span className="text-xs font-black text-[#ff5442] group-hover:underline">Redeem Now →</span>
                  <span className="text-2xl">🧧</span>
                </div>
              </div>

              {/* Attendance Bonus Card */}
              <div
                onClick={() => {
                  playTone('bonus');
                  onClaimDaily();
                }}
                className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col justify-between cursor-pointer hover:border-orange-300 transition-colors relative overflow-hidden group"
              >
                <div className="space-y-1">
                  <div className="text-sm font-black text-slate-900">Attendance bonus</div>
                  <div className="text-[11px] text-slate-500 leading-snug">
                    The more consecutive you sign in, the higher reward will be.
                  </div>
                </div>
                <div className="mt-4 pt-2 flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-600 group-hover:underline">
                    {user.dailyBonus > 0 ? `Claim +₹${user.dailyBonus}` : 'Claimed ✓'}
                  </span>
                  <span className="text-2xl">📅</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROMOTION (AGENCY) */}
      {activeTab === 'promo' && (
        <div className="flex-1 overflow-y-auto pb-24">
          <div className="coral-grad pt-4 pb-12 px-4 text-center text-white">
            <div className="text-base font-extrabold">Agency</div>
            <div className="text-4xl font-black mt-2 tabular-nums">{user.totalCommission.toFixed(2)}</div>
            <div className="inline-block px-4 py-1 rounded-full bg-white text-[#ff5442] text-xs font-extrabold mt-2">
              Yesterday's total commission
            </div>
            <div className="text-[11px] text-white/90 mt-1.5">Upgrade the level to increase commission income</div>
          </div>

          <div className="px-3.5 -mt-8 space-y-3">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="grid grid-cols-2 coral-grad text-white text-xs font-extrabold text-center py-2.5">
                <span>Direct subordinates</span>
                <span>Team subordinates</span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-100 p-3 text-center text-xs">
                <div className="space-y-2">
                  <div>
                    <div className="text-sm font-black text-slate-900 tabular-nums">{user.directRegisters}</div>
                    <div className="text-[10px] text-slate-500">Number of register</div>
                  </div>
                  <div>
                    <div className="text-sm font-black text-emerald-600 tabular-nums">{user.directDepositsCount}</div>
                    <div className="text-[10px] text-slate-500">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-500 tabular-nums">{user.directDepositsAmount}</div>
                    <div className="text-[10px] text-slate-500">Deposit amount</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div>
                    <div className="text-sm font-black text-slate-900 tabular-nums">0</div>
                    <div className="text-[10px] text-slate-500">Number of register</div>
                  </div>
                  <div>
                    <div className="text-sm font-black text-emerald-600 tabular-nums">0</div>
                    <div className="text-[10px] text-slate-500">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-500 tabular-nums">0</div>
                    <div className="text-[10px] text-slate-500">Deposit amount</div>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => copyText(`${window.location.origin}?invite=${user.inviteCode}`, 'Invitation Link Copied!')}
              className="btn-coral w-full py-3.5 rounded-full text-sm font-extrabold text-white tracking-wide"
            >
              INVITATION LINK
            </button>

            <div className="bg-white rounded-2xl p-3.5 border border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-rose-50 text-[#ff5442] flex items-center justify-center font-black">
                  📋
                </span>
                <span className="text-xs font-extrabold text-slate-800">Copy invitation code</span>
              </div>
              <button
                type="button"
                onClick={() => copyText(user.inviteCode, `Invitation Code ${user.inviteCode} Copied!`)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-500"
              >
                <span className="font-mono text-slate-800">{user.inviteCode}</span>
                <span>📄</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl p-3.5 border border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                  💰
                </span>
                <span className="text-xs font-extrabold text-slate-800">Total Commission Earned</span>
              </div>
              <span className="text-sm font-black text-emerald-600 tabular-nums">₹{user.totalCommission.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ACCOUNT PROFILE */}
      {activeTab === 'account' && (
        <div className="flex-1 overflow-y-auto pb-24">
          <div className="coral-grad pt-5 pb-14 px-4 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onShuffleAvatar}
                  title="Tap to change profile photo"
                  className="relative w-14 h-14 rounded-full bg-white/20 border-2 border-white overflow-hidden shadow-md shrink-0 group"
                >
                  <img
                    src={user.avatar || '/src/assets/images/korean_boy_avatar_one_1796299290340.jpg'}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-slate-900/80 text-[9px] flex items-center justify-center border border-white/60">
                    ↻
                  </span>
                </button>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-black">{user.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        playTone('coin');
                        onOpenVip();
                      }}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shadow-2xs ${
                        VIP_BADGE_STYLES[user.vipTier] || VIP_BADGE_STYLES.VIP0
                      }`}
                    >
                      {user.vipTier}
                    </button>
                  </div>
                  <div
                    onClick={() => copyText(user.uid, `UID ${user.uid} Copied!`)}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold mt-1"
                  >
                    <span>UID | {user.uid}</span>
                    <span>📋</span>
                  </div>
                  <div className="text-[10px] text-white/85 mt-1">Last login: {user.lastLogin || 'Today'}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="px-3.5 -mt-10 space-y-3">
            {/* Total Balance Card */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">Total balance</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xl font-black text-slate-900 tabular-nums">₹{user.coins.toFixed(2)}</span>
                    <button
                      type="button"
                      onClick={handleRefreshClick}
                      className="text-slate-400 text-sm transition-transform duration-300"
                      style={{ transform: spinningRefresh ? 'rotate(360deg)' : 'rotate(0deg)' }}
                    >
                      ↻
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTone('wallet');
                    onOpenDeposit();
                  }}
                  className="btn-coral px-4 py-2 rounded-full text-xs font-extrabold text-white"
                >
                  Enter wallet
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-center text-[11px] font-bold text-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    playTone('wallet');
                    onOpenDeposit();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-lg">👛</span>
                  <span>ARWallet</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('wallet');
                    onOpenDeposit();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-lg">💳</span>
                  <span>Deposit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('wallet');
                    onOpenWithdraw();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center text-lg">🏧</span>
                  <span>Withdraw</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('coin');
                    onOpenVip();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-lg">💎</span>
                  <span>VIP</span>
                </button>
              </div>
            </div>

            {/* Safe Vault Card */}
            <div
              onClick={() => {
                playTone('wallet');
                onOpenSafe();
              }}
              className="cursor-pointer bg-white rounded-2xl p-3.5 shadow-2xs border border-slate-100 flex items-center gap-3"
            >
              <div className="w-11 h-11 rounded-xl bg-amber-400 text-white flex items-center justify-center text-xl font-black shrink-0">
                🔐
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-slate-900">Safe</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-white text-xs font-black tabular-nums">
                    ₹{user.safeCoins.toFixed(2)} ›
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                  The daily interest rate is {safeRate}%, and the income is calculated once every 1 minutes.
                </p>
              </div>
            </div>

            {/* 4 History Tiles */}
            <div className="grid grid-cols-2 gap-2.5">
              <div
                onClick={() => {
                  playTone('nav');
                  onOpenHistory('game');
                }}
                className="cursor-pointer bg-white rounded-2xl p-3 border border-slate-100 flex items-center gap-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg">📄</span>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">Game History</div>
                  <div className="text-[10px] text-slate-400">My game history</div>
                </div>
              </div>
              <div
                onClick={() => {
                  playTone('nav');
                  onOpenHistory('tx');
                }}
                className="cursor-pointer bg-white rounded-2xl p-3 border border-slate-100 flex items-center gap-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">🔁</span>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">Transaction</div>
                  <div className="text-[10px] text-slate-400">My transaction history</div>
                </div>
              </div>
              <div
                onClick={() => {
                  playTone('nav');
                  onOpenHistory('deposit');
                }}
                className="cursor-pointer bg-white rounded-2xl p-3 border border-slate-100 flex items-center gap-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center text-lg">📥</span>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">Deposit</div>
                  <div className="text-[10px] text-slate-400">My deposit history</div>
                </div>
              </div>
              <div
                onClick={() => {
                  playTone('nav');
                  onOpenHistory('withdraw');
                }}
                className="cursor-pointer bg-white rounded-2xl p-3 border border-slate-100 flex items-center gap-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center text-lg">📤</span>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">Withdraw</div>
                  <div className="text-[10px] text-slate-400">My withdraw history</div>
                </div>
              </div>
            </div>

            {/* Menu List */}
            <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-100 text-xs font-bold text-slate-800">
              <div
                onClick={() => {
                  playTone('tap');
                  notify('No new system notifications', 'info');
                }}
                className="p-3.5 flex items-center justify-between cursor-pointer"
              >
                <span>✉️ Notification</span>
                <span className="text-slate-400">›</span>
              </div>
              <div
                onClick={() => {
                  playTone('bonus');
                  onClaimDaily();
                }}
                className="p-3.5 flex items-center justify-between cursor-pointer"
              >
                <span>🎁 Gifts</span>
                <span className="text-slate-400">›</span>
              </div>
              <div
                onClick={() => {
                  playTone('coin');
                  onOpenFirstDeposit();
                }}
                className="p-3.5 flex items-center justify-between cursor-pointer"
              >
                <span>💰 First Deposit Bonus</span>
                <span className="text-slate-400">›</span>
              </div>
              <div
                onClick={() => {
                  playTone('tap');
                  notify('You have 1 active Top-Up Coupon!', 'info');
                }}
                className="p-3.5 flex items-center justify-between cursor-pointer"
              >
                <span>🎟️ My Top-Up Coupons</span>
                <span className="text-slate-400">›</span>
              </div>
              <div
                onClick={() => {
                  playTone('nav');
                  onOpenHistory('game');
                }}
                className="p-3.5 flex items-center justify-between cursor-pointer"
              >
                <span>📊 Game statistics</span>
                <span className="text-slate-400">›</span>
              </div>
              <div className="p-3.5 flex items-center justify-between">
                <span>🌐 Language</span>
                <span className="text-slate-500 font-semibold">English ›</span>
              </div>
            </div>

            {/* Service Center Grid */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-100 space-y-3">
              <div className="text-xs font-extrabold text-slate-900">Service center</div>
              <div className="grid grid-cols-3 gap-3 text-center text-[11px] font-semibold text-slate-600">
                <button
                  type="button"
                  onClick={() => {
                    playTone('nav');
                    onOpenSettings();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">⚙️</span>
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap');
                    onOpenSupport();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">📝</span>
                  <span>Feedback</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap');
                    onOpenSupport();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">📢</span>
                  <span>Announcement</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap');
                    onOpenSupport();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">🎧</span>
                  <span>Customer Service</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap');
                    onOpenHowToPlay();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">📖</span>
                  <span>Beginner's Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap');
                    onOpenSupport();
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xl text-[#ff5442]">ℹ️</span>
                  <span>About us</span>
                </button>
              </div>
            </div>

            {user.mobile === '9024957852' && (
              <button
                type="button"
                onClick={() => {
                  playTone('bonus');
                  onOpenAdminGate();
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white font-black text-xs shadow-lg flex items-center justify-center gap-2 mb-2"
              >
                <span>👑 Admin Master Panel</span>
                <span className="text-sm">›</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playTone('tap');
                onLogout();
              }}
              className="w-full py-3 rounded-full border border-[#ff5442] text-[#ff5442] text-sm font-extrabold bg-white"
            >
              ⏻ Log out
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM NAVIGATION BAR */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-slate-200 z-30 grid grid-cols-5 items-center py-1.5 px-1">
        <button
          type="button"
          onClick={() => {
            playTone('nav');
            onTabChange('home');
          }}
          className={`flex flex-col items-center justify-center py-1 ${
            activeTab === 'home' ? 'text-[#ff5442]' : 'text-slate-400'
          }`}
        >
          <span className="text-lg leading-none">🏠</span>
          <span className={`text-[10px] mt-1 ${activeTab === 'home' ? 'font-extrabold' : 'font-bold'}`}>Home</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('nav');
            onTabChange('activity');
          }}
          className={`flex flex-col items-center justify-center py-1 ${
            activeTab === 'activity' ? 'text-[#ff5442]' : 'text-slate-400'
          }`}
        >
          <span className="text-lg leading-none">🛍️</span>
          <span className={`text-[10px] mt-1 ${activeTab === 'activity' ? 'font-extrabold' : 'font-bold'}`}>Activity</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('bonus');
            onOpenSpin();
          }}
          className="flex flex-col items-center justify-center -mt-5"
        >
          <div className="w-12 h-12 rounded-full coral-grad border-2 border-white flex items-center justify-center text-xl text-white shadow-lg">
            🎡
          </div>
          <span className="text-[9px] font-extrabold text-[#ff5442] mt-0.5">Get ₹500</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('nav');
            onTabChange('promo');
          }}
          className={`flex flex-col items-center justify-center py-1 ${
            activeTab === 'promo' ? 'text-[#ff5442]' : 'text-slate-400'
          }`}
        >
          <span className="text-lg leading-none">💎</span>
          <span className={`text-[10px] mt-1 ${activeTab === 'promo' ? 'font-extrabold' : 'font-bold'}`}>Promotion</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTone('nav');
            onTabChange('account');
          }}
          className={`flex flex-col items-center justify-center py-1 ${
            activeTab === 'account' ? 'text-[#ff5442]' : 'text-slate-400'
          }`}
        >
          <span className="text-lg leading-none">😊</span>
          <span className={`text-[10px] mt-1 ${activeTab === 'account' ? 'font-extrabold' : 'font-bold'}`}>Account</span>
        </button>
      </nav>
    </div>
  );
};
