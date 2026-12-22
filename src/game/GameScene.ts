import Phaser from 'phaser';
import { SoundManager } from './SoundManager';
import { CHARACTER_CONFIGS, GAME_WORLD, GameMode } from './gameConfig';

export type { GameMode };
export type PlayerSpeedStatus = 'normal' | 'slow' | 'boost';

export interface GameStateUpdate {
  score: number;
  distance: number; // Distance player has run (meters)
  distanceToArabi: number; // Gap between Player and Arabi (meters, 0 = caught!)
  arabiBoost: number; // 0 to 100% (100% = Arabi wins!)
  combo: number; // Consecutive clean obstacle dodges
  playerStatus: PlayerSpeedStatus;
  mode: GameMode;
  speech: { character: 'anam' | 'araf' | 'adiba' | 'arabi'; text: string; id: number } | null;
}

export interface GameOverResult {
  score: number;
  distance: number;
  winner: 'player' | 'arabi';
  dodges: number;
  maxCombo: number;
  powerUps: number;
  arabiBoost: number;
}

export class GameScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.TileSprite;
  private floorMarkers: Phaser.GameObjects.Rectangle[] = [];
  private speedLinesContainer!: Phaser.GameObjects.Container;
  private speedLines: Phaser.GameObjects.Rectangle[] = [];

  private player!: Phaser.Physics.Arcade.Sprite; // The Player (Araf, Adiba, or Anam)
  private arabi!: Phaser.GameObjects.Sprite; // Arabi ahead in walker

  private playerShadow!: Phaser.GameObjects.Image;
  private arabiShadow!: Phaser.GameObjects.Image;

  // Floating Boost Bar over Arabi's Head
  private arabiBoostContainer!: Phaser.GameObjects.Container;
  private arabiBoostBg!: Phaser.GameObjects.Graphics;
  private arabiBoostGfx!: Phaser.GameObjects.Graphics;
  private arabiBoostLabel!: Phaser.GameObjects.Text;

  // Physics groups
  private ground!: Phaser.GameObjects.Rectangle;
  private thrownToys!: Phaser.Physics.Arcade.Group; // Toys Arabi flings backward
  private milkBottles!: Phaser.Physics.Arcade.Group; // Floating milk bottles Arabi drinks
  private powerUps!: Phaser.Physics.Arcade.Group; // Floating Chocolate/Star speed power-ups for player

  private gameMode: GameMode = 'araf';
  private score: number = 0;
  private totalRunDistance: number = 0;
  private arabiBoost: number = 0; // 0 to 100% — ONLY increases on milk hit!
  private comboCount: number = 0;
  private maxCombo: number = 0;
  private totalDodges: number = 0;
  private totalPowerUps: number = 0;

  private isGameOver: boolean = false;
  private hasNotifiedGameOver: boolean = false;
  private isGameStarted: boolean = false;
  private isSceneReady: boolean = false;
  private isTelegraphingThrow: boolean = false;

  // Frame-driven state timers (never broken by tweens!)
  private stumbleTimer: number = 0; // >0 = player slowed down & recovering from hit
  private catchUpTimer: number = 0; // >0 = player speed-up surge to catch Arabi
  private invulnerableTimer: number = 0; // >0 = brief hit protection
  private pendingDashPx: number = 0; // Smooth forward surge on clean dodge / power-up
  private pendingKnockbackPx: number = 0; // Smooth knockback on hit
  private lastJumpTime: number = 0;

  private playerScaleTween?: Phaser.Tweens.Tween;
  private toyTimerEvent?: Phaser.Time.TimerEvent;
  private milkTimerEvent?: Phaser.Time.TimerEvent;
  private powerUpTimerEvent?: Phaser.Time.TimerEvent;

  private jumpCount: number = 0;
  private maxJumps: number = 2; // double hop!

  private speechTimer: number = 0;
  private speechCounter: number = 0;
  private dustTimer: number = 0;
  private onStateUpdate?: (state: GameStateUpdate) => void;
  private onGameOver?: (result: GameOverResult) => void;

  private floorY: number = 645;
  private emitterDust?: Phaser.GameObjects.Particles.ParticleEmitter;
  private emitterStars?: Phaser.GameObjects.Particles.ParticleEmitter;

  public get characterConfig() {
    return CHARACTER_CONFIGS[this.gameMode];
  }

  private get playerBaseScale(): number {
    return this.characterConfig.scale;
  }
  private readonly arabiScale = 0.32;

  private baseSpeed: number = 320;
  private currentSpeed: number = 320;

  // Bengali Dialogues
  private arafQuotes = [
    "আরাবি দাঁড়াও, পড়ে যাবা!",
    "আরাবি ওয়াকার থামাও!",
    "আরাবি দাঁড়াও, মিষ্টি চকলেট দিব!",
    "আরাবি আপু থামো! আমি আসছি!"
  ];

  private adibaQuotes = [
    "আরাবি ওয়াকার থামাও, পড়ে যাবা!",
    "আরাবি দাঁড়াও, মিষ্টি চকলেট দিব!",
    "আরাবি আপু থামো! আমি ধরছি!",
    "উফ্! আরাবি সব খেলনা ছুড়ে মারছে!"
  ];

  private anamQuotes = [
    "আরাবি ওয়াকার থামাও, পড়ে যাবা!",
    "এই তো ধরে ফেলেছি! দাঁড়াও!",
    "উরে বাবারে! খেলনা ছুড়ে দিল!",
    "আরাবি থামো, সামনে দেখ!"
  ];

  private arabiQuotes = [
    "হিহিহি! আ-বা-বা! খেলনা ধরো! 🧸",
    "খিলখিলখিল! দুধ খেয়ে নিলাম! 🍼✨",
    "আম-মাম-মাম! আমাকে ধরতে পারবে না! 🏃‍♀️💨",
    "বু-বু-বু! রকেট ওয়াকার! 🎈✨"
  ];

  constructor() {
    super({ key: 'GameScene' });
  }

  public setCallbacks(
    onStateUpdate: (state: GameStateUpdate) => void,
    onGameOver: (result: GameOverResult) => void
  ) {
    this.onStateUpdate = onStateUpdate;
    this.onGameOver = onGameOver;
  }

  public init(data?: {
    mode?: GameMode;
    autoStart?: boolean;
    onStateUpdate?: (state: GameStateUpdate) => void;
    onGameOver?: (result: GameOverResult) => void;
  }) {
    if (data?.mode) this.gameMode = data.mode;
    if (data?.onStateUpdate) this.onStateUpdate = data.onStateUpdate;
    if (data?.onGameOver) this.onGameOver = data.onGameOver;
    this.isGameStarted = data?.autoStart ?? false;
    this.score = 0;
    this.totalRunDistance = 0;
    this.arabiBoost = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.totalDodges = 0;
    this.totalPowerUps = 0;
    this.baseSpeed = this.characterConfig.baseSpeed;
    this.currentSpeed = this.baseSpeed;
    this.isGameOver = false;
    this.hasNotifiedGameOver = false;
    this.isSceneReady = false;
    this.isTelegraphingThrow = false;
    this.stumbleTimer = 0;
    this.catchUpTimer = 0;
    this.invulnerableTimer = 0;
    this.pendingDashPx = 0;
    this.pendingKnockbackPx = 0;
    this.lastJumpTime = 0;
    this.jumpCount = 0;
    this.dustTimer = 0;
    this.speechTimer = 0;
  }

  public preload() {
    // Show clean loading indicator on canvas instead of a black screen on slow mobile networks
    const { width, height } = this.scale;
    const loadingText = this.add.text(width / 2, height / 2, 'আরাবির ওয়াকার রান লোড হচ্ছে...', {
      fontFamily: '"Hind Siliguri", sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#7dd3fc'
    }).setOrigin(0.5);

    this.load.on('progress', (val: number) => {
      loadingText.setText(`আরাবির ওয়াকার রান লোড হচ্ছে... ${Math.round(val * 100)}%`);
    });
    this.load.once('complete', () => {
      loadingText.destroy();
    });

    this.load.image('home-bg', '/assets/bg/home-bg.jpg');

    // 6-frame spritesheets (All facing RIGHT)
    this.load.spritesheet('arabi-sheet', '/assets/sprites/arabi-sheet.png', {
      frameWidth: 370,
      frameHeight: 460
    });
    this.load.spritesheet('araf-sheet', '/assets/sprites/araf-sheet.png', {
      frameWidth: 320,
      frameHeight: 420
    });
    this.load.spritesheet('adiba-sheet', '/assets/sprites/adiba-sheet.png', {
      frameWidth: 350,
      frameHeight: 450
    });
    this.load.spritesheet('anam-sheet', '/assets/sprites/anam-sheet.png', {
      frameWidth: 390,
      frameHeight: 480
    });

    this.load.image('character-shadow', '/assets/sprites/character-shadow.png');
    this.load.image('dust-puff', '/assets/sprites/dust-puff.png');

    // Toys Arabi flings backward
    this.load.image('obstacle-blocks', '/assets/sprites/obstacle-blocks.png');
    this.load.image('obstacle-cushion', '/assets/sprites/obstacle-cushion.png');
    this.load.image('obstacle-ball', '/assets/sprites/obstacle-ball.png');
    this.load.image('obstacle-pan', '/assets/sprites/obstacle-pan.png');

    // Milk bottle ahead for Arabi
    this.load.image('item-milk', '/assets/sprites/item-milk.png');
  }

  private createProceduralTextures() {
    try {
      // 1. Sparkle Star particle texture (power-of-two 16x16 for mobile WebGL safety)
      if (!this.textures.exists('sparkle-star')) {
        const starGfx = this.make.graphics({ x: 0, y: 0 });
        starGfx.fillStyle(0xfde047, 1);
        starGfx.fillCircle(8, 8, 6);
        starGfx.generateTexture('sparkle-star', 16, 16);
        starGfx.destroy();
      }

      // 2. Glowing Golden Star/Turbo Power-Up texture (power-of-two 64x64)
      if (!this.textures.exists('item-powerup')) {
        const g = this.make.graphics({ x: 0, y: 0 });
        g.fillStyle(0xfacc15, 0.28);
        g.fillCircle(32, 32, 30);
        g.fillStyle(0xf59e0b, 1);
        g.lineStyle(3, 0xfef08a, 1);
        g.fillCircle(32, 32, 22);
        g.strokeCircle(32, 32, 22);
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(35, 16, 22, 34, 33, 34);
        g.fillTriangle(29, 48, 42, 30, 31, 30);
        g.generateTexture('item-powerup', 64, 64);
        g.destroy();
      }
    } catch (err) {
      console.warn('Procedural texture fallback:', err);
    }
  }

  private applyPlayerHitbox() {
    if (!this.player || !this.player.body) return;
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    // Forgiving hitbox so grazing empty air doesn't trigger unfair hits
    if (this.gameMode === 'araf') {
      playerBody.setSize(145, 290);
      playerBody.setOffset(88, 396 - 290);
    } else if (this.gameMode === 'adiba') {
      playerBody.setSize(155, 310);
      playerBody.setOffset(98, 430 - 310);
    } else {
      playerBody.setSize(165, 340);
      playerBody.setOffset(112, 460 - 340);
    }
  }

  public create() {
    const { width, height } = this.scale;
    this.createProceduralTextures();

    // Reset camera zoom cleanly
    this.cameras.main.setZoom(1);

    // 1. Scrolling background + lightweight foreground floor parallax markers (WebGL-safe on all mobile GPUs)
    this.cameras.main.setBackgroundColor('#0f172a');
    this.bg = this.add.tileSprite(0, 0, width, height, 'home-bg');
    this.bg.setOrigin(0, 0);
    this.bg.setDisplaySize(width, height);

    this.floorY = height - 75; // 645 on 720 canvas

    this.floorMarkers = [];
    for (let i = 0; i < 6; i++) {
      const marker = this.add.rectangle(
        i * 260 + 60,
        this.floorY + 18 + (i % 2) * 14,
        95,
        5,
        0xffffff,
        0.09
      );
      this.floorMarkers.push(marker);
    }

    // 2. Speed Lines overlay (visible during ⚡ Speed Up / Turbo Sprint!)
    this.speedLinesContainer = this.add.container(0, 0);
    this.speedLinesContainer.setDepth(50);
    this.speedLinesContainer.setAlpha(0);
    this.speedLines = [];
    for (let i = 0; i < 8; i++) {
      const lineY = 90 + i * 72 + Phaser.Math.Between(-15, 15);
      const lineW = Phaser.Math.Between(90, 220);
      const line = this.add.rectangle(
        Phaser.Math.Between(0, width),
        lineY,
        lineW,
        3,
        0xfef08a,
        0.55
      );
      this.speedLines.push(line);
      this.speedLinesContainer.add(line);
    }

    // 3. Physics groups
    this.thrownToys = this.physics.add.group();
    this.milkBottles = this.physics.add.group();
    this.powerUps = this.physics.add.group();

    // 4. Register 6-frame animations if not already created
    if (!this.anims.exists('arabi-roll')) {
      this.anims.create({
        key: 'arabi-roll',
        frames: this.anims.generateFrameNumbers('arabi-sheet', { start: 0, end: 5 }),
        frameRate: 12,
        repeat: -1
      });
    }
    if (!this.anims.exists('araf-run')) {
      this.anims.create({
        key: 'araf-run',
        frames: this.anims.generateFrameNumbers('araf-sheet', { start: 0, end: 5 }),
        frameRate: 12,
        repeat: -1
      });
    }
    if (!this.anims.exists('adiba-run')) {
      this.anims.create({
        key: 'adiba-run',
        frames: this.anims.generateFrameNumbers('adiba-sheet', { start: 0, end: 5 }),
        frameRate: 12,
        repeat: -1
      });
    }
    if (!this.anims.exists('anam-run')) {
      this.anims.create({
        key: 'anam-run',
        frames: this.anims.generateFrameNumbers('anam-sheet', { start: 0, end: 5 }),
        frameRate: 12,
        repeat: -1
      });
    }

    // 5. Contact Shadows
    const startPlayerX = width * GAME_WORLD.PLAYER_START_X_RATIO;
    const startArabiX = width * GAME_WORLD.ARABI_START_X_RATIO;

    this.playerShadow = this.add.image(startPlayerX, this.floorY + 4, 'character-shadow');
    const shadowScaleX = this.gameMode === 'anam' ? 0.90 : this.gameMode === 'adiba' ? 0.82 : 0.75;
    this.playerShadow.setScale(shadowScaleX, 0.38);
    this.playerShadow.setOrigin(0.5, 0.5);
    this.playerShadow.setAlpha(0.60);

    this.arabiShadow = this.add.image(startArabiX, this.floorY + 4, 'character-shadow');
    this.arabiShadow.setScale(0.60, 0.32);
    this.arabiShadow.setOrigin(0.5, 0.5);
    this.arabiShadow.setAlpha(0.65);

    // 6. The Player (Araf, Adiba, or Anam)
    const cfg = this.characterConfig;
    const playerSheet =
      this.gameMode === 'araf'
        ? 'araf-sheet'
        : this.gameMode === 'adiba'
        ? 'adiba-sheet'
        : 'anam-sheet';
    const playerAnim =
      this.gameMode === 'araf'
        ? 'araf-run'
        : this.gameMode === 'adiba'
        ? 'adiba-run'
        : 'anam-run';

    this.player = this.physics.add.sprite(startPlayerX, this.floorY, playerSheet);
    this.player.setScale(cfg.scale);
    this.player.setOrigin(0.5, cfg.originY);
    this.player.play(playerAnim);

    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    playerBody.setGravityY(1350);
    playerBody.setCollideWorldBounds(true);
    this.applyPlayerHitbox();

    // 7. Arabi (Ahead in Walker)
    this.arabi = this.add.sprite(startArabiX, this.floorY, 'arabi-sheet');
    this.arabi.setScale(this.arabiScale);
    this.arabi.setOrigin(0.5, 438 / 460);
    this.arabi.play('arabi-roll');

    // 8. Floating Boost Bar Directly Above Arabi's Head
    this.arabiBoostContainer = this.add.container(this.arabi.x, this.floorY - 165);

    this.arabiBoostBg = this.add.graphics();
    this.arabiBoostBg.fillStyle(0x0f172a, 0.88);
    this.arabiBoostBg.lineStyle(2, 0x38bdf8, 1);
    this.arabiBoostBg.fillRoundedRect(-55, -13, 110, 26, 13);
    this.arabiBoostBg.strokeRoundedRect(-55, -13, 110, 26, 13);

    this.arabiBoostGfx = this.add.graphics();

    this.arabiBoostLabel = this.add.text(0, 0, '🍼 বুস্ট 0%', {
      fontFamily: '"Hind Siliguri", sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fef08a'
    }).setOrigin(0.5);

    this.arabiBoostContainer.add([this.arabiBoostBg, this.arabiBoostGfx, this.arabiBoostLabel]);

    // 9. Floor collider for player AND thrown toys (so balls bounce & tossed toys land realistically!)
    this.ground = this.add.rectangle(width / 2, this.floorY + 10, width, 20, 0x000000, 0);
    this.physics.add.existing(this.ground, true);
    this.physics.add.collider(this.player, this.ground, () => {
      if (this.player.body && (this.player.body as Phaser.Physics.Arcade.Body).blocked.down) {
        if (this.jumpCount > 0) {
          this.jumpCount = 0;
          this.onPlayerLand();
        }
      }
    });

    // Realistic toy landing & bounce on floor!
    this.physics.add.collider(this.thrownToys, this.ground, (toyObj) => {
      const toy = toyObj as Phaser.Physics.Arcade.Sprite;
      const landed = toy.getData('landed');
      const toyType = toy.getData('toyType') as string;
      if (!landed) {
        toy.setData('landed', true);
        if (this.emitterDust) {
          this.emitterDust.explode(4, toy.x, this.floorY - 2);
        }
        if (toyType === 'obstacle-cushion') {
          // Soft cushion squish on landing
          this.tweens.add({
            targets: toy,
            scaleY: 0.68,
            scaleX: 1.02,
            duration: 90,
            yoyo: true,
            ease: 'Quad.easeOut'
          });
        }
      }
    });

    // 10. Overlaps: Player hits thrown toys OR grabs floating power-ups!
    this.physics.add.overlap(this.player, this.thrownToys, this.handlePlayerHitToy, undefined, this);
    this.physics.add.overlap(this.player, this.powerUps, this.handlePlayerGrabPowerUp, undefined, this);

    // 10b. Catch Zone: Player touches Arabi's walker to catch her!
    const arabiCatchZone = this.add.zone(this.arabi.x - 25, this.floorY - 60, 90, 160);
    this.physics.add.existing(arabiCatchZone, true);
    this.physics.add.overlap(this.player, arabiCatchZone, () => {
      if (this.isGameStarted && !this.isGameOver && this.arabiBoost < 100) {
        this.triggerPlayerCatch();
      }
    });

    // 11. Keyboard Controls (Touch/Mouse pointer taps are handled cleanly in React App.tsx)
    if (this.input.keyboard) {
      this.input.keyboard.on('keydown-SPACE', this.playerJump, this);
      this.input.keyboard.on('keydown-UP', this.playerJump, this);
    }

    // 12. Particles
    this.emitterDust = this.add.particles(0, 0, 'dust-puff', {
      lifespan: { min: 250, max: 400 },
      speedX: { min: -140, max: -40 },
      speedY: { min: -30, max: -5 },
      scale: { start: 0.38, end: 0.05 },
      alpha: { start: 0.75, end: 0 },
      emitting: false
    });

    this.emitterStars = this.add.particles(0, 0, 'sparkle-star', {
      lifespan: 600,
      speed: { min: 80, max: 200 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      emitting: false
    });

    this.isSceneReady = true;

    // Start active gameplay if requested, otherwise pause idle until player taps Start!
    if (this.isGameStarted) {
      this.startActiveGameplay();
    } else {
      this.physics.pause();
      this.player.anims.pause();
      this.arabi.anims.pause();
      this.emitHudState(null);
    }
  }

  private getPlayerStatus(): PlayerSpeedStatus {
    if (this.stumbleTimer > 0) return 'slow';
    if (this.catchUpTimer > 0) return 'boost';
    return 'normal';
  }

  private emitHudState(speech: GameStateUpdate['speech']) {
    if (!this.onStateUpdate) return;
    const gapMeters =
      this.arabi && this.player
        ? Math.max(0, Math.round((this.arabi.x - this.player.x - GAME_WORLD.CATCH_GAP_PX) / 30))
        : 20;
    this.onStateUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.totalRunDistance),
      distanceToArabi: gapMeters,
      arabiBoost: Math.floor(this.arabiBoost),
      combo: this.comboCount,
      playerStatus: this.getPlayerStatus(),
      mode: this.gameMode,
      speech
    });
  }

  public startGame() {
    if (this.isGameOver) return;
    this.isGameStarted = true;
    // If preload/create hasn't finished yet on mobile, create() will auto-start once ready!
    if (!this.isSceneReady) return;
    this.physics.resume();
    if (this.player?.anims) this.player.anims.resume();
    if (this.arabi?.anims) this.arabi.anims.resume();
    this.startActiveGameplay();
  }

  public pauseGame() {
    this.isGameStarted = false;
    if (!this.isSceneReady) return;
    this.physics.pause();
    if (this.player?.anims) this.player.anims.pause();
    if (this.arabi?.anims) this.arabi.anims.pause();
    if (this.toyTimerEvent) this.toyTimerEvent.paused = true;
    if (this.milkTimerEvent) this.milkTimerEvent.paused = true;
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.paused = true;
    SoundManager.getInstance().stopBGM();
  }

  public resumeGame() {
    if (this.isGameOver) return;
    this.isGameStarted = true;
    if (!this.isSceneReady) return;
    this.physics.resume();
    if (this.player?.anims) this.player.anims.resume();
    if (this.arabi?.anims) this.arabi.anims.resume();
    if (this.toyTimerEvent) this.toyTimerEvent.paused = false;
    if (this.milkTimerEvent) this.milkTimerEvent.paused = false;
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.paused = false;
    SoundManager.getInstance().ensureContext();
    SoundManager.getInstance().startBGM();
  }

  private startActiveGameplay() {
    SoundManager.getInstance().ensureContext();
    SoundManager.getInstance().startBGM();

    const cfg = this.characterConfig;

    // 1. Arabi flings a toy backward periodically (with Telegraph + Anti-Unfair Spawner)
    if (this.toyTimerEvent) this.toyTimerEvent.destroy();
    this.toyTimerEvent = this.time.addEvent({
      delay: cfg.toyInterval,
      callback: this.tryTelegraphAndFlingToy,
      callbackScope: this,
      loop: true
    });

    // 2. Milk bottle spawns ahead for Arabi
    if (this.milkTimerEvent) this.milkTimerEvent.destroy();
    this.milkTimerEvent = this.time.addEvent({
      delay: cfg.milkInterval,
      callback: this.spawnMilkForArabi,
      callbackScope: this,
      loop: true
    });

    // 3. Floating Turbo Power-Up spawns mid-air for the Player
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.destroy();
    this.powerUpTimerEvent = this.time.addEvent({
      delay: cfg.powerUpInterval,
      callback: this.spawnPowerUpForPlayer,
      callbackScope: this,
      loop: true
    });

    // Opening dialogue: Player calls out to Arabi to stop!
    const startQuote =
      this.gameMode === 'araf'
        ? 'আরাবি দাঁড়াও, পড়ে যাবা! থামো!'
        : this.gameMode === 'adiba'
        ? 'আরাবি আপু থামো! ওয়াকার আস্তে চালাও!'
        : 'আরাবি ওয়াকার থামাও, পড়ে যাবা!';
    this.triggerSpeech(this.gameMode, startQuote);
  }

  public playerJump() {
    if (!this.isSceneReady || !this.isGameStarted || this.isGameOver) return;

    // Debounce accidental double-firing within 70ms
    const now = this.time.now;
    if (now - this.lastJumpTime < 70) return;

    SoundManager.getInstance().ensureContext();

    if (this.jumpCount < this.maxJumps) {
      this.lastJumpTime = now;
      this.jumpCount++;
      const pBody = this.player.body as Phaser.Physics.Arcade.Body;
      const cfg = this.characterConfig;
      pBody.setVelocityY(this.jumpCount === 1 ? cfg.jumpPower : cfg.jumpPower * 0.88);

      // Playful squash & spring (isolated tween)
      if (this.playerScaleTween) {
        this.playerScaleTween.stop();
      }
      this.player.setScale(cfg.scale);
      this.playerScaleTween = this.tweens.add({
        targets: this.player,
        scaleY: cfg.scale * 1.15,
        scaleX: cfg.scale * 0.88,
        duration: 120,
        yoyo: true,
        ease: 'Back.easeOut'
      });

      SoundManager.getInstance().playJump();

      if (this.emitterDust) {
        this.emitterDust.explode(5, this.player.x - 20, this.floorY - 4);
      }
    }
  }

  private onPlayerLand() {
    if (this.playerScaleTween) {
      this.playerScaleTween.stop();
    }
    const baseScale = this.playerBaseScale;
    this.player.setScale(baseScale);
    this.playerScaleTween = this.tweens.add({
      targets: this.player,
      scaleY: baseScale * 0.88,
      scaleX: baseScale * 1.12,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeInOut'
    });

    if (this.emitterDust) {
      this.emitterDust.explode(6, this.player.x - 15, this.floorY - 4);
      this.emitterDust.explode(6, this.player.x + 15, this.floorY - 4);
    }
  }

  // Anti-Unfair Spawner + 0.35s Telegraph before Arabi flings a toy!
  private tryTelegraphAndFlingToy() {
    if (!this.isGameStarted || this.isGameOver || this.isTelegraphingThrow) return;

    // Never spawn an unfair toy while player is recovering from a stumble
    if (this.stumbleTimer > 0) return;

    // Anti-overlap check: ensure enough reaction distance from the last toy
    let closestToyX = -999;
    this.thrownToys.getChildren().forEach((c) => {
      const s = c as Phaser.GameObjects.Sprite;
      if (s.x > closestToyX) closestToyX = s.x;
    });
    if (this.arabi.x - closestToyX < GAME_WORLD.MIN_TOY_SPACING_PX) {
      return;
    }

    this.isTelegraphingThrow = true;

    // Visual wind-up telegraph above Arabi (0.35s warning!)
    const warn = this.add.text(this.arabi.x - 45, this.arabi.y - 115, '🧸!', {
      fontFamily: '"Hind Siliguri", sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#fde047',
      stroke: '#713f12',
      strokeThickness: 4
    }).setOrigin(0.5);

    this.tweens.add({
      targets: warn,
      y: warn.y - 18,
      scaleX: 1.25,
      scaleY: 1.25,
      duration: GAME_WORLD.TELEGRAPH_DURATION_MS,
      ease: 'Back.easeOut',
      onComplete: () => warn.destroy()
    });

    // Arabi leans/hops excitedly before tossing
    this.tweens.add({
      targets: this.arabi,
      scaleY: this.arabiScale * 1.12,
      duration: 140,
      yoyo: true
    });

    this.time.delayedCall(GAME_WORLD.TELEGRAPH_DURATION_MS, () => {
      this.isTelegraphingThrow = false;
      this.flingToyFromArabi();
    });
  }

  // Arabi flings a toy backward with realistic per-toy arc/bounce physics!
  private flingToyFromArabi() {
    if (!this.isGameStarted || this.isGameOver) return;

    const cfg = this.characterConfig;
    const toyKeys = ['obstacle-blocks', 'obstacle-ball', 'obstacle-cushion', 'obstacle-pan'];
    const key = toyKeys[Phaser.Math.Between(0, toyKeys.length - 1)];

    // Toy shadow on the floor
    const shadow = this.add.image(this.arabi.x - 30, this.floorY + 4, 'character-shadow');
    shadow.setScale(0.55, 0.28);
    shadow.setOrigin(0.5, 0.5);
    shadow.setAlpha(0.42);

    // Spawn from Arabi's walker height so it arcs realistically onto the floor!
    const spawnY = this.floorY - 72;
    const toy = this.thrownToys.create(this.arabi.x - 30, spawnY, key) as Phaser.Physics.Arcade.Sprite;
    toy.setScale(0.85);
    toy.setOrigin(0.5, 0.96);

    // Forgiving hitbox centered on the visual toy
    const tBody = toy.body as Phaser.Physics.Arcade.Body;
    const hitW = toy.width * 0.58;
    const hitH = toy.height * 0.56;
    tBody.setSize(hitW, hitH);
    tBody.setOffset((toy.width - hitW) / 2, toy.height * 0.96 - hitH);

    const flingSpeed = this.baseSpeed + cfg.toyFlingExtra;
    tBody.setVelocityX(-flingSpeed);
    tBody.setAllowGravity(true);
    tBody.setImmovable(false);
    toy.setData('shadow', shadow);
    toy.setData('dodged', false);
    toy.setData('landed', false);
    toy.setData('toyType', key);

    if (key === 'obstacle-ball') {
      // Realistic bouncing rubber ball!
      tBody.setGravityY(980);
      tBody.setVelocityY(-180);
      tBody.setBounce(0, 0.72);
      this.tweens.add({
        targets: toy,
        angle: -360,
        duration: 750,
        repeat: -1
      });
    } else if (key === 'obstacle-cushion') {
      // Soft pillow toss
      tBody.setGravityY(760);
      tBody.setVelocityY(-150);
      tBody.setBounce(0, 0.12);
    } else {
      // Blocks / Pan tossed in a crisp arc then slides along the floor
      tBody.setGravityY(1050);
      tBody.setVelocityY(-210);
      tBody.setBounce(0, 0.18);
    }

    // Arabi joy giggle when flinging
    if (Math.random() > 0.5) {
      SoundManager.getInstance().playGiggle();
      const quote = this.arabiQuotes[Phaser.Math.Between(0, this.arabiQuotes.length - 1)];
      this.triggerSpeech('arabi', quote);
    }
  }

  // Milk bottle appears ahead for Arabi to drink
  private spawnMilkForArabi() {
    if (!this.isGameStarted || this.isGameOver) return;

    const { width } = this.scale;
    const milk = this.milkBottles.create(width + 40, this.floorY - 60, 'item-milk') as Phaser.Physics.Arcade.Sprite;
    milk.setScale(0.95);
    milk.setOrigin(0.5, 0.5);
    const mBody = milk.body as Phaser.Physics.Arcade.Body;
    mBody.setVelocityX(-this.baseSpeed * 0.95);
    mBody.setAllowGravity(false);
  }

  // Floating mid-air Turbo Star/Chocolate power-up for the Player to jump & grab!
  private spawnPowerUpForPlayer() {
    if (!this.isGameStarted || this.isGameOver) return;

    const { width } = this.scale;
    const baseY = this.floorY - Phaser.Math.Between(145, 180);
    const star = this.powerUps.create(width + 40, baseY, 'item-powerup') as Phaser.Physics.Arcade.Sprite;
    star.setScale(0.92);
    star.setOrigin(0.5, 0.5);
    star.setData('baseY', baseY);
    star.setData('phase', Math.random() * Math.PI * 2);

    const sBody = star.body as Phaser.Physics.Arcade.Body;
    sBody.setVelocityX(-(this.baseSpeed * 0.95));
    sBody.setAllowGravity(false);
  }

  // Player jumps and collects mid-air Turbo Power-Up!
  private handlePlayerGrabPowerUp(_p: unknown, powerUpObj: unknown) {
    if (!this.isGameStarted || this.isGameOver) return;

    const star = powerUpObj as Phaser.Physics.Arcade.Sprite;
    star.destroy();

    const cfg = this.characterConfig;
    this.totalPowerUps++;
    this.score += 100;

    // Clear any stumble & ignite Turbo Sprint!
    this.stumbleTimer = 0;
    this.pendingKnockbackPx = 0;
    this.player.clearTint();
    this.pendingDashPx += cfg.powerUpDash;
    this.catchUpTimer = Math.max(this.catchUpTimer, cfg.powerUpBoostDuration);

    SoundManager.getInstance().playCollect();
    if (this.emitterStars) {
      this.emitterStars.explode(22, this.player.x, this.player.y - 60);
    }

    this.showFloatingBadge(
      this.player.x,
      this.player.y - 145,
      '⚡ সুপার স্পিড! +১০০ ⭐',
      '#fde047',
      '#854d0e'
    );

    const turboQuote =
      this.gameMode === 'araf'
        ? 'ইয়ে! সুপার স্পিড পেয়ে গেছি! 🚀'
        : this.gameMode === 'adiba'
        ? 'বাহ! এবার আরাবিকে ধরেই ফেলবো! ⚡'
        : 'সুপার বুস্ট! রকেট স্পিড অন! 🔥';
    this.triggerSpeech(this.gameMode, turboQuote);
  }

  // Player hits a thrown toy! Phase 1: Slow down & stumble -> Phase 2: Speed up to catch Arabi!
  private handlePlayerHitToy(_p: unknown, toyObject: unknown) {
    if (!this.isGameStarted || this.stumbleTimer > 0 || this.invulnerableTimer > 0 || this.isGameOver) return;

    const toy = toyObject as Phaser.GameObjects.Sprite;
    const shadow = toy.getData('shadow') as Phaser.GameObjects.Image | undefined;
    if (shadow) shadow.destroy();
    toy.destroy();

    const cfg = this.characterConfig;

    // Reset combo & cancel any pending forward dash
    this.comboCount = 0;
    this.pendingDashPx = 0;
    this.catchUpTimer = 0;

    // Phase 1: Slow down + stumble timer (frame-driven, guaranteed to finish!)
    this.stumbleTimer = cfg.stumbleDuration;
    this.invulnerableTimer = cfg.stumbleDuration + 0.85;
    this.pendingKnockbackPx = cfg.stumbleBack;
    this.currentSpeed = this.baseSpeed * 0.45;

    // Visual hit feedback
    this.player.setTint(0xff6b6b);
    this.player.anims.timeScale = 0.5;
    SoundManager.getInstance().playHit();
    this.cameras.main.shake(140, 0.008);

    // Floating slow-down indicator
    this.showFloatingBadge(this.player.x, this.player.y - 135, '🐢 স্লো ডাউন!', '#fb7185', '#881337');

    // Brief breathing window before next toy so player can recover cleanly
    if (this.toyTimerEvent) {
      this.toyTimerEvent.reset({
        delay: cfg.toyInterval + 450,
        callback: this.tryTelegraphAndFlingToy,
        callbackScope: this,
        loop: true
      });
    }

    // Player yells in surprise/stumble
    const ouchQuote =
      this.gameMode === 'araf'
        ? 'উহ! পায়ে খেলনা লাগলো!'
        : this.gameMode === 'adiba'
        ? 'উফ্! খেলনায় হোঁচট খেলাম!'
        : 'উরে বাবারে! খেলনায় হোঁচট খেলাম!';
    this.triggerSpeech(this.gameMode, ouchQuote);
  }

  private showFloatingBadge(x: number, y: number, text: string, color: string, stroke: string) {
    const badge = this.add.text(x, y, text, {
      fontFamily: '"Hind Siliguri", sans-serif',
      fontSize: '19px',
      fontStyle: 'bold',
      color,
      stroke,
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(60);

    this.tweens.add({
      targets: badge,
      y: y - 55,
      alpha: 0,
      duration: 800,
      ease: 'Quad.easeOut',
      onComplete: () => badge.destroy()
    });
  }

  // Arabi drinks milk when bottle reaches her — Boost ONLY increases (never decays)!
  private arabiDrinksMilk(bottle: Phaser.GameObjects.Sprite) {
    bottle.destroy();
    const cfg = this.characterConfig;
    this.arabiBoost = Math.min(100, this.arabiBoost + cfg.milkBoostAmount);
    SoundManager.getInstance().playCollect();

    // Sparkle explosion around Arabi
    if (this.emitterStars) {
      this.emitterStars.explode(18, this.arabi.x, this.arabi.y - 40);
    }

    // Pop "+10% 🍼" above Arabi
    this.showFloatingBadge(
      this.arabi.x,
      this.arabi.y - 195,
      `+${cfg.milkBoostAmount}% 🍼`,
      '#38bdf8',
      '#0c4a6e'
    );

    // Arabi bobs happily and Boost Bar pulses!
    this.tweens.add({
      targets: this.arabi,
      scaleY: this.arabiScale * 1.22,
      scaleX: this.arabiScale * 1.22,
      duration: 130,
      yoyo: true
    });
    this.tweens.add({
      targets: this.arabiBoostContainer,
      scaleY: 1.22,
      scaleX: 1.22,
      duration: 130,
      yoyo: true
    });

    SoundManager.getInstance().playGiggle();
    this.triggerSpeech('arabi', 'খিলখিলখিল! দুধ খেয়ে নিলাম! 🍼✨');

    // If Arabi reaches 100% Boost, ARABI WINS!
    if (this.arabiBoost >= 100) {
      this.triggerArabiEscape();
    }
  }

  private notifyGameOverOnce(winner: 'player' | 'arabi') {
    if (this.hasNotifiedGameOver) return;
    this.hasNotifiedGameOver = true;

    const result: GameOverResult = {
      score: Math.floor(this.score),
      distance: Math.floor(this.totalRunDistance),
      winner,
      dodges: this.totalDodges,
      maxCombo: this.maxCombo,
      powerUps: this.totalPowerUps,
      arabiBoost: Math.floor(this.arabiBoost),
    };

    if (this.onGameOver) {
      this.onGameOver(result);
    } else {
      window.dispatchEvent(new CustomEvent('arabi-game-over', { detail: result }));
    }
  }

  // PLAYER WINS: Player catches Arabi!
  private triggerPlayerCatch() {
    if (this.isGameOver) return;
    this.isGameOver = true;

    if (this.toyTimerEvent) this.toyTimerEvent.destroy();
    if (this.milkTimerEvent) this.milkTimerEvent.destroy();
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.destroy();
    this.player.clearTint();
    this.player.setAlpha(1);
    this.player.anims.timeScale = 1;
    this.speedLinesContainer.setAlpha(0);

    SoundManager.getInstance().playFanfare();
    SoundManager.getInstance().stopBGM();

    // Catch animation: Player leaps forward and hugs Arabi's walker!
    this.tweens.add({
      targets: this.player,
      x: this.arabi.x - 45,
      duration: 300,
      ease: 'Power2'
    });

    if (this.emitterStars) {
      this.emitterStars.explode(35, this.arabi.x, this.arabi.y - 40);
    }

    const winQuote =
      this.gameMode === 'araf'
        ? 'হুররে! ধরে ফেলেছি! আমি জিতে গেছি! 🎉'
        : this.gameMode === 'adiba'
        ? 'হুররে! আরাবিকে ধরে ফেলেছি! আমি জিতেছি! 👧✨'
        : 'সাবাশ! এইবার আর পালাতে পারবে না!';
    this.triggerSpeech(this.gameMode, winQuote);

    this.time.delayedCall(450, () => this.notifyGameOverOnce('player'));
  }

  // ARABI WINS: Arabi hits 100% Boost and zooms off laughing!
  private triggerArabiEscape() {
    if (this.isGameOver) return;
    this.isGameOver = true;

    if (this.toyTimerEvent) this.toyTimerEvent.destroy();
    if (this.milkTimerEvent) this.milkTimerEvent.destroy();
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.destroy();
    this.player.clearTint();
    this.player.setAlpha(1);
    this.player.anims.timeScale = 1;
    this.speedLinesContainer.setAlpha(0);

    SoundManager.getInstance().playGiggle();
    SoundManager.getInstance().playTurbo();
    SoundManager.getInstance().stopBGM();

    // Arabi zooms offscreen like a rocket!
    const { width } = this.scale;
    this.tweens.add({
      targets: [this.arabi, this.arabiBoostContainer],
      x: width + 250,
      duration: 750,
      ease: 'Quad.easeIn'
    });

    const lostQuote =
      this.gameMode === 'araf'
        ? 'উরে বাবা! আরাবি তো রকেট হয়ে পালিয়ে গেল!'
        : this.gameMode === 'adiba'
        ? 'ইস! আরাবি তো রকেটের স্পিডে পালিয়ে গেল!'
        : 'ইস! আরাবিকে আর ধরা গেল না!';
    this.triggerSpeech(this.gameMode, lostQuote);

    this.time.delayedCall(650, () => this.notifyGameOverOnce('arabi'));
  }

  private triggerSpeech(character: 'anam' | 'araf' | 'adiba' | 'arabi', text: string) {
    this.speechCounter++;
    SoundManager.getInstance().speakDialogue(character, text);
    this.emitHudState({ character, text, id: this.speechCounter });
  }

  public update(time: number, delta: number) {
    if (!this.isGameStarted || this.isGameOver) {
      if (this.player && this.playerShadow) {
        this.playerShadow.x = this.player.x;
        this.playerShadow.y = this.floorY + 4;
      }
      if (this.arabi && this.arabiShadow) {
        this.arabiShadow.x = this.arabi.x;
        this.arabiShadow.y = this.floorY + 4;
        this.arabi.angle = 0;
      }
      return;
    }

    const deltaSec = Math.min(delta / 1000, 0.05);
    const { width } = this.scale;
    const minX = width * GAME_WORLD.MIN_PLAYER_X_RATIO;
    const cfg = this.characterConfig;

    // --- PHASE 1 -> PHASE 2: Stumble Slow-Down transitioning into Comeback Speed-Up ---
    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= deltaSec;

      if (this.pendingKnockbackPx > 0) {
        const stepBack = Math.min(this.pendingKnockbackPx, 175 * deltaSec);
        this.pendingKnockbackPx -= stepBack;
        this.player.x = Math.max(minX, this.player.x - stepBack);
      }

      if (this.stumbleTimer <= 0) {
        this.stumbleTimer = 0;
        this.pendingKnockbackPx = 0;
        this.player.clearTint();
        this.catchUpTimer = cfg.catchUpDuration;
        this.player.anims.timeScale = 1.35;

        this.showFloatingBadge(
          this.player.x,
          this.player.y - 135,
          '⚡ স্পিড আপ! আরাবিকে ধরো! 💨',
          '#facc15',
          '#854d0e'
        );

        const recoveryQuote =
          this.gameMode === 'araf'
            ? 'হোঁচট খেলেও আমি থামবো না! স্পিড আপ!'
            : this.gameMode === 'adiba'
            ? 'এবার আমি আরও জোরে ছুটছি, দাঁড়াও!'
            : 'এবার আর পালাতে পারবে না, ফুল স্পিড!';
        this.triggerSpeech(this.gameMode, recoveryQuote);
      }
    }

    // Invulnerability flashing after hit
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= deltaSec;
      if (this.invulnerableTimer <= 0) {
        this.invulnerableTimer = 0;
        this.player.setAlpha(1.0);
      } else {
        this.player.setAlpha(Math.sin(time * 0.035) > 0 ? 0.95 : 0.45);
      }
    }

    // Speed-Up Timer management
    if (this.stumbleTimer <= 0) {
      if (this.catchUpTimer > 0) {
        this.catchUpTimer -= deltaSec;
        if (this.catchUpTimer <= 0) {
          this.catchUpTimer = 0;
          this.currentSpeed = this.baseSpeed;
          this.player.anims.timeScale = 1.0;
        } else {
          this.currentSpeed = this.baseSpeed * 1.30;
          this.player.anims.timeScale = 1.35;
        }
      } else {
        this.currentSpeed = this.baseSpeed;
        this.player.anims.timeScale = 1.0;
      }
    }

    // 1. Parallax Scrolling (Background + Faster Foreground Floor Markers)
    this.bg.tilePositionX += this.currentSpeed * deltaSec * 0.68;
    for (const marker of this.floorMarkers) {
      marker.x -= this.currentSpeed * deltaSec * 1.15;
      if (marker.x < -60) {
        marker.x = width + 60;
      }
    }

    // 1b. Dynamic Speed Lines during Speed Up / Turbo Sprint
    const targetLinesAlpha = this.catchUpTimer > 0 ? 0.85 : 0;
    this.speedLinesContainer.setAlpha(
      Phaser.Math.Linear(this.speedLinesContainer.alpha, targetLinesAlpha, deltaSec * 8)
    );
    if (this.speedLinesContainer.alpha > 0.02) {
      for (const line of this.speedLines) {
        line.x -= this.currentSpeed * 2.6 * deltaSec;
        if (line.x + line.width < 0) {
          line.x = width + Phaser.Math.Between(40, 200);
          line.y = Phaser.Math.Between(80, this.floorY - 60);
        }
      }
    }

    // 2. Score & Run Distance
    this.totalRunDistance += (this.currentSpeed * deltaSec) / 10;
    this.score += deltaSec * (25 + this.comboCount * 5);

    // 3. Player advancement towards Arabi when not stumbling!
    // (Arabi's boost NEVER decays — it only grows when she drinks milk!)
    if (this.stumbleTimer <= 0) {
      let advanceRate = cfg.baseAdvance;

      advanceRate += Math.min(
        GAME_WORLD.COMBO_ADVANCE_MAX,
        this.comboCount * GAME_WORLD.COMBO_ADVANCE_PER_STACK
      );

      if (this.catchUpTimer > 0) {
        advanceRate += cfg.catchUpAdvance;
      }

      const currentGap = this.arabi.x - this.player.x;
      if (currentGap > GAME_WORLD.RUBBER_BAND_THRESHOLD_PX) {
        advanceRate += Math.min(
          GAME_WORLD.RUBBER_BAND_MAX_PX_S,
          (currentGap - GAME_WORLD.RUBBER_BAND_THRESHOLD_PX) * GAME_WORLD.RUBBER_BAND_FACTOR
        );
      }

      let dashStep = 0;
      if (this.pendingDashPx > 0) {
        dashStep = Math.min(this.pendingDashPx, 210 * deltaSec);
        this.pendingDashPx -= dashStep;
      }

      this.player.x = Math.min(
        this.arabi.x - 45,
        this.player.x + deltaSec * advanceRate + dashStep
      );
    }

    // 3b. Dynamic "Final Stretch!" Camera Zoom when within 3m (~180px) of Arabi
    const liveGap = this.arabi.x - this.player.x;
    const targetZoom = liveGap < 210 && this.stumbleTimer <= 0 ? 1.045 : 1.0;
    const newZoom = Phaser.Math.Linear(this.cameras.main.zoom, targetZoom, deltaSec * 3.5);
    this.cameras.main.setZoom(newZoom);

    // 4. Check if Player caught Arabi!
    if (!this.isGameOver && this.player.x >= this.arabi.x - GAME_WORLD.CATCH_GAP_PX && this.arabiBoost < 100) {
      this.triggerPlayerCatch();
      return;
    }

    // 5. Update Arabi milk drinking check
    this.milkBottles.getChildren().forEach((b) => {
      const bottle = b as Phaser.GameObjects.Sprite;
      if (bottle.x <= this.arabi.x + 20) {
        this.arabiDrinksMilk(bottle);
      } else if (bottle.x < -100) {
        bottle.destroy();
      }
    });

    // 5b. Animate floating Power-Ups (gentle sine bob + clean up)
    this.powerUps.getChildren().forEach((p) => {
      const star = p as Phaser.Physics.Arcade.Sprite;
      const baseY = (star.getData('baseY') as number) || this.floorY - 160;
      const phase = (star.getData('phase') as number) || 0;
      star.y = baseY + Math.sin(time * 0.006 + phase) * 12;
      star.angle = Math.sin(time * 0.004 + phase) * 12;
      if (star.x < -80) {
        star.destroy();
      }
    });

    // 6. Update Floating Boost Bar over Arabi's Head
    this.arabiBoostContainer.setPosition(this.arabi.x, this.arabi.y - 165);
    this.arabiBoostGfx.clear();
    const fillW = Math.max(0, Math.min(104, (this.arabiBoost / 100) * 104));
    if (fillW > 0) {
      const fillColor =
        this.arabiBoost >= 80 ? 0xf43f5e : this.arabiBoost >= 50 ? 0xf59e0b : 0x06b6d4;
      this.arabiBoostGfx.fillStyle(fillColor, 0.95);
      this.arabiBoostGfx.fillRoundedRect(-52, -10, fillW, 20, 10);
    }
    this.arabiBoostLabel.setText(`🍼 বুস্ট ${Math.floor(this.arabiBoost)}%`);

    if (this.arabiBoost >= 80) {
      const pulse = 1 + Math.sin(time * 0.015) * 0.06;
      this.arabiBoostContainer.setScale(pulse);
    } else if (this.arabiBoostContainer.scaleX !== 1 && !this.tweens.isTweening(this.arabiBoostContainer)) {
      this.arabiBoostContainer.setScale(1);
    }

    // 7. Check Clean Dodging of Thrown Toys
    this.thrownToys.getChildren().forEach((child) => {
      const toy = child as Phaser.GameObjects.Sprite;
      const isDodged = toy.getData('dodged');
      if (!isDodged && toy.x < this.player.x - 30) {
        toy.setData('dodged', true);

        if (this.stumbleTimer <= 0) {
          this.totalDodges++;
          this.comboCount++;
          if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;

          const comboBonus = this.comboCount >= 3 ? 12 : 0;
          this.pendingDashPx += cfg.dodgeLeap + comboBonus;
          this.score += 50 + this.comboCount * 10;
          this.catchUpTimer = Math.max(this.catchUpTimer, cfg.dodgeBoostDuration);

          const badgeText =
            this.comboCount >= 3
              ? `🔥 ${this.comboCount}x কম্বো! +স্পিড! 🚀`
              : '✨ দারুণ জাম্প! +স্পিড! 🚀';
          const badgeColor = this.comboCount >= 3 ? '#fbbf24' : '#34d399';
          const badgeStroke = this.comboCount >= 3 ? '#78350f' : '#064e3b';

          this.showFloatingBadge(
            this.player.x,
            this.player.y - 140,
            badgeText,
            badgeColor,
            badgeStroke
          );

          if (Math.random() > 0.5) {
            const callQuote =
              this.gameMode === 'araf'
                ? 'এই তো কাছে চলে এসেছি! দাঁড়াও!'
                : this.gameMode === 'adiba'
                ? 'আরাবি আমি কিন্তু কাছে চলে এসেছি!'
                : 'এই তো ধরে ফেলছি!';
            this.triggerSpeech(this.gameMode, callQuote);
          }
        }
      }
    });

    // 8. Shadows positioning (level with floorY)
    this.playerShadow.x = this.player.x;
    this.playerShadow.y = this.floorY + 4;
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    const shadowScaleX =
      this.gameMode === 'anam' ? 0.90 : this.gameMode === 'adiba' ? 0.82 : 0.75;
    if (pBody.blocked.down) {
      this.playerShadow.setAlpha(0.60);
      this.playerShadow.setScale(shadowScaleX, 0.38);
    } else {
      const altitude = Math.max(0, this.floorY - this.player.y);
      const altFactor = Math.min(1, altitude / 250);
      this.playerShadow.setScale(
        shadowScaleX * (1 - altFactor * 0.4),
        0.38 * (1 - altFactor * 0.4)
      );
      this.playerShadow.setAlpha(0.60 * (1 - altFactor * 0.5));
    }

    // Arabi shadow & subtle rolling wobble
    this.arabiShadow.x = this.arabi.x;
    this.arabiShadow.y = this.floorY + 4;
    this.arabi.angle = Math.sin(time * 0.014) * 2.5;

    // 9. Running dust puffs scaled by live speed!
    this.dustTimer += delta;
    const dustInterval = this.stumbleTimer > 0 ? 220 : this.catchUpTimer > 0 ? 68 : 115;
    if (this.dustTimer > dustInterval) {
      this.dustTimer = 0;
      if (this.emitterDust) {
        if (pBody.blocked.down) {
          this.emitterDust.emitParticleAt(this.player.x - 25, this.floorY - 4, 1);
        }
        this.emitterDust.emitParticleAt(this.arabi.x - 45, this.floorY - 6, 1);
      }
    }

    // 10. Update & clean up thrown toys & their altitude-scaled shadows!
    this.thrownToys.getChildren().forEach((child) => {
      const toy = child as Phaser.GameObjects.Sprite;
      const shadow = toy.getData('shadow') as Phaser.GameObjects.Image | undefined;
      if (shadow) {
        shadow.x = toy.x;
        const toyAlt = Math.max(0, this.floorY - toy.y);
        const factor = Math.min(1, toyAlt / 180);
        shadow.setScale(0.55 * (1 - factor * 0.35), 0.28 * (1 - factor * 0.35));
        shadow.setAlpha(0.45 * (1 - factor * 0.45));
      }
      if (toy.x < -100) {
        if (shadow) shadow.destroy();
        toy.destroy();
      }
    });

    // 11. Frequent speech dialogues
    this.speechTimer += delta;
    if (this.speechTimer > 4200) {
      this.speechTimer = 0;
      const speakerRoll = Math.random();
      if (speakerRoll < 0.7) {
        const quoteList =
          this.gameMode === 'araf'
            ? this.arafQuotes
            : this.gameMode === 'adiba'
            ? this.adibaQuotes
            : this.anamQuotes;
        const q = quoteList[Phaser.Math.Between(0, quoteList.length - 1)];
        this.triggerSpeech(this.gameMode, q);
      } else {
        const q = this.arabiQuotes[Phaser.Math.Between(0, this.arabiQuotes.length - 1)];
        this.triggerSpeech('arabi', q);
      }
    }

    // 12. Update React HUD
    if (this.game.loop.frame % 6 === 0) {
      this.emitHudState(null);
    }
  }

  public setMode(mode: GameMode) {
    this.gameMode = mode;
    const cfg = this.characterConfig;
    this.baseSpeed = cfg.baseSpeed;
    this.currentSpeed = this.baseSpeed;

    if (this.isSceneReady && this.player) {
      const sheet =
        mode === 'araf'
          ? 'araf-sheet'
          : mode === 'adiba'
          ? 'adiba-sheet'
          : 'anam-sheet';
      const anim =
        mode === 'araf'
          ? 'araf-run'
          : mode === 'adiba'
          ? 'adiba-run'
          : 'anam-run';

      this.player.setTexture(sheet);
      this.player.setScale(cfg.scale);
      this.player.setOrigin(0.5, cfg.originY);
      this.player.play(anim);
      if (!this.isGameStarted) {
        this.player.anims.pause();
      }
      this.applyPlayerHitbox();

      const shadowScaleX =
        mode === 'anam' ? 0.90 : mode === 'adiba' ? 0.82 : 0.75;
      if (this.playerShadow) {
        this.playerShadow.setScale(shadowScaleX, 0.38);
      }
    }
  }

  public restartGame(autoStart: boolean = true) {
    if (this.toyTimerEvent) this.toyTimerEvent.destroy();
    if (this.milkTimerEvent) this.milkTimerEvent.destroy();
    if (this.powerUpTimerEvent) this.powerUpTimerEvent.destroy();
    this.scene.restart({
      mode: this.gameMode,
      autoStart: autoStart,
      onStateUpdate: this.onStateUpdate,
      onGameOver: this.onGameOver
    });
  }
}
