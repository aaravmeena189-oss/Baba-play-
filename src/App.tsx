import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, getAdminToken, getUserToken, setAdminToken, setUserToken } from './services/api';
import { fireConfetti, playTone, type ToneType } from './utils/audio';
import { AuthScreen } from './components/AuthScreen';
import { LobbyShell, type LobbyTabKey } from './components/LobbyShell';
import { BankBindScreen, DepositScreen, WithdrawScreen } from './components/WalletScreens';
import { WinGoGame } from './components/WinGoGame';
import { AviatorGame } from './components/AviatorGame';
import { ChickenRoadGame } from './components/ChickenRoadGame';
import { SlotsGame } from './components/SlotsGame';
import { AdminPanel } from './components/AdminPanel';
import { SettingsCenterScreen } from './components/SettingsCenterScreen';
import { VipScreen } from './components/VipScreen';
import { FirstDepositModal } from './components/FirstDepositModal';
import {
  AdminPinModal,
  GiftRedeemModal,
  HistoryModal,
  HowToPlayModal,
  SafeModal,
  DailySpinModal,
  SupportModal,
  WingoResultModal,
  WingoWinModal,
  DepositProcessingModal,
} from './components/Modals';
import type {
  AdminLiveGameSnapshot,
  AppConfig,
  AviatorLiveState,
  DepositRecord,
  UserProfile,
  WingoModeKey,
  WingoModeState,
  WithdrawRecord,
} from './types';

type ScreenKey =
  | 'auth'
  | 'lobby'
  | 'deposit'
  | 'withdraw'
  | 'bankBind'
  | 'settings'
  | 'vip'
  | 'wingo'
  | 'aviator'
  | 'chicken'
  | 'slots'
  | 'admin';

const DEFAULT_WINGO_MODES: Record<WingoModeKey, WingoModeState> = {
  '30s': { key: '30s', label: 'WinGo 30sec', duration: 30, remaining: 25, periodSeq: 51567, prefix: '202612031000', history: [] },
  '1m': { key: '1m', label: 'WinGo 1 Min', duration: 60, remaining: 48, periodSeq: 30412, prefix: '202612031001', history: [] },
  '3m': { key: '3m', label: 'WinGo 3 Min', duration: 180, remaining: 135, periodSeq: 10894, prefix: '202612031003', history: [] },
  '5m': { key: '5m', label: 'WinGo 5 Min', duration: 300, remaining: 242, periodSeq: 8041, prefix: '202612031005', history: [] },
};

const DEFAULT_AVIATOR: AviatorLiveState = {
  phase: 'waiting',
  waitLeft: 5.0,
  mult: 1.0,
  crashAt: 2.35,
  history: [1.25, 63.87, 3.02, 3.35, 1.79, 8.6],
  myPanels: {
    1: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 1.5 },
    2: { bet: 10, active: false, queued: false, autoCashOut: false, autoCashVal: 2.0 },
  },
  totalActiveBetPool: 0,
  liveFeed: [],
};

const DEFAULT_CONFIG: AppConfig = {
  qrImage: '',
  upiId: 'babaplay@upi',
  announcement: 'For smooth withdrawals, please make sure your account details are correct before submitting!',
  supportContact: '@babaplay_official',
  supportMsg: 'Need help with Deposit, Withdrawal, or Game rules? Contact our 24/7 Official Support Desk below:',
  defaultDailyBonus: 250,
  cardImages: { aviator: '', chicken: '', wingo: '' },
  heroBanners: [],
  spinLocked: true,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenKey>('auth');
  const [lobbyTab, setLobbyTab] = useState<LobbyTabKey>('home');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [withdraws, setWithdraws] = useState<WithdrawRecord[]>([]);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [wingoModes, setWingoModes] = useState<Record<WingoModeKey, WingoModeState>>(DEFAULT_WINGO_MODES);
  const [aviator, setAviator] = useState<AviatorLiveState>(DEFAULT_AVIATOR);
  const [adminGames, setAdminGames] = useState<AdminLiveGameSnapshot | null>(null);
  const [adminRefreshSignal, setAdminRefreshSignal] = useState(0);
  const [aviatorLoading, setAviatorLoading] = useState(false);

  const [soundOn, setSoundOn] = useState(true);
  const [minimizedProcessingId, setMinimizedProcessingId] = useState<string | null>(null);
  const [chickenPlaying, setChickenPlaying] = useState(false);
  const [wingoResultPopup, setWingoResultPopup] = useState<{
    type: 'win' | 'loss';
    amount: number;
    winNum: number;
    winSize: string;
    winColors: string[];
    period: string;
    modeLabel: string;
  } | null>(null);
  const [winModalData, setWinModalData] = useState<{
    won: number;
    winNum: number;
    winSize: string;
    winColors: string[];
    period: string;
    modeLabel: string;
  } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (window.localStorage.getItem('babaplay_theme') as 'light' | 'dark') || 'light';
  });

  const handleSetTheme = (t: 'light' | 'dark') => {
    setTheme(t);
    window.localStorage.setItem('babaplay_theme', t);
    notify(`Theme set to ${t === 'dark' ? 'Black (Dark)' : 'White (Light)'}`, 'info');
  };

  // Modals & Toasts
  const [toast, setToast] = useState<{ msg: string; style: 'info' | 'win' | 'err'; visible: boolean }>({
    msg: '',
    style: 'info',
    visible: false,
  });
  const [otpToast, setOtpToast] = useState<{ code: string; target: 'login' | 'register'; visible: boolean }>({
    code: '',
    target: 'login',
    visible: false,
  });
  const [otpAutoFillSignal, setOtpAutoFillSignal] = useState<{
    target: 'login' | 'register';
    code: string;
    seq: number;
  } | null>(null);

  const [adminPinOpen, setAdminPinOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  const [firstDepositOpen, setFirstDepositOpen] = useState(false);
  const [giftRedeemOpen, setGiftRedeemOpen] = useState(false);
  const [noMoreToday, setNoMoreToday] = useState(false);
  const [historyType, setHistoryType] = useState<'game' | 'tx' | 'deposit' | 'withdraw' | null>(null);

  const [initialInvite, setInitialInvite] = useState('');
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const wsRef = useRef<WebSocket | null>(null);

  const notify = useCallback((msg: string, style: 'info' | 'win' | 'err' = 'info') => {
    setToast({ msg, style, visible: true });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2400);
  }, []);

  const triggerTone = useCallback(
    (type: ToneType) => {
      playTone(type, soundOn);
    },
    [soundOn],
  );

  const triggerConfetti = useCallback(() => {
    fireConfetti(confettiRef.current);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getUserToken()) return;
    try {
      const res = await api.getMe();
      setUser(res.user);
      setDeposits(res.deposits);
      setWithdraws(res.withdraws);
    } catch {
      // ignore transient errors
    }
  }, []);

  // Restore user session on mount
  useEffect(() => {
    const tok = getUserToken();
    if (tok) {
      api.getMe()
        .then((res) => {
          setUser(res.user);
          setDeposits(res.deposits);
          setWithdraws(res.withdraws);
          setScreen('lobby');
        })
        .catch(() => {
          setUserToken(null);
          setAdminToken(null);
        });
    }
  }, []);

  // WebSocket multi-device real-time sync
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) setInitialInvite(inv);
    if (params.get('admin') === '1' || window.location.hash === '#admin') {
      setAdminPinOpen(true);
    }

    api.getConfig().then(setConfig).catch(() => undefined);
    api.getWingoState().then((res) => setWingoModes(res.modes)).catch(() => undefined);

    let closedByCleanup = false;
    let reconnectTimer: number | undefined;

    const connectWs = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const uTok = getUserToken();
      const wsUrl = `${proto}//${window.location.host}/ws${uTok ? `?token=${encodeURIComponent(uTok)}` : ''}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        const tok = getUserToken();
        const adm = getAdminToken();
        if (tok || adm) {
          ws.send(JSON.stringify({ type: 'auth', token: tok, adminToken: adm }));
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { event: string; data: any };
          if (msg.event === 'config:sync') {
            setConfig(msg.data);
          } else if (msg.event === 'wingo:tick') {
            setWingoModes(msg.data.modes);
          } else if (msg.event === 'aviator:tick') {
            setAviator(msg.data);
          } else if (msg.event === 'user:sync') {
            setUser(msg.data);
          } else if (msg.event === 'wingo:win') {
            playTone('win', soundOn);
            fireConfetti(confettiRef.current);
            setWinModalData(msg.data);
            notify(
              `🎉 YOU WON +₹${Number(msg.data.won).toFixed(2)}! Number: ${msg.data.winNum} (${msg.data.winSize})`,
              'win',
            );
          } else if (msg.event === 'aviator:cashed') {
            playTone('win', soundOn);
            notify(`Auto Cashed Out +₹${msg.data.winAmt} @ ${Number(msg.data.mult).toFixed(2)}x!`, 'win');
          } else if (msg.event === 'admin:games') {
            setAdminGames(msg.data);
          } else if (msg.event === 'admin:refresh') {
            setAdminRefreshSignal((s) => s + 1);
          }
        } catch {
          // ignore malformed ws frame
        }
      };

      ws.onerror = () => {
        // handled via onclose reconnect
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connectWs, 1500);
        }
      };
    };

    connectWs();

    return () => {
      closedByCleanup = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [notify, soundOn]);

  const sendWsAuth = () => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'auth', token: getUserToken(), adminToken: getAdminToken() }));
    }
  };

  const handleAuthenticated = (token: string, profile: UserProfile, adminToken?: string) => {
    setUserToken(token);
    if (adminToken) {
      setAdminToken(adminToken);
    }
    setUser(profile);
    sendWsAuth();
    refreshMe();
    setScreen('lobby');
    setLobbyTab('home');

    const todayKey = new Date().toISOString().slice(0, 10);
    const storageKey = `babaplay_fd_hide_${profile.mobile}`;
    const muted = window.localStorage.getItem(storageKey) === todayKey;
    setNoMoreToday(muted);
    if (!muted) {
      setFirstDepositOpen(true);
    }
  };

  const handleToggleNoMoreToday = (checked: boolean) => {
    setNoMoreToday(checked);
    if (!user) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const storageKey = `babaplay_fd_hide_${user.mobile}`;
    if (checked) {
      window.localStorage.setItem(storageKey, todayKey);
    } else {
      window.localStorage.removeItem(storageKey);
    }
  };

  const handleAdminUnlocked = (token: string) => {
    setAdminToken(token);
    setAdminPinOpen(false);
    sendWsAuth();
    setScreen('admin');
    notify('Admin Panel Unlocked!', 'win');
  };

  const handleClaimDaily = async () => {
    try {
      const res = await api.claimDaily();
      setUser(res.user);
      triggerTone('win');
      triggerConfetti();
      notify(`+₹${res.bonus} Daily Bonus Claimed!`, 'win');
    } catch (err: any) {
      notify(err.message, 'info');
    }
  };

  const handleOpenHistory = async (type: 'game' | 'tx' | 'deposit' | 'withdraw') => {
    await refreshMe();
    setHistoryType(type);
  };

  const handleLogout = () => {
    setUserToken(null);
    setAdminToken(null);
    setUser(null);
    setScreen('auth');
    notify('Logged out', 'info');
  };

  const backToLobby = () => {
    if (chickenPlaying) {
      notify('Finish or Cash Out your active Chicken Road round first!', 'err');
      return;
    }
    setScreen(user ? 'lobby' : 'auth');
  };

  return (
    <>
      <canvas ref={confettiRef} className="fixed inset-0 pointer-events-none z-[95]" />

      <div className={`app-shell ${theme === 'dark' ? 'theme-dark' : ''}`}>
        {/* SMS OTP TOAST */}
        <div
          className={`fixed top-3 left-1/2 -translate-x-1/2 z-[85] w-[92%] max-w-[400px] transition-all duration-300 ${
            otpToast.visible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-6 pointer-events-none'
          }`}
        >
          <div className="rounded-2xl bg-slate-900 border border-amber-400 p-3.5 shadow-2xl flex items-center justify-between gap-3 text-white">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">SMS • BABA PLAY OTP</div>
              <div className="text-xs text-slate-200 mt-0.5">
                Verification Code:{' '}
                <span className="font-black text-white tracking-widest text-sm">{otpToast.code}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setOtpAutoFillSignal((prev) => ({
                  target: otpToast.target,
                  code: otpToast.code,
                  seq: (prev?.seq || 0) + 1,
                }));
                setOtpToast((t) => ({ ...t, visible: false }));
                notify('OTP Auto-Filled!', 'win');
              }}
              className="btn-coral px-3 py-1.5 rounded-xl text-white font-extrabold text-xs shrink-0"
            >
              Auto-Fill
            </button>
          </div>
        </div>

        {/* GENERAL TOAST */}
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-[100] pointer-events-none transition-opacity duration-200 w-[88%] max-w-[380px] ${
            toast.visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-center shadow-xl border ${
              toast.style === 'win'
                ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                : toast.style === 'err'
                ? 'bg-rose-950/95 border-rose-400 text-rose-200'
                : 'bg-slate-900/95 border-amber-400/60 text-amber-200'
            }`}
          >
            {toast.msg}
          </div>
        </div>

        {/* SCREENS */}
        {screen === 'auth' && (
          <AuthScreen
            initialInviteCode={initialInvite}
            onAuthenticated={handleAuthenticated}
            onOpenAdminGate={() => setAdminPinOpen(true)}
            onShowOtpToast={(code, target) => setOtpToast({ code, target, visible: true })}
            otpAutoFillSignal={otpAutoFillSignal}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'lobby' && user && (
          <LobbyShell
            user={user}
            config={config}
            activeTab={lobbyTab}
            onTabChange={setLobbyTab}
            onOpenGame={(g) => {
              if (g === 'aviator') {
                setAviatorLoading(true);
                setTimeout(() => {
                  setAviatorLoading(false);
                  setScreen('aviator');
                }, 1500);
              } else {
                setScreen(g);
              }
            }}
            onOpenDeposit={() => setScreen('deposit')}
            onOpenWithdraw={() => setScreen('withdraw')}
            onOpenSettings={() => setScreen('settings')}
            onOpenVip={() => setScreen('vip')}
            onOpenFirstDeposit={() => setFirstDepositOpen(true)}
            onOpenGiftRedeem={() => setGiftRedeemOpen(true)}
            onOpenAdminGate={() => setAdminPinOpen(true)}
            onOpenSpin={() => setSpinOpen(true)}
            onOpenSupport={() => setSupportOpen(true)}
            onOpenSafe={() => setSafeOpen(true)}
            onOpenHistory={handleOpenHistory}
            onOpenHowToPlay={() => setHowToPlayOpen(true)}
            onClaimDaily={handleClaimDaily}
            onShuffleAvatar={async () => {
              try {
                const res = await api.shuffleAvatar();
                setUser(res.user);
                triggerTone('tap');
                notify('Profile photo updated!', 'win');
              } catch (err: any) {
                triggerTone('err');
                notify(err.message, 'err');
              }
            }}
            onRefreshWallet={async () => {
              triggerTone('wallet');
              await refreshMe();
              notify('Balance Refreshed', 'info');
            }}
            onLogout={handleLogout}
            playTone={triggerTone}
            notify={notify}
          />
        )}

        {screen === 'deposit' && user && (
          <DepositScreen
            user={user}
            config={config}
            onBack={backToLobby}
            onUserUpdated={setUser}
            onOpenHistory={() => handleOpenHistory('deposit')}
            onRefreshWallet={async () => {
              await refreshMe();
              notify('Balance Refreshed', 'info');
            }}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'withdraw' && user && (
          <WithdrawScreen
            user={user}
            onBack={backToLobby}
            onOpenBankBind={() => setScreen('bankBind')}
            onOpenHistory={() => handleOpenHistory('withdraw')}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'bankBind' && user && (
          <BankBindScreen
            user={user}
            onBackToWithdraw={() => setScreen('withdraw')}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'settings' && user && (
          <SettingsCenterScreen
            user={user}
            theme={theme}
            onSetTheme={handleSetTheme}
            onBack={() => setScreen('lobby')}
            onUserUpdated={setUser}
            onOpenSupport={() => setSupportOpen(true)}
            notify={notify}
          />
        )}

        {screen === 'vip' && user && (
          <VipScreen
            user={user}
            onBack={() => setScreen('lobby')}
            onUserUpdated={setUser}
            onOpenSupport={() => setSupportOpen(true)}
            notify={notify}
          />
        )}

        {screen === 'wingo' && user && (
          <WinGoGame
            user={user}
            modes={wingoModes}
            soundOn={soundOn}
            onToggleSound={() => setSoundOn((s) => !s)}
            onBack={backToLobby}
            onOpenWithdraw={() => setScreen('withdraw')}
            onOpenDeposit={() => setScreen('deposit')}
            onOpenHowToPlay={() => setHowToPlayOpen(true)}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'aviator' && user && (
          <AviatorGame
            user={user}
            aviator={aviator}
            soundOn={soundOn}
            onToggleSound={() => setSoundOn((s) => !s)}
            onBack={backToLobby}
            onOpenDeposit={() => setScreen('deposit')}
            onUserUpdated={setUser}
            onAviatorUpdated={setAviator}
            notify={notify}
            playTone={triggerTone}
          />
        )}

        {screen === 'chicken' && user && (
          <ChickenRoadGame
            user={user}
            onBack={backToLobby}
            onOpenDeposit={() => setScreen('deposit')}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
            onConfetti={triggerConfetti}
            onPlayingChange={setChickenPlaying}
          />
        )}

        {screen === 'slots' && user && (
          <SlotsGame
            user={user}
            soundOn={soundOn}
            onToggleSound={() => setSoundOn((s) => !s)}
            onBack={backToLobby}
            onOpenDeposit={() => setScreen('deposit')}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
            onConfetti={triggerConfetti}
          />
        )}

        {screen === 'admin' && (
          <AdminPanel
            liveGames={adminGames}
            refreshSignal={adminRefreshSignal}
            onExit={() => setScreen(user ? 'lobby' : 'auth')}
            onConfigUpdated={setConfig}
            notify={notify}
          />
        )}

        {/* MODALS */}
        {supportOpen && <SupportModal config={config} onClose={() => setSupportOpen(false)} />}
        {howToPlayOpen && <HowToPlayModal onClose={() => setHowToPlayOpen(false)} />}
        {historyType && user && (
          <HistoryModal
            type={historyType}
            user={user}
            deposits={deposits}
            withdraws={withdraws}
            onClose={() => setHistoryType(null)}
            notify={notify}
          />
        )}
        {spinOpen && user && (
          <DailySpinModal
            user={user}
            config={config}
            onUserUpdated={setUser}
            onClose={() => setSpinOpen(false)}
            notify={notify}
            playTone={triggerTone}
            onConfetti={triggerConfetti}
          />
        )}
        {safeOpen && user && (
          <SafeModal
            user={user}
            onUserUpdated={setUser}
            onClose={() => setSafeOpen(false)}
            notify={notify}
          />
        )}
        {adminPinOpen && (
          <AdminPinModal
            onUnlocked={handleAdminUnlocked}
            onClose={() => setAdminPinOpen(false)}
            notify={notify}
          />
        )}
        {firstDepositOpen && user && screen === 'lobby' && (
          <FirstDepositModal
            user={user}
            noMoreToday={noMoreToday}
            onToggleNoMoreToday={handleToggleNoMoreToday}
            onOpenDeposit={() => {
              setFirstDepositOpen(false);
              setScreen('deposit');
            }}
            onOpenActivity={() => {
              setFirstDepositOpen(false);
              setScreen('lobby');
              setLobbyTab('activity');
            }}
            onClose={() => setFirstDepositOpen(false)}
            onUserUpdated={setUser}
            notify={notify}
            playTone={triggerTone}
            onConfetti={triggerConfetti}
          />
        )}
        {giftRedeemOpen && user && (
          <GiftRedeemModal
            user={user}
            onUserUpdated={setUser}
            onClose={() => setGiftRedeemOpen(false)}
            notify={notify}
            playTone={triggerTone}
            onConfetti={triggerConfetti}
          />
        )}

        {(() => {
          const activeProcessingDeposit = deposits.find(
            (d) => d.status === 'Pending' && d.utr && d.utr.length === 12
          );
          if (activeProcessingDeposit && minimizedProcessingId !== activeProcessingDeposit.id) {
            return (
              <DepositProcessingModal
                deposit={activeProcessingDeposit}
                onClose={() => setMinimizedProcessingId(activeProcessingDeposit.id)}
                notify={notify}
              />
            );
          }
          return null;
        })()}

        {winModalData && (
          <WingoWinModal
            {...winModalData}
            onClose={() => setWinModalData(null)}
          />
        )}

        {aviatorLoading && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 space-y-6">
            <div className="relative w-28 h-28 rounded-3xl bg-gradient-to-tr from-rose-600 via-amber-500 to-emerald-500 p-1 flex items-center justify-center animate-pulse shadow-2xl shadow-rose-500/35">
              <div className="w-full h-full bg-slate-950 rounded-[22px] flex flex-col items-center justify-center space-y-2">
                <span className="text-4xl animate-bounce">✈️</span>
                <span className="text-[10px] font-black text-amber-400 tracking-wider">AVIATOR</span>
              </div>
            </div>
            <div className="text-center space-y-1.5">
              <h2 className="text-lg font-black text-white tracking-wide">Preparing Flight Takeoff...</h2>
              <p className="text-xs text-slate-400">Loading high-altitude servers and multipliers ✈️</p>
            </div>
            <div className="w-48 h-2 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
              <div className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 rounded-full animate-pulse" style={{ width: '100%' }} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
