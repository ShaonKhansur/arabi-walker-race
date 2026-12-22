import React, { useState, useEffect } from 'react';
import { GameMode, GameStateUpdate } from '../game/GameScene';
import { SoundManager } from '../game/SoundManager';
import { Volume2, VolumeX, RotateCcw, Compass, Maximize, Minimize, Download } from 'lucide-react';

interface HUDOverlayProps {
  currentMode: GameMode;
  gameState: GameStateUpdate;
  highScore: number;
  isInstallable?: boolean;
  onInstallClick?: () => void;
  onOpenModeSelect: () => void;
  onRestart: () => void;
  onJump?: () => void;
}

export const HUDOverlay: React.FC<HUDOverlayProps> = ({
  currentMode,
  gameState,
  highScore,
  isInstallable,
  onInstallClick,
  onOpenModeSelect,
  onRestart,
  onJump,
}) => {
  const [isMuted, setIsMuted] = useState(SoundManager.getInstance().getMuted());
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [activeSpeech, setActiveSpeech] = useState<{
    character: 'anam' | 'araf' | 'adiba' | 'arabi';
    text: string;
  } | null>(null);

  const activeMode = currentMode || gameState.mode;

  // Listen to orientation / window resize
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    SoundManager.getInstance().ensureContext();
    try {
      if (!document.fullscreenElement) {
        const docEl = document.documentElement as any;
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        }
        const orient = screen.orientation as any;
        if (orient && orient.lock) {
          await orient.lock('landscape').catch(() => {});
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      }
    } catch {
      // ignore
    }
  };

  // Update speech bubble when a new quote arrives
  useEffect(() => {
    if (gameState.speech) {
      setActiveSpeech({
        character: gameState.speech.character,
        text: gameState.speech.text,
      });

      const timer = setTimeout(() => {
        setActiveSpeech(null);
      }, 3800);

      return () => clearTimeout(timer);
    }
  }, [gameState.speech?.id]);

  const handleToggleSound = () => {
    SoundManager.getInstance().ensureContext();
    const muted = SoundManager.getInstance().toggleMute();
    setIsMuted(muted);
    if (!muted) {
      SoundManager.getInstance().playGiggle();
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between safe-area-hud md:p-6 overflow-hidden select-none font-bengali">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between w-full gap-2">
        {/* Left Stats: Score, Distance & High Score */}
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 pointer-events-auto">
          {/* Score & Distance Badge */}
          <div className="glass-panel px-2.5 py-1 sm:px-4 sm:py-1.5 md:px-5 md:py-2 rounded-2xl shadow-xl flex items-center gap-2 sm:gap-3 border border-sky-400/30">
            <div className="flex flex-col">
              <span className="text-[10px] sm:text-xs text-sky-300 font-medium">দূরত্ব</span>
              <span className="text-base sm:text-lg md:text-2xl font-bold text-amber-300">
                {gameState.distance}{" "}
                <span className="text-[10px] sm:text-xs text-amber-200">মি.</span>
              </span>
            </div>
            <div className="h-6 sm:h-7 w-[1px] bg-slate-600/60" />
            <div className="flex flex-col">
              <span className="text-[10px] sm:text-xs text-sky-300 font-medium">পয়েন্ট</span>
              <span className="text-base sm:text-lg md:text-2xl font-bold text-white">
                {gameState.score}
              </span>
            </div>
            {highScore > 0 && (
              <>
                <div className="h-6 sm:h-7 w-[1px] bg-slate-600/60 hidden sm:block" />
                <div className="hidden sm:flex flex-col">
                  <span className="text-[10px] sm:text-xs text-amber-400 font-medium">
                    সেরা
                  </span>
                  <span className="text-base sm:text-lg md:text-xl font-bold text-amber-400">
                    {highScore}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Player Mode Pill */}
          <button
            onClick={onOpenModeSelect}
            className={`px-2.5 py-1 sm:px-3 sm:py-1.5 md:px-4 md:py-2 rounded-xl text-xs sm:text-sm font-bold shadow-lg transition-all transform active:scale-95 flex items-center gap-1.5 border ${
              activeMode === 'araf'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 border-emerald-300 text-white'
                : activeMode === 'adiba'
                ? 'bg-gradient-to-r from-pink-500 to-rose-600 border-pink-300 text-white'
                : 'bg-gradient-to-r from-indigo-500 to-purple-600 border-indigo-300 text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">
              {activeMode === 'araf'
                ? '🧒 আরাফ (৫)'
                : activeMode === 'adiba'
                ? '👧 আদিবা (৯)'
                : '👦 আনাম (১৩)'}
            </span>
            <span className="xs:hidden">
              {activeMode === 'araf' ? 'আরাফ' : activeMode === 'adiba' ? 'আদিবা' : 'আনাম'}
            </span>
          </button>

          {/* One-Tap PWA Install Button */}
          {isInstallable && (
            <button
              onClick={onInstallClick}
              className="px-2 py-1 sm:px-3 sm:py-1.5 md:px-3.5 md:py-2 rounded-xl text-xs sm:text-sm font-extrabold shadow-lg transition-all transform active:scale-95 flex items-center gap-1 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white border border-amber-300 shadow-orange-500/25 animate-pulse"
              title="মোবাইলে এক-ট্যাপে ইনস্টল করুন"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">📲 ইনস্টল</span>
            </button>
          )}
        </div>

        {/* Right Actions: Fullscreen, Sound & Restart */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {/* Fullscreen Toggle */}
          <button
            onClick={handleToggleFullscreen}
            aria-label="Fullscreen Toggle"
            className="w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full glass-panel flex items-center justify-center text-white hover:bg-slate-700/60 transition active:scale-90 shadow-md border border-white/20"
            title={isFullscreen ? 'ফুলস্ক্রিন বন্ধ' : 'ফুলস্ক্রিন করুন'}
          >
            {isFullscreen ? (
              <Minimize className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            ) : (
              <Maximize className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
            )}
          </button>

          <button
            onClick={handleToggleSound}
            aria-label="Sound Toggle"
            className="w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full glass-panel flex items-center justify-center text-white hover:bg-slate-700/60 transition active:scale-90 shadow-md border border-white/20"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
            )}
          </button>

          <button
            onClick={onRestart}
            aria-label="Restart"
            className="w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full glass-panel flex items-center justify-center text-white hover:bg-slate-700/60 transition active:scale-90 shadow-md border border-white/20"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
          </button>
        </div>
      </div>

      {/* Center Zone: Live Race Status Bar + Dynamic Cartoon Speech Bubble */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {/* Live Arabi Boost & Chase Status Bar */}
        <div className="flex items-center gap-2 flex-wrap justify-center">
          {/* Arabi Milk Boost Progress */}
          <div className="glass-panel px-2.5 py-1 rounded-full border border-sky-400/30 flex items-center gap-2 shadow-lg">
            <span className="text-[11px] sm:text-xs font-bold text-sky-200">
              🍼 আরাবি বুস্ট
            </span>
            <div className="w-20 sm:w-28 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  gameState.arabiBoost >= 80
                    ? 'bg-gradient-to-r from-rose-500 to-red-500 animate-pulse'
                    : gameState.arabiBoost >= 50
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : 'bg-gradient-to-r from-cyan-400 to-sky-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, gameState.arabiBoost))}%` }}
              />
            </div>
            <span
              className={`text-[11px] sm:text-xs font-extrabold tabular-nums ${
                gameState.arabiBoost >= 80
                  ? 'text-rose-400'
                  : gameState.arabiBoost >= 50
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }`}
            >
              {gameState.arabiBoost}%
            </span>
          </div>

          {/* Gap to Arabi */}
          <div className="glass-panel px-2.5 py-1 rounded-full border border-emerald-400/30 flex items-center gap-1 shadow-lg">
            <span className="text-[11px] sm:text-xs font-bold text-emerald-300">
              🎯 বাকি: {gameState.distanceToArabi} মি.
            </span>
          </div>

          {/* Live Speed / Combo Status Pill */}
          {gameState.playerStatus === 'slow' && (
            <div className="px-2.5 py-1 rounded-full bg-rose-500/85 border border-rose-300 text-white text-[11px] sm:text-xs font-extrabold shadow-lg animate-pulse">
              🐢 স্লো ডাউন!
            </div>
          )}
          {gameState.playerStatus === 'boost' && (
            <div className="px-2.5 py-1 rounded-full bg-amber-400/95 border border-yellow-200 text-slate-950 text-[11px] sm:text-xs font-extrabold shadow-lg animate-bounce">
              ⚡ স্পিড আপ!
            </div>
          )}
          {gameState.combo >= 2 && gameState.playerStatus !== 'slow' && (
            <div className="px-2.5 py-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 border border-yellow-200/70 text-white text-[11px] sm:text-xs font-extrabold shadow-lg">
              🔥 {gameState.combo}x কম্বো
            </div>
          )}
        </div>

        {activeSpeech && (
          <div
            className={`transition-all duration-300 transform scale-100 animate-bounce-soft pointer-events-none z-20 ${
              activeSpeech.character === "arabi"
                ? "translate-x-12 sm:translate-x-16"
                : "-translate-x-12 sm:-translate-x-16"
            }`}
          >
            <div className="relative bg-white text-slate-800 px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl shadow-2xl border-2 border-sky-400 text-xs sm:text-sm md:text-base font-bold flex items-center gap-1.5 sm:gap-2">
              <span className="text-base sm:text-xl">
                {activeSpeech.character === 'arabi'
                  ? '👶 আরাবি:'
                  : activeSpeech.character === 'adiba'
                  ? '👧 আদিবা:'
                  : activeSpeech.character === 'anam'
                  ? '👦 আনাম:'
                  : '🧒 আরাফ:'}
              </span>
              <span className="text-slate-900">{activeSpeech.text}</span>
              <div className="absolute -bottom-2.5 left-6 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[10px] border-t-white" />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Area: Dedicated Mobile Jump Button (in portrait) or Hint Pill (in landscape) */}
      {isPortrait ? (
        <div className="w-full flex flex-col items-center gap-1.5 pb-2 pt-1 pointer-events-auto z-20">
          <button
            data-no-jump="true"
            onClick={(e) => {
              e.stopPropagation();
              onJump?.();
            }}
            className="w-11/12 max-w-sm py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 active:scale-95 text-slate-950 font-black text-base md:text-lg shadow-xl shadow-amber-500/30 border-2 border-yellow-200 flex items-center justify-center gap-2 transform transition-transform cursor-pointer"
          >
            <span className="text-2xl animate-bounce">👆</span>
            <span>লাফ দিন (JUMP)</span>
            <span className="text-xs bg-slate-950/15 text-slate-900 px-2 py-0.5 rounded-full font-bold">
              ডাবল জাম্প 🚀
            </span>
          </button>
          <span className="text-[11px] text-slate-400 font-medium">
            স্ক্রিনের যেকোনো জায়গায় ট্যাপ করলেও লাফ দিবে
          </span>
        </div>
      ) : (
        <div className="w-full flex justify-center pb-2 pointer-events-none">
          <span className="text-[11px] sm:text-xs text-slate-400/80 bg-slate-900/60 backdrop-blur-sm px-3.5 py-1 rounded-full border border-white/10 shadow-sm animate-pulse">
            👆 স্ক্রিনের যেকোনো জায়গায় ট্যাপ করে বা Space চেপে লাফ দিন
          </span>
        </div>
      )}
    </div>
  );
};
