import React, { useEffect, useRef, useState, useCallback } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { useAudio } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';

const CANVAS_W = 960;
const CANVAS_H = 540;
const GRAVITY = 1650;
const JUMP_VELOCITY = -640;
const PLAYER_BASE_SPEED = 335;
const STUMBLE_SPEED = 145;
const ROAD_H = 114;
const CURB_TOP_H = 22;
const CURB_FACE_H = 16;

/**
 * Single continuous winding street to the RIGHT (Barva de Heredia, faithful to parte-1 & parte-2)
 * Divided into 3 progressive speed phases:
 *  - Phase 1 (x: 0 -> 2400): Moderate chase speed, introductory obstacles
 *  - Phase 2 (x: 2400 -> 4800): Mascarada accelerates + bombeta smoke burst
 *  - Phase 3 (x: 4800 -> 7000): Final sprint to FINISH!
 */
const ROAD_SEGMENTS = [
  // Phase 1
  { x1: 0,    x2: 640,  y1: 310, y2: 310 },
  { x1: 640,  x2: 900,  y1: 310, y2: 400 },
  { x1: 900,  x2: 1720, y1: 400, y2: 400 },
  { x1: 1720, x2: 1980, y1: 400, y2: 310 },
  { x1: 1980, x2: 2450, y1: 310, y2: 310 },
  // Phase 2
  { x1: 2450, x2: 2710, y1: 310, y2: 410 },
  { x1: 2710, x2: 3550, y1: 410, y2: 410 },
  { x1: 3550, x2: 3810, y1: 410, y2: 320 },
  { x1: 3810, x2: 4800, y1: 320, y2: 320 },
  // Phase 3
  { x1: 4800, x2: 5060, y1: 320, y2: 410 },
  { x1: 5060, x2: 5900, y1: 410, y2: 410 },
  { x1: 5900, x2: 6160, y1: 410, y2: 330 },
  { x1: 6160, x2: 7300, y1: 330, y2: 330 }
];

const PHASE_2_X = 2450;
const PHASE_3_X = 4800;
const FINISH_X = 6960;

function getRoadY(x) {
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    if (x >= s.x1 && x <= s.x2) {
      const t = (x - s.x1) / Math.max(1, s.x2 - s.x1);
      return s.y1 + (s.y2 - s.y1) * t;
    }
  }
  return x < 0 ? 310 : 330;
}

function buildInitialObstacles() {
  // Jumpable obstacles along the asphalt road (crates, street barriers, drums)
  const specs = [
    // Phase 1
    { x: 1080, kind: 'crate', w: 40, h: 38 },
    { x: 1460, kind: 'barrier', w: 46, h: 42 },
    { x: 2140, kind: 'crate', w: 40, h: 38 },
    // Phase 2
    { x: 2880, kind: 'barrier', w: 46, h: 42 },
    { x: 3240, kind: 'drum', w: 38, h: 40 },
    { x: 3980, kind: 'barrier', w: 46, h: 42 },
    { x: 4380, kind: 'crate', w: 42, h: 40 },
    { x: 4660, kind: 'drum', w: 38, h: 40 },
    // Phase 3
    { x: 5220, kind: 'barrier', w: 46, h: 42 },
    { x: 5540, kind: 'crate', w: 42, h: 40 },
    { x: 5800, kind: 'drum', w: 38, h: 40 },
    { x: 6320, kind: 'barrier', w: 46, h: 42 },
    { x: 6640, kind: 'crate', w: 42, h: 40 }
  ];
  return specs.map((o, idx) => ({
    id: idx + 1,
    ...o,
    y: getRoadY(o.x),
    hit: false
  }));
}

function buildInitialCoins() {
  const coords = [
    // Phase 1
    [520, -35], [760, -45], [1080, -85], [1260, -25], [1460, -90], [1640, -25],
    [1860, -45], [2140, -85], [2320, -25],
    // Phase 2
    [2580, -45], [2880, -90], [3060, -25], [3240, -88], [3440, -25], [3680, -45],
    [3980, -90], [4180, -25], [4380, -88], [4660, -88],
    // Phase 3
    [4930, -45], [5220, -90], [5380, -25], [5540, -88], [5800, -88], [6030, -45],
    [6320, -90], [6480, -25], [6640, -88], [6820, -30]
  ];
  return coords.map(([x, dy], idx) => ({
    id: idx + 1,
    x,
    y: getRoadY(x) + dy,
    collected: false
  }));
}

const STREET_PROPS = {
  houses: [
    { x: 260, idx: 0 }, { x: 1080, idx: 1 }, { x: 1460, idx: 2 }, { x: 2180, idx: 4 },
    { x: 2920, idx: 5 }, { x: 3340, idx: 6 }, { x: 4040, idx: 7 }, { x: 4480, idx: 9 },
    { x: 5260, idx: 10 }, { x: 5680, idx: 11 }, { x: 6360, idx: 0 }, { x: 6760, idx: 2 }
  ],
  spectators: [
    { x: 960, sp: 0 }, { x: 1010, sp: 1 }, { x: 1310, sp: 2 }, { x: 1360, sp: 3 },
    { x: 1620, sp: 4 }, { x: 2080, sp: 5 }, { x: 2340, sp: 6 },
    { x: 2800, sp: 7 }, { x: 2850, sp: 0 }, { x: 3180, sp: 1 }, { x: 3460, sp: 2 },
    { x: 3940, sp: 3 }, { x: 4280, sp: 4 }, { x: 4620, sp: 5 },
    { x: 5160, sp: 6 }, { x: 5480, sp: 7 }, { x: 5760, sp: 0 }, { x: 6260, sp: 1 }, { x: 6580, sp: 2 }
  ],
  trees: [
    // Top grass trees (behind road)
    { x: 540, side: -1 }, { x: 1780, side: -1 }, { x: 2560, side: -1 },
    { x: 3680, side: -1 }, { x: 4920, side: -1 }, { x: 6020, side: -1 },
    // Bottom grass trees (foreground clusters like parte-1 & parte-2)
    { x: 180, side: 1 }, { x: 340, side: 1 }, { x: 760, side: 1 }, { x: 1220, side: 1 },
    { x: 1620, side: 1 }, { x: 2040, side: 1 }, { x: 2480, side: 1 }, { x: 2980, side: 1 },
    { x: 3420, side: 1 }, { x: 3880, side: 1 }, { x: 4320, side: 1 }, { x: 4760, side: 1 },
    { x: 5200, side: 1 }, { x: 5640, side: 1 }, { x: 6120, side: 1 }, { x: 6560, side: 1 },
    { x: 6960, side: 1 }
  ]
};

export default function MascaradaCanvas({
  minigame,
  character = 'Mike',
  onComplete,
  playSfx,
  isGameplayPaused: isPausedProp
}) {
  const canvasRef = useRef(null);
  const { playMusic, playVoice } = useAudio();
  const { isGameplayPaused: isPausedCtx } = useGame();
  const isPaused = Boolean(isPausedProp || isPausedCtx);

  const [phase, setPhase] = useState('instructions'); // 'instructions' | 'countdown' | 'playing' | 'finished'
  const [countdownText, setCountdownText] = useState('Ready!');
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [speedPhase, setSpeedPhase] = useState(1);
  const [speedBanner, setSpeedBanner] = useState(null);
  const [resultState, setResultState] = useState(null);

  const phaseRef = useRef('instructions');
  phaseRef.current = phase;
  const pausedRef = useRef(false);
  pausedRef.current = isPaused;

  const keysRef = useRef({ left: false, right: false, jump: false });

  useEffect(() => {
    if (isPaused) {
      keysRef.current = { left: false, right: false, jump: false };
    }
  }, [isPaused]);
  const spritesRef = useRef({
    player: [],
    giganta: [],
    diablo: [],
    houses: {},
    spectators: [],
    plainBlock: null,
    concrete: null,
    coin: null,
    smoke: null
  });

  const stateRef = useRef(null);

  const resetGameState = useCallback(() => {
    const startY = getRoadY(260);
    stateRef.current = {
      player: {
        x: 260,
        y: startY,
        vx: 0,
        vy: 0,
        grounded: true,
        stumbleTimer: 0,
        animTimer: 0,
        animFrame: 0
      },
      chaser: {
        active: false,
        x: -110,
        y: startY,
        animTimer: 0,
        speedPhase: 1
      },
      camera: { x: 0, y: startY - CANVAS_H * 0.62 },
      coins: buildInitialCoins(),
      obstacles: buildInitialObstacles(),
      coinsEarnedInRun: 0,
      particles: [],
      smokes: [],
      smokeCooldown: 0,
      time: 0
    };
    setCoinsCollected(0);
    setSpeedPhase(1);
    setSpeedBanner(null);
    setResultState(null);
  }, []);

  // Preload original Unity sprites
  useEffect(() => {
    const loadImg = (rel) => {
      const img = new Image();
      img.src = assetUrl(rel);
      return img;
    };

    const playerFiles =
      character === 'Lisa'
        ? [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `sprites/Lisa_${n}.png`)
        : [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => `sprites/Mike_${n}.png`);

    const houseIndices = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11];
    const houses = {};
    houseIndices.forEach((idx) => {
      houses[idx] = loadImg(`sprites/Casas_tipicas_${idx}.png`);
    });

    const spectatorFiles = [
      'sprites/Objetos_para_meter_en_UNITY_7.png',
      'sprites/Objetos_para_meter_en_UNITY_9.png',
      'sprites/Objetos_para_meter_en_UNITY_18.png',
      'sprites/Objetos_para_meter_en_UNITY_19.png',
      'sprites/Objetos_para_meter_en_UNITY_20.png',
      'sprites/Objetos_para_meter_en_UNITY_21.png'
    ];

    spritesRef.current = {
      player: playerFiles.map(loadImg),
      giganta: Array.from({ length: 13 }, (_, i) => loadImg(`sprites/Giganta_anim_${i}.png`)),
      diablo: Array.from({ length: 13 }, (_, i) => loadImg(`sprites/Diablo_anim_${i}.png`)),
      houses,
      spectators: spectatorFiles.map(loadImg),
      plainBlock: loadImg('sprites/Plain_Block.png'),
      concrete: loadImg('sprites/Concrete.png'),
      coin: loadImg('sprites/moneda.png'),
      smoke: loadImg('sprites/CartoonSmoke01_Small.png')
    };

    resetGameState();
  }, [character, resetGameState]);

  // Play original Mascarada cimarrona music & instructions voiceover
  useEffect(() => {
    playMusic(6); // audio/Heredia_-_Mascarada_2.m4a
    playVoice('audio/Instrucciones_locutor_masc.m4a');
  }, [playMusic, playVoice]);

  const startCountdown = useCallback(() => {
    playSfx?.(38, 0.4);
    setCountdownText('Ready!');
    setPhase('countdown');
  }, [playSfx]);

  // Countdown sequence (pauses cleanly if a global modal opens mid-countdown)
  useEffect(() => {
    if (phase !== 'countdown' || isPaused) return;
    setCountdownText('Ready!');
    const t1 = setTimeout(() => setCountdownText('Set!'), 750);
    const t2 = setTimeout(() => setCountdownText('Goooo!'), 1500);
    const t3 = setTimeout(() => {
      setPhase('playing');
      const st = stateRef.current;
      if (st) {
        st.chaser.active = true;
        st.smokes.push({
          x: st.player.x - 170,
          y: st.player.y - 45,
          life: 0.85,
          maxLife: 0.85,
          scale: 1.5
        });
      }
    }, 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase, isPaused]);

  const handleRetry = useCallback(() => {
    playSfx?.(38, 0.4);
    resetGameState();
    startCountdown();
  }, [playSfx, resetGameState, startCountdown]);

  const handleReturnToMap = useCallback(() => {
    playSfx?.(38, 0.4);
    if (!resultState) return;
    onComplete({
      won: resultState.won,
      score: resultState.coinsEarned,
      coinsEarned: resultState.coinsEarned,
      returnToMapImmediately: true,
      summary: resultState.won
        ? `Escaped the Barva Mascarada parade and collected ${resultState.coinsEarned} coins!`
        : 'You were caught by the Mascarada! Try again.'
    });
  }, [onComplete, playSfx, resultState]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (pausedRef.current) return;
      if (phaseRef.current === 'instructions' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        startCountdown();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        keysRef.current.jump = true;
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.jump = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startCountdown]);

  // Main requestAnimationFrame loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const finishRun = (won) => {
      const st = stateRef.current;
      if (!st || phaseRef.current === 'finished') return;
      phaseRef.current = 'finished';
      setPhase('finished');
      if (won) {
        const total = st.coinsEarnedInRun + 1000;
        setResultState({ won: true, coinsEarned: total });
        playVoice('audio/locutor_masc_WELL_DONE.m4a');
        setTimeout(() => playVoice('audio/locutor_masc_KEEP_COINS.m4a'), 1400);
      } else {
        setResultState({ won: false, coinsEarned: 0 });
        playSfx?.(37, 0.55);
        playVoice('audio/locutor_masc_BEATEN.m4a');
      }
    };

    const update = (dt) => {
      const st = stateRef.current;
      if (!st) return;
      st.time += dt;

      const p = st.player;
      const ch = st.chaser;

      if (phaseRef.current === 'playing') {
        // Stumble recovery timer
        if (p.stumbleTimer > 0) {
          p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
        }

        // Player runs forward (auto-run right, can slow slightly with Left or sprint with Right)
        const targetSpeed =
          p.stumbleTimer > 0
            ? STUMBLE_SPEED
            : keysRef.current.left
              ? PLAYER_BASE_SPEED * 0.65
              : PLAYER_BASE_SPEED;
        p.vx = targetSpeed;

        // Jump
        if (keysRef.current.jump && p.grounded) {
          p.vy = JUMP_VELOCITY;
          p.grounded = false;
          playSfx?.(38, 0.28);
        }

        p.x += p.vx * dt;
        p.vy += GRAVITY * dt;
        p.y += p.vy * dt;

        // Ground collision with winding road
        const groundY = getRoadY(p.x);
        if (p.y >= groundY) {
          p.y = groundY;
          p.vy = 0;
          p.grounded = true;
        }

        // Run animation
        p.animTimer += dt * (p.stumbleTimer > 0 ? 7 : 13);
        p.animFrame = Math.floor(p.animTimer) % Math.max(1, spritesRef.current.player.length);

        // Obstacle collisions (stumble if not jumped over)
        for (let i = 0; i < st.obstacles.length; i++) {
          const ob = st.obstacles[i];
          if (ob.hit) continue;
          const withinX = Math.abs(p.x - ob.x) < ob.w * 0.5 + 14;
          const feetAboveObstacle = p.y < ob.y - ob.h + 10;
          if (withinX && !feetAboveObstacle) {
            ob.hit = true;
            p.stumbleTimer = 0.6;
            playSfx?.(37, 0.35);
            // Dust burst on stumble
            st.smokes.push({
              x: ob.x,
              y: ob.y - 20,
              life: 0.45,
              maxLife: 0.45,
              scale: 0.85
            });
          }
        }

        // Collect coins (+100 each, low SFX volume so cimarrona music stays prominent!)
        for (let i = 0; i < st.coins.length; i++) {
          const c = st.coins[i];
          if (c.collected) continue;
          const dx = p.x - c.x;
          const dy = (p.y - 34) - c.y;
          if (dx * dx + dy * dy < 44 * 44) {
            c.collected = true;
            st.coinsEarnedInRun += 100;
            setCoinsCollected(st.coinsEarnedInRun);
            playSfx?.(36, 0.22); // Subtle chime so cimarrona leads
            for (let k = 0; k < 10; k++) {
              const ang = (Math.PI * 2 * k) / 10;
              st.particles.push({
                x: c.x,
                y: c.y,
                vx: Math.cos(ang) * (85 + Math.random() * 55),
                vy: Math.sin(ang) * (85 + Math.random() * 55),
                life: 0.35,
                maxLife: 0.35
              });
            }
          }
        }

        // Progressive speed phase transitions (replacing old tier drops)
        const nextPhase = p.x >= PHASE_3_X ? 3 : p.x >= PHASE_2_X ? 2 : 1;
        if (nextPhase > ch.speedPhase) {
          ch.speedPhase = nextPhase;
          setSpeedPhase(nextPhase);
          setSpeedBanner(nextPhase === 2 ? 'Phase 2 — Mascarada Faster!' : 'Final Sprint — Watch Out!');
          setTimeout(() => setSpeedBanner(null), 2000);
          st.smokes.push({
            x: ch.x + 25,
            y: ch.y - 55,
            life: 0.9,
            maxLife: 0.9,
            scale: 1.7
          });
        }

        // Mascarada chaser logic (impassable wall from the left!)
        if (ch.active) {
          ch.animTimer += dt * (9 + ch.speedPhase * 2);
          const phaseSpeed = ch.speedPhase === 1 ? 295 : ch.speedPhase === 2 ? 312 : 326;
          // Mild rubber-banding if player gets way ahead, never exceeds player base speed unless player stumbles
          const gap = p.x - ch.x;
          const chSpeed = gap > 360 ? phaseSpeed + 28 : phaseSpeed;
          ch.x += chSpeed * dt;
          ch.y = getRoadY(ch.x);

          // Periodic bombeta smoke
          st.smokeCooldown -= dt;
          if (st.smokeCooldown <= 0) {
            st.smokeCooldown = 2.2 + Math.random() * 1.2;
            st.smokes.push({
              x: ch.x - 36,
              y: ch.y - 42,
              life: 0.75,
              maxLife: 0.75,
              scale: 1.35
            });
          }

          // Impassable full-height vertical barrier: cannot jump over or get behind the clowns!
          if (p.x <= ch.x + 48) {
            finishRun(false);
          }
        }

        // Win collider check
        if (p.x >= FINISH_X) {
          finishRun(true);
        }
      }

      // Update particles & smokes
      st.particles = st.particles.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        return pt.life > 0;
      });
      st.smokes = st.smokes.filter((sm) => {
        sm.life -= dt;
        return sm.life > 0;
      });

      // Smooth 2D camera follow
      const targetCamX = p.x - CANVAS_W * 0.46;
      const targetCamY = p.y - CANVAS_H * 0.62;
      st.camera.x += (targetCamX - st.camera.x) * Math.min(1, dt * 7);
      st.camera.y += (targetCamY - st.camera.y) * Math.min(1, dt * 5.5);
    };

    const drawPixelTree = (ctx, x, y, scale = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      // Trunk
      ctx.fillStyle = '#7e4f2f';
      ctx.fillRect(-11, -38, 22, 42);
      ctx.fillStyle = '#5c361c';
      ctx.fillRect(3, -38, 8, 42);
      // Clustered pixel-art canopy (matching Foliage Heredia.png)
      ctx.fillStyle = '#4c7b26';
      ctx.beginPath();
      ctx.arc(-18, -54, 26, 0, Math.PI * 2);
      ctx.arc(18, -52, 25, 0, Math.PI * 2);
      ctx.arc(0, -72, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6ea332';
      ctx.beginPath();
      ctx.arc(-14, -62, 20, 0, Math.PI * 2);
      ctx.arc(14, -60, 18, 0, Math.PI * 2);
      ctx.arc(0, -78, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#97c947';
      ctx.beginPath();
      ctx.arc(-10, -78, 12, 0, Math.PI * 2);
      ctx.arc(8, -74, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawObstacle = (ctx, ob) => {
      ctx.save();
      if (ob.hit) ctx.globalAlpha = 0.45;
      const left = ob.x - ob.w / 2;
      const top = ob.y - ob.h;
      if (ob.kind === 'barrier') {
        // Festive yellow/red street barrier
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(left + 4, top + 12, 6, ob.h - 12);
        ctx.fillRect(left + ob.w - 10, top + 12, 6, ob.h - 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(left, top, ob.w, 18);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(left + 8, top, 10, 18);
        ctx.fillRect(left + 28, top, 10, 18);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(left, top, ob.w, 18);
      } else if (ob.kind === 'drum') {
        // Cimarrona street drum
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(left + 2, top + 6, ob.w - 4, ob.h - 6);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(left, top, ob.w, 8);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left + 4, top + 8);
        ctx.lineTo(left + ob.w / 2, top + ob.h - 2);
        ctx.lineTo(left + ob.w - 4, top + 8);
        ctx.stroke();
      } else {
        // Wooden crate
        ctx.fillStyle = '#9a5b25';
        ctx.fillRect(left, top, ob.w, ob.h);
        ctx.strokeStyle = '#5c3310';
        ctx.lineWidth = 3;
        ctx.strokeRect(left, top, ob.w, ob.h);
        ctx.beginPath();
        ctx.moveTo(left, top);
        ctx.lineTo(left + ob.w, top + ob.h);
        ctx.moveTo(left + ob.w, top);
        ctx.lineTo(left, top + ob.h);
        ctx.stroke();
      }
      ctx.restore();
    };

    const draw = () => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      if (!canvas || !st) return;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      // Lush Barva grass background
      ctx.fillStyle = '#4e7a34';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      ctx.translate(-Math.round(st.camera.x), -Math.round(st.camera.y));

      // 1. Draw typical Heredia houses at large 1:1 pixel-art scale flush behind top sidewalk
      for (const h of STREET_PROPS.houses) {
        const img = spritesRef.current.houses[h.idx];
        const ry = getRoadY(h.x);
        if (img && img.complete && img.naturalWidth > 0) {
          const hw = Math.round(img.naturalWidth * 2.3);
          const hh = Math.round(img.naturalHeight * 2.3);
          ctx.drawImage(img, h.x - hw / 2, ry - ROAD_H - 94 - hh + 24, hw, hh);
        }
      }

      // 2. Draw background trees (top grass)
      for (const tr of STREET_PROPS.trees) {
        if (tr.side === -1) {
          const ry = getRoadY(tr.x);
          drawPixelTree(ctx, tr.x, ry - ROAD_H - 96, 1.15);
        }
      }

      // 3. Draw 1:1 Unity Street using original Plain Block.png & Concrete.png tiles
      const pbImg = spritesRef.current.plainBlock;
      const concImg = spritesRef.current.concrete;
      const pbReady = pbImg && pbImg.complete && pbImg.naturalWidth > 0;
      const concReady = concImg && concImg.complete && concImg.naturalWidth > 0;

      for (const s of ROAD_SEGMENTS) {
        const segLen = s.x2 - s.x1;
        const slope = (s.y2 - s.y1) / Math.max(1, segLen);
        const tileW = 72;
        const curbH = 92;
        const roadTileW = 96;

        // Top sidewalk (Plain Block.png tiled along segment)
        for (let x = s.x1; x < s.x2; x += tileW) {
          const w = Math.min(tileW, s.x2 - x);
          const yAtX = s.y1 + (x - s.x1) * slope;
          if (pbReady) {
            ctx.save();
            ctx.translate(x, yAtX - ROAD_H - curbH + 14);
            ctx.transform(1, slope, 0, 1, 0, 0);
            ctx.drawImage(pbImg, 0, 0, w + 1, curbH);
            ctx.restore();
          }
        }

        // Asphalt road (Concrete.png tiled along segment)
        for (let x = s.x1; x < s.x2; x += roadTileW) {
          const w = Math.min(roadTileW, s.x2 - x);
          const yAtX = s.y1 + (x - s.x1) * slope;
          if (concReady) {
            ctx.save();
            ctx.translate(x, yAtX - ROAD_H + 12);
            ctx.transform(1, slope, 0, 1, 0, 0);
            ctx.drawImage(concImg, 0, 0, w + 1, ROAD_H + 6);
            ctx.restore();
          } else {
            ctx.fillStyle = '#2d3b46';
            ctx.fillRect(x, yAtX - ROAD_H + 12, w + 1, ROAD_H + 6);
          }
        }

        // Bottom sidewalk (Plain Block.png tiled along segment)
        for (let x = s.x1; x < s.x2; x += tileW) {
          const w = Math.min(tileW, s.x2 - x);
          const yAtX = s.y1 + (x - s.x1) * slope;
          if (pbReady) {
            ctx.save();
            ctx.translate(x, yAtX + 16);
            ctx.transform(1, slope, 0, 1, 0, 0);
            ctx.drawImage(pbImg, 0, 0, w + 1, curbH);
            ctx.restore();
          }
        }
      }

      // 4. Draw original pixel-art Spectators standing right on the Plain Block top sidewalk
      for (const sp of STREET_PROPS.spectators) {
        const img = spritesRef.current.spectators[sp.sp % spritesRef.current.spectators.length];
        const ry = getRoadY(sp.x);
        if (img && img.complete && img.naturalWidth > 0) {
          const sw = Math.round(img.naturalWidth * 2.1);
          const sh = Math.round(img.naturalHeight * 2.1);
          ctx.drawImage(img, sp.x - sw / 2, ry - ROAD_H - 18 - sh, sw, sh);
        }
      }

      // 5. Draw Finish Line Banner
      const finY = getRoadY(FINISH_X);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(FINISH_X - 5, finY - ROAD_H - 64, 10, ROAD_H + 80);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(FINISH_X - 48, finY - ROAD_H - 92, 96, 30);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH!', FINISH_X, finY - ROAD_H - 72);

      // 6. Draw Jumpable Obstacles
      for (const ob of st.obstacles) {
        drawObstacle(ctx, ob);
      }

      // 7. Draw Floating Coins
      const coinImg = spritesRef.current.coin;
      for (const c of st.coins) {
        if (c.collected) continue;
        const bob = Math.sin(st.time * 5 + c.id) * 4;
        if (coinImg && coinImg.complete && coinImg.naturalWidth > 0) {
          ctx.drawImage(coinImg, c.x - 17, c.y - 17 + bob, 34, 34);
        }
      }

      // 8. Draw Mascarada Troupe (Impassable Chaser Wall: Diablos + La Giganta)
      const ch = st.chaser;
      if (ch.active) {
        const gigFrames = spritesRef.current.giganta;
        const diaFrames = spritesRef.current.diablo;
        const gImg = gigFrames[Math.floor(ch.animTimer) % Math.max(1, gigFrames.length)];
        const dImg = diaFrames[Math.floor(ch.animTimer * 1.2) % Math.max(1, diaFrames.length)];

        const drawSprite = (img, ox, oy, w, h) => {
          if (!img || !img.complete || img.naturalWidth === 0) return;
          ctx.drawImage(img, ch.x + ox - w / 2, ch.y + oy - h, w, h);
        };

        // Compact festive formation matching parte-1 & parte-2
        drawSprite(gImg, -108, -14, 72, 132);
        drawSprite(dImg, -68, -6, 48, 74);
        drawSprite(dImg, -36, 4, 48, 74);
        drawSprite(gImg, 4, 2, 76, 138);
      }

      // 9. Draw Player (Mike / Lisa)
      const p = st.player;
      const pFrames = spritesRef.current.player;
      const pImg = pFrames[p.animFrame] || pFrames[0];
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x, getRoadY(p.x) + 2, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (pImg && pImg.complete && pImg.naturalWidth > 0) {
        ctx.save();
        if (p.stumbleTimer > 0 && Math.floor(st.time * 18) % 2 === 0) {
          ctx.globalAlpha = 0.55;
        }
        ctx.drawImage(pImg, p.x - 26, p.y - 68, 52, 68);
        ctx.restore();
      }

      // 10. Draw Foreground Trees (bottom grass)
      for (const tr of STREET_PROPS.trees) {
        if (tr.side === 1) {
          const ry = getRoadY(tr.x);
          drawPixelTree(ctx, tr.x, ry + 16 + CURB_TOP_H + CURB_FACE_H + 86, 1.15);
        }
      }

      // 11. Draw Smoke Puffs (CartoonSmoke01_Small.png)
      const smokeImg = spritesRef.current.smoke;
      for (const sm of st.smokes) {
        const alpha = Math.max(0, sm.life / sm.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        const size = 98 * sm.scale * (1.2 - alpha * 0.3);
        if (smokeImg && smokeImg.complete && smokeImg.naturalWidth > 0) {
          ctx.drawImage(smokeImg, sm.x - size / 2, sm.y - size / 2, size, size);
        }
        ctx.restore();
      }

      // 12. Draw Yellow Coin Spark Particles
      for (const pt of st.particles) {
        ctx.fillStyle = '#fde047';
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    const loop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!pausedRef.current) {
        update(dt);
      }
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playSfx, playVoice]);

  return (
    <div
      onClick={() => {
        if (!pausedRef.current && phaseRef.current === 'playing' && stateRef.current?.player.grounded) {
          stateRef.current.player.vy = JUMP_VELOCITY;
          stateRef.current.player.grounded = false;
          playSfx?.(38, 0.28);
        }
      }}
      className="relative w-full h-full flex items-center justify-center bg-[#2c4a1d] overflow-hidden select-none"
    >
      {/* 2D Canvas */}
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-full object-contain"
      />

      {/* Live HUD Pill (coins + current speed phase) */}
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 z-20 flex items-center gap-2.5 px-3 py-1 rounded-full bg-slate-950/75 border border-amber-400/70 text-amber-300 font-fredoka text-sm shadow">
          <img src={assetUrl('sprites/moneda.png')} alt="Coins" className="w-5 h-5 object-contain" />
          <span>+{coinsCollected}</span>
          <span className="text-[11px] font-hanken px-2 py-0.5 rounded-full bg-sky-800/80 text-sky-100">
            Stage {speedPhase}/3
          </span>
          <span className="text-[11px] font-hanken text-sky-200 hidden sm:inline">
            Space / ↑ / Click: Jump
          </span>
        </div>
      )}

      {/* Speed-up phase banner */}
      {speedBanner && phase === 'playing' && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-5 py-1.5 rounded-full bg-amber-400 text-slate-950 font-amaranth font-bold text-sm sm:text-base shadow-xl animate-bounce pointer-events-none">
          {speedBanner}
        </div>
      )}

      {/* Phase 1: Original Fungus-style INSTRUCTIONS bar */}
      {phase === 'instructions' && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            startCountdown();
          }}
          className="absolute inset-x-4 bottom-4 z-30 rounded-xl border-2 border-white/80 bg-[#3f444a]/95 p-4 sm:p-5 shadow-2xl cursor-pointer"
        >
          <div className="text-xs sm:text-sm font-bold tracking-wider text-slate-200 uppercase mb-1">
            INSTRUCTIONS:
          </div>
          <p className="font-hanken text-sm sm:text-lg text-white leading-snug pr-10">
            In this challenge, you must escape from the noisy &quot;mascarada&quot; and collect the coins along the way. Jump over street obstacles!
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startCountdown();
            }}
            aria-label="Start"
            className="absolute right-3 bottom-3 w-8 h-8 rounded-full bg-sky-500 hover:bg-sky-400 border-2 border-white flex items-center justify-center text-white font-bold shadow animate-bounce"
          >
            ▼
          </button>
        </div>
      )}

      {/* Phase 2: Ready! / Set! / Goooo! Banner */}
      {phase === 'countdown' && (
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 bg-black/45 py-4 text-center pointer-events-none">
          <span className="font-hanken text-4xl sm:text-5xl font-bold text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]">
            {countdownText}
          </span>
        </div>
      )}

      {/* Phase 4: Finish / Defeat Overlay (1:1 Unity "You collected:" screen for both win & lose) */}
      {phase === 'finished' && resultState && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 text-center text-white"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.52)' }}
        >
          <h2
            className="font-hanken drop-shadow"
            style={{ fontSize: 'clamp(36px, 5vw, 56px)', fontWeight: 400, marginBottom: '22px' }}
          >
            You collected:
          </h2>

          <div className="flex items-center justify-center gap-5" style={{ marginBottom: '48px' }}>
            <span
              className="font-hanken drop-shadow"
              style={{ fontSize: 'clamp(34px, 4.5vw, 52px)', fontWeight: 300 }}
            >
              {resultState.coinsEarned}
            </span>
            <img
              src={assetUrl('sprites/es-moneda.png')}
              alt="Coins"
              style={{ width: '44px', height: '44px', objectFit: 'contain' }}
              className="drop-shadow"
            />
          </div>

          <div className="flex flex-col gap-3.5 w-full" style={{ maxWidth: '280px' }}>
            <button
              type="button"
              onClick={handleRetry}
              style={{
                backgroundImage: `url("${assetUrl('sprites/boton_2.png')}")`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                height: '46px'
              }}
              className="w-full flex items-center justify-center font-hanken text-xl text-white hover:scale-[1.02] active:scale-[0.98] transition"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleReturnToMap}
              style={{
                backgroundImage: `url("${assetUrl('sprites/boton_2.png')}")`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                height: '46px'
              }}
              className="w-full flex items-center justify-center font-hanken text-xl text-white hover:scale-[1.02] active:scale-[0.98] transition"
            >
              Return to map
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
