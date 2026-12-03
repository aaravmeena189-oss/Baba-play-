import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { ToneType } from '../utils/audio';

interface SliderCaptchaModalProps {
  onVerified: (captchaId: string, captchaToken: string) => void;
  onClose: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
  playTone: (type: ToneType) => void;
}

interface CaptchaData {
  captchaId: string;
  width: number;
  height: number;
  pieceSize: number;
  targetY: number;
  bgDataUrl: string;
  pieceDataUrl: string;
}

const HANDLE_WIDTH = 44;
const PIECE_START_X = 12;

export const SliderCaptchaModal: React.FC<SliderCaptchaModalProps> = ({
  onVerified,
  onClose,
  notify,
  playTone,
}) => {
  const [puzzle, setPuzzle] = useState<CaptchaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sliderX, setSliderX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'err'>('idle');
  const [statusMsg, setStatusMsg] = useState('Hold and slide');

  const trackRef = useRef<HTMLDivElement | null>(null);
  const startClientXRef = useRef(0);
  const startSliderXRef = useRef(0);
  const sliderXRef = useRef(0);

  const loadPuzzle = useCallback(async () => {
    setLoading(true);
    setSliderX(0);
    sliderXRef.current = 0;
    setStatus('idle');
    setStatusMsg('Hold and slide');
    try {
      const data = await api.getCaptcha();
      setPuzzle(data);
    } catch (err: any) {
      notify(err.message || 'Could not load security puzzle', 'err');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadPuzzle();
  }, [loadPuzzle]);

  const getTrackBounds = () => {
    const trackWidth = trackRef.current?.getBoundingClientRect().width || 310;
    const maxSliderX = Math.max(1, trackWidth - HANDLE_WIDTH);
    return { trackWidth, maxSliderX };
  };

  const computePieceX = (currentSliderX: number): number => {
    if (!puzzle) return PIECE_START_X;
    const { maxSliderX } = getTrackBounds();
    const maxPieceTravel = puzzle.width - puzzle.pieceSize - PIECE_START_X;
    return PIECE_START_X + (currentSliderX / maxSliderX) * maxPieceTravel;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (loading || !puzzle || status === 'checking' || status === 'ok') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setStatus('idle');
    setStatusMsg('Hold and slide');
    startClientXRef.current = e.clientX;
    startSliderXRef.current = sliderXRef.current;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const { maxSliderX } = getTrackBounds();
    const delta = e.clientX - startClientXRef.current;
    const nextX = Math.max(0, Math.min(maxSliderX, startSliderXRef.current + delta));
    sliderXRef.current = nextX;
    setSliderX(nextX);
  };

  const handlePointerUp = async () => {
    if (!dragging || !puzzle) return;
    setDragging(false);
    const currentX = sliderXRef.current;
    if (currentX < 10) {
      sliderXRef.current = 0;
      setSliderX(0);
      return;
    }

    const pieceX = Math.round(computePieceX(currentX));
    setStatus('checking');
    setStatusMsg('Verifying...');

    try {
      const res = await api.verifyCaptcha(puzzle.captchaId, pieceX);
      setStatus('ok');
      setStatusMsg('Verified ✓');
      playTone('captchaOk');
      window.setTimeout(() => {
        onVerified(puzzle.captchaId, res.captchaToken);
      }, 320);
    } catch (err: any) {
      setStatus('err');
      setStatusMsg('Try again');
      playTone('err');
      notify(err.message || 'Slide piece into the slot', 'err');
      window.setTimeout(() => {
        loadPuzzle();
      }, 650);
    }
  };

  const currentPieceX = computePieceX(sliderX);

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[310px] bg-white rounded-lg overflow-hidden shadow-2xl border border-slate-200 select-none"
      >
        {/* Scenic Puzzle Viewport */}
        <div className="relative w-full h-[185px] bg-slate-800 overflow-hidden">
          {loading || !puzzle ? (
            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-300">
              Loading security check...
            </div>
          ) : (
            <>
              <img
                src={puzzle.bgDataUrl}
                alt="Security Verification Puzzle"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-fill pointer-events-none"
              />
              <img
                src={puzzle.pieceDataUrl}
                alt="Puzzle Piece"
                referrerPolicy="no-referrer"
                draggable={false}
                className="absolute pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                style={{
                  width: `${(puzzle.pieceSize / puzzle.width) * 100}%`,
                  height: `${(puzzle.pieceSize / puzzle.height) * 100}%`,
                  top: `${(puzzle.targetY / puzzle.height) * 100}%`,
                  left: `${(currentPieceX / puzzle.width) * 100}%`,
                }}
              />
            </>
          )}
        </div>

        {/* Slider Track */}
        <div
          ref={trackRef}
          className={`relative h-11 w-full border-y flex items-center justify-center touch-none transition-colors ${
            status === 'ok'
              ? 'bg-emerald-50 border-emerald-200'
              : status === 'err'
              ? 'bg-rose-50 border-rose-200'
              : 'bg-[#f1f2f5] border-slate-200'
          }`}
        >
          {/* Progress Trail */}
          <div
            className={`absolute left-0 top-0 bottom-0 pointer-events-none ${
              status === 'ok'
                ? 'bg-emerald-400/30'
                : status === 'err'
                ? 'bg-rose-400/30'
                : 'bg-[#ff5442]/15'
            }`}
            style={{ width: `${sliderX + HANDLE_WIDTH / 2}px` }}
          />

          <span
            className={`relative z-10 text-xs font-semibold pointer-events-none ${
              status === 'ok'
                ? 'text-emerald-700 font-extrabold'
                : status === 'err'
                ? 'text-rose-600 font-extrabold'
                : 'text-slate-600'
            }`}
          >
            {sliderX < 18 || status !== 'idle' ? statusMsg : ''}
          </span>

          {/* Draggable Handle */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ transform: `translateX(${sliderX}px)`, width: `${HANDLE_WIDTH}px` }}
            className={`absolute left-0 top-0 bottom-0 z-20 flex items-center justify-center border-r cursor-grab active:cursor-grabbing touch-none shadow-xs transition-colors ${
              status === 'ok'
                ? 'bg-emerald-500 text-white border-emerald-600'
                : status === 'err'
                ? 'bg-rose-500 text-white border-rose-600'
                : dragging
                ? 'bg-[#ff5442] text-white border-[#ff5442]'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <span className="text-base font-black leading-none tracking-tighter">
              {status === 'ok' ? '✓' : status === 'err' ? '✕' : '»'}
            </span>
          </div>
        </div>

        {/* Bottom Refresh & Close Footer */}
        <div className="h-9 px-3 bg-white flex items-center justify-between text-slate-400">
          <button
            type="button"
            onClick={() => {
              playTone('tap');
              loadPuzzle();
            }}
            disabled={loading || status === 'ok'}
            className="text-base font-bold hover:text-slate-600 p-1 disabled:opacity-40"
            title="Refresh puzzle"
          >
            ↻
          </button>
          <span className="text-[10px] font-semibold text-slate-400">Security verification</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold hover:text-slate-600 p-1"
            title="Cancel"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
};
