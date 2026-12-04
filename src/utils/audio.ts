export type ToneType =
  | 'hop'
  | 'takeoff'
  | 'safe'
  | 'win'
  | 'crash'
  | 'tap'
  | 'nav'
  | 'otp'
  | 'captchaOk'
  | 'coin'
  | 'bonus'
  | 'wallet'
  | 'registerSuccess'
  | 'err';

let audioCtx: AudioContext | null = null;

export function playTone(type: ToneType, enabled: boolean) {
  if (!enabled) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  const now = audioCtx.currentTime;

  const schedule = (
    oscType: OscillatorType,
    freqs: Array<[number, number]>,
    duration: number,
    vol = 0.14,
  ) => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = oscType;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    freqs.forEach(([f, offset], i) => {
      if (i === 0) osc.frequency.setValueAtTime(f, now + offset);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(20, f), now + offset);
    });
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + duration);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  };

  if (type === 'hop' || type === 'takeoff') {
    schedule('sine', [[320, 0], [680, 0.14]], 0.15, 0.14);
  } else if (type === 'safe' || type === 'win') {
    schedule('triangle', [[580, 0], [880, 0.08]], 0.22, 0.15);
  } else if (type === 'crash' || type === 'err') {
    schedule('sawtooth', [[type === 'crash' ? 180 : 210, 0], [type === 'crash' ? 42 : 120, 0.2]], type === 'crash' ? 0.35 : 0.2, 0.14);
  } else if (type === 'tap') {
    schedule('sine', [[560, 0], [720, 0.04]], 0.05, 0.08);
  } else if (type === 'nav') {
    schedule('triangle', [[440, 0], [620, 0.05]], 0.06, 0.08);
  } else if (type === 'otp') {
    schedule('sine', [[784, 0], [1046, 0.09], [1318, 0.17]], 0.2, 0.12);
  } else if (type === 'captchaOk') {
    schedule('triangle', [[660, 0], [990, 0.07], [1320, 0.14]], 0.2, 0.14);
  } else if (type === 'coin') {
    schedule('sine', [[1180, 0], [1760, 0.07]], 0.16, 0.12);
  } else if (type === 'wallet') {
    schedule('triangle', [[740, 0], [1110, 0.08]], 0.14, 0.11);
  } else if (type === 'bonus') {
    schedule('triangle', [[523, 0], [659, 0.07], [784, 0.14], [1046, 0.22]], 0.28, 0.15);
  } else if (type === 'registerSuccess') {
    schedule('triangle', [[523, 0], [659, 0.08], [784, 0.16], [1046, 0.24], [1318, 0.32]], 0.4, 0.16);
  }
}

export function fireConfetti(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#ff5442', '#f59e0b', '#10b981', '#3b82f6', '#a855f7'];
  const parts = Array.from({ length: 50 }, () => ({
    x: canvas.width / 2,
    y: canvas.height * 0.45,
    vx: (Math.random() - 0.5) * 14,
    vy: (Math.random() - 1.1) * 13,
    s: Math.random() * 7 + 4,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  let frame = 0;
  function loop() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.45;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.s, p.s * 0.6);
    });
    if (++frame < 60) {
      requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(loop);
}

export function cleanMobile(v: string): string | null {
  const d = (v || '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export const DEFAULT_QR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <rect width="200" height="200" fill="#ffffff"/>
      <rect x="20" y="20" width="50" height="50" fill="none" stroke="#000" stroke-width="8"/>
      <rect x="34" y="34" width="22" height="22" fill="#000"/>
      <rect x="130" y="20" width="50" height="50" fill="none" stroke="#000" stroke-width="8"/>
      <rect x="144" y="34" width="22" height="22" fill="#000"/>
      <rect x="20" y="130" width="50" height="50" fill="none" stroke="#000" stroke-width="8"/>
      <rect x="34" y="144" width="22" height="22" fill="#000"/>
      <rect x="88" y="32" width="10" height="10" fill="#000"/>
      <rect x="106" y="48" width="10" height="10" fill="#000"/>
      <rect x="88" y="64" width="12" height="12" fill="#000"/>
      <rect x="136" y="136" width="16" height="16" fill="#000"/>
      <rect x="160" y="156" width="16" height="16" fill="#000"/>
      <text x="100" y="106" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#ff5442">BABA PLAY UPI</text>
    </svg>`,
  );
