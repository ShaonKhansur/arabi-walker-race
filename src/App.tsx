import React, { useState, useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { PhaserGame } from './game/PhaserGame';
import { GameMode, GameStateUpdate, GameScene } from './game/GameScene';
import { HUDOverlay } from './components/HUDOverlay';
import { ModeSelectModal } from './components/ModeSelectModal';
import { GameOverModal } from './components/GameOverModal';
import { OrientationPrompt } from './components/OrientationPrompt';
import { IOSInstallModal } from './components/IOSInstallModal';
import { InAppBrowserGuideModal } from './components/InAppBrowserGuideModal';
import { SoundManager } from './game/SoundManager';
import { usePWAInstall } from './hooks/usePWAInstall';

export const App: React.FC = () => {
  const [mode, setMode] = useState<GameMode>('araf');
  const [isModeModalOpen, setIsModeModalOpen] = useState<boolean>(true); // Open on first load
  const [hasGameStarted, setHasGameStarted] = useState<boolean>(false);
  const [isGameOverModalOpen, setIsGameOverModalOpen] = useState<boolean>(false);
  const [gameOverWinner, setGameOverWinner] = useState<'player' | 'arabi'>('player');
  const [lastScore, setLastScore] = useState<number>(0);
  const [lastDistance, setLastDistance] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [isNewHigh, setIsNewHigh] = useState<boolean>(false);

  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInApp,
    inAppBrowserName,
    showIOSGuide,
    setShowIOSGuide,
    showInAppGuide,
    setShowInAppGuide,
    triggerInstall,
  } = usePWAInstall();

  const [gameState, setGameState] = useState<GameStateUpdate>({
    score: 0,
    distance: 0,
    distanceToArabi: 20,
    arabiBoost: 0,
    combo: 0,
    playerStatus: 'normal',
    mode: 'araf',
    speech: null,
  });

  const gameRef = useRef<Phaser.Game | null>(null);
  const highScoreRef = useRef<number>(0);
  const modeBeforeModalRef = useRef<GameMode>('araf');

  // Load high score from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('arabi_walker_high_score');
      if (saved) {
        const parsed = parseInt(saved, 10);
        setHighScore(parsed);
        highScoreRef.current = parsed;
      }
    } catch {
      // localStorage may fail in private mode
    }
  }, []);

  const handleGameOver = (finalScore: number, finalDistance: number, winner: 'player' | 'arabi' = 'player') => {
    setLastScore(finalScore);
    setLastDistance(finalDistance);
    setGameOverWinner(winner);

    if (finalScore > highScoreRef.current) {
      highScoreRef.current = finalScore;
      setHighScore(finalScore);
      setIsNewHigh(true);
      try {
        localStorage.setItem('arabi_walker_high_score', finalScore.toString());
      } catch {
        // ignore
      }
    } else {
      setIsNewHigh(false);
    }

    setIsModeModalOpen(false);
    setIsGameOverModalOpen(true);
  };

  // Global event listener fallback to guarantee game-over modal always triggers
  useEffect(() => {
    const onGameOverEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ score: number; distance: number; winner: 'player' | 'arabi' }>).detail;
      if (detail) {
        handleGameOver(detail.score, detail.distance, detail.winner);
      }
    };
    window.addEventListener('arabi-game-over', onGameOverEvent);
    return () => window.removeEventListener('arabi-game-over', onGameOverEvent);
  }, [highScore]);

  const handleStateUpdate = (newState: GameStateUpdate) => {
    setGameState((prev) => ({
      ...newState,
      speech: newState.speech || prev.speech,
    }));
  };

  const handleStartGame = () => {
    setIsGameOverModalOpen(false);
    setIsModeModalOpen(false);
    const wasStarted = hasGameStarted;
    setHasGameStarted(true);
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        if (!wasStarted) {
          scene.startGame();
        } else if (mode !== modeBeforeModalRef.current) {
          // Player switched character mid-game -> start fresh round with new character
          scene.setMode(mode);
          scene.restartGame(true);
        } else {
          scene.resumeGame();
        }
      }
    }
  };

  const handleSelectModeAndRestart = (newMode: GameMode) => {
    setMode(newMode);
    setGameState((prev) => ({ ...prev, mode: newMode }));
    setIsGameOverModalOpen(false);
    setIsModeModalOpen(false);
    setHasGameStarted(true);
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        scene.setMode(newMode);
        scene.restartGame(true);
      }
    }
  };

  const handleRestart = () => {
    setIsGameOverModalOpen(false);
    setIsModeModalOpen(false);
    setHasGameStarted(true);
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        scene.restartGame(true);
      }
    }
  };

  const handleSelectMode = (newMode: GameMode) => {
    setMode(newMode);
    setGameState((prev) => ({ ...prev, mode: newMode }));
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        scene.setMode(newMode);
      }
    }
  };

  const handleOpenModeSelect = () => {
    modeBeforeModalRef.current = mode;
    setIsModeModalOpen(true);
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        scene.pauseGame();
      }
    }
  };

  const handleJump = () => {
    if (isModeModalOpen || isGameOverModalOpen) return;
    SoundManager.getInstance().ensureContext();
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene && typeof scene.playerJump === 'function') {
        scene.playerJump();
      }
    }
  };

  const handleScreenTap = (e: React.PointerEvent) => {
    // Only jump if game is started and modal is not open
    if (isModeModalOpen || isGameOverModalOpen) return;
    SoundManager.getInstance().ensureContext();

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('button') ||
        target.closest('[data-no-jump]') ||
        target.closest('.modal-content') ||
        target.closest('input'))
    ) {
      return;
    }

    handleJump();
  };

  return (
    <div
      onPointerDown={handleScreenTap}
      className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden bg-slate-950 font-bengali touch-none select-none flex flex-col justify-between"
      style={{ overscrollBehavior: 'none' }}
    >
      {/* Phaser Canvas */}
      <PhaserGame
        mode={mode}
        onStateUpdate={handleStateUpdate}
        onGameOver={handleGameOver}
        gameRef={gameRef}
      />

      {/* React HUD Overlay */}
      <HUDOverlay
        currentMode={mode}
        gameState={gameState}
        highScore={highScore}
        isInstallable={isInstallable}
        onInstallClick={triggerInstall}
        onOpenModeSelect={handleOpenModeSelect}
        onRestart={handleRestart}
        onJump={handleJump}
      />

      {/* Mode Select Modal */}
      {isModeModalOpen && (
        <ModeSelectModal
          currentMode={mode}
          isInstallable={isInstallable}
          onInstallClick={triggerInstall}
          onSelectMode={handleSelectMode}
          onClose={handleStartGame}
        />
      )}

      {/* Game Over Modal */}
      {isGameOverModalOpen && (
        <GameOverModal
          winner={gameOverWinner}
          mode={mode}
          score={lastScore}
          distance={lastDistance}
          highScore={highScore}
          isNewHigh={isNewHigh}
          onRestart={handleRestart}
          onSelectModeAndRestart={handleSelectModeAndRestart}
          onOpenModeSelect={() => {
            setIsGameOverModalOpen(false);
            setHasGameStarted(false);
            if (gameRef.current) {
              const scene = gameRef.current.scene.getScene('GameScene') as GameScene;
              if (scene) {
                scene.restartGame(false);
              }
            }
            setIsModeModalOpen(true);
          }}
        />
      )}

      {/* Landscape Orientation Prompt on Mobile */}
      <OrientationPrompt
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isInApp={isInApp}
        inAppBrowserName={inAppBrowserName}
        isIOS={isIOS}
        onInstallClick={triggerInstall}
        onOpenInAppGuide={() => setShowInAppGuide(true)}
      />

      {/* iOS PWA Install Guide Modal (Safari) */}
      <IOSInstallModal
        isOpen={showIOSGuide}
        onClose={() => setShowIOSGuide(false)}
      />

      {/* In-App Browser (Messenger / Facebook / Instagram) Escape Guide */}
      <InAppBrowserGuideModal
        isOpen={showInAppGuide}
        onClose={() => setShowInAppGuide(false)}
        isIOS={isIOS}
        browserName={inAppBrowserName}
      />
    </div>
  );
};

