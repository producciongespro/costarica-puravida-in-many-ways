import React, { useEffect, useRef, useState, useCallback } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { useAudio } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import herediaFlowersMap from '../../data/herediaFlowersMap.json';

const CANVAS_W = 960;
const CANVAS_H = 540;
const PX_PER_UNIT = 54; // Exact 1:1 Unity camera zoom
const MAP_BOUNDS = herediaFlowersMap.bounds;
const WORLD_W = Math.ceil((MAP_BOUNDS.maxX - MAP_BOUNDS.minX) * PX_PER_UNIT);
const WORLD_H = Math.ceil((MAP_BOUNDS.maxY - MAP_BOUNDS.minY) * PX_PER_UNIT);
const PLAYER_SPEED = 290;
const COMPLETION_BONUS = 2000;

const u2px = (ux, uy) => ({
  x: (ux - MAP_BOUNDS.minX) * PX_PER_UNIT,
  y: (MAP_BOUNDS.maxY - uy) * PX_PER_UNIT
});

// Real Unity BoxCollider2Ds extracted directly from level30 (153 solid colliders)
const COLLIDERS = (herediaFlowersMap.colliders || []).map(([ux, uy, uw, uh]) => ({
  x: (ux - MAP_BOUNDS.minX) * PX_PER_UNIT,
  y: (MAP_BOUNDS.maxY - (uy + uh)) * PX_PER_UNIT,
  w: uw * PX_PER_UNIT,
  h: uh * PX_PER_UNIT
}));

// Real Unity EdgeCollider2D wall polylines extracted directly from level30 (196 wall segments)
const EDGE_COLLIDERS = (herediaFlowersMap.edgeColliders || []).map(([x1, y1, x2, y2]) => ({
  x1: (x1 - MAP_BOUNDS.minX) * PX_PER_UNIT,
  y1: (MAP_BOUNDS.maxY - y1) * PX_PER_UNIT,
  x2: (x2 - MAP_BOUNDS.minX) * PX_PER_UNIT,
  y2: (MAP_BOUNDS.maxY - y2) * PX_PER_UNIT
}));

function pointToSegDistSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

const FLOWER_SHOP_POS = u2px(33.95, -4.33);
const PLAYER_START_POS = u2px(33.95, -6.1);

// Coins in Unity world coordinates (converted to px)
const INITIAL_COINS = [
  [27.5, -5.8], [24.0, -5.8], [18.0, -5.8], [12.0, -5.8], [4.0, -5.8],
  [-4.0, -5.8], [-14.0, -5.8], [-22.0, -5.8], [-30.0, -5.8],
  [-26.0, 2.0], [-20.0, 4.0], [-14.0, 6.0],
  [24.0, -14.0], [16.0, -22.0], [8.0, -28.0], [-4.0, -34.0], [-18.0, -40.0], [-26.0, -46.0]
].map(([ux, uy]) => {
  const p = u2px(ux, uy);
  return [p.x, p.y];
});

// Exact Unity level30 NPC bystander positions (on walkable sidewalks/park paths)
const BYSTANDERS = [
  { id: 'park_npc1', ...u2px(4.83, -20.07), sp: 0, name: 'Townsperson' },
  { id: 'park_npc2', ...u2px(-6.77, -19.28), sp: 1, name: 'Townsperson' },
  { id: 'west_npc', ...u2px(-26.97, -15.18), sp: 2, name: 'Townsperson' },
  { id: 'south_npc', ...u2px(1.53, -34.16), sp: 4, name: 'Townsperson' }
];

// Exact Unity level30 mission target positions (Personaje1..Personaje5 — fixed, not random)
const MISSION_TARGETS = {
  1: { ...u2px(-14.72, 11.38), name: 'Shy Boy', sp: 3 },
  2: { ...u2px(-31.06, -53.52), name: 'Supermarket Owner', sp: 0 },
  3: { ...u2px(1.47, -24.11), name: 'María the Dancer', sp: 5 },
  4: { ...u2px(1.47, -41.08), name: 'Running Girl', sp: 2 },
  5: { ...u2px(-27.71, -41.15), name: 'Secret Admirer', sp: 1 }
};

function getMissionClue(missionNum) {
  switch (missionNum) {
    case 1:
      return {
        speaker: 'Flower shop owner Daniela:',
        text: 'These flowers are for a boy who is a little shy. The instructions say he will be near the church.',
        voice: 'audio/OK_003_Heredia_entrega_de_Flores_Maria_002.m4a'
      };
    case 2:
      return {
        speaker: 'Flower shop owner Daniela:',
        text: "The next delivery is for the owner of the supermarket, located across from the park's southwest corner.",
        voice: 'audio/OK_005_Heredia_flores_supermercado_Daniela_001.m4a'
      };
    case 3:
      return {
        speaker: 'Flower shop owner Daniela:',
        text: "This flower bouquet is for María. She's a dancer who is performing today at the park.",
        voice: 'audio/OK_Heredia_Flores_entrega_Entrega_Maria_Daniela_001.m4a'
      };
    case 4:
      return {
        speaker: 'Flower shop owner Daniela:',
        text: "The girl's boyfriend said she likes to run around the park. She must be very fast so stay alert.",
        voice: 'audio/OK_Heredia_Flores_entrega_chica_corriendo_Daniela_001.m4a'
      };
    case 5:
      return {
        speaker: 'Flower shop owner Daniela:',
        text: "We received a letter asking for you to go to the park's southwest corner... And the letter said you should not bring flowers... That's odd...",
        voice: 'audio/OK_Heredia_Flores_Entrega_admirador_Daniela_001.m4a'
      };
    default:
      return null;
  }
}

function getBystanderHint(missionNum) {
  switch (missionNum) {
    case 1:
      return 'Looking for the church? Head NORTH along the avenue to the Church Plaza!';
    case 2:
      return "The Supermarket is across from the park's SOUTHWEST corner — go WEST and SOUTH!";
    case 3:
      return 'María is the dancer performing right on the center stage inside the Central Park!';
    case 4:
      return 'I saw the running girl stop near the orange car at the SOUTHWEST side of the park!';
    case 5:
      return "Someone is waiting for you at the park's SOUTHWEST corner, near the fountains!";
    default:
      return 'Head back EAST and NORTH to Daniela’s Flower Shop for your next order!';
  }
}

export default function DeliveringFlowersCanvas({
  character = 'Mike',
  onComplete,
  playSfx,
  isGameplayPaused: isPausedProp
}) {
  const canvasRef = useRef(null);
  const { playMusic, playVoice, stopVoice } = useAudio();
  const { addCoins, isGameplayPaused: isPausedCtx } = useGame();
  const isPaused = Boolean(isPausedProp || isPausedCtx);

  const isLisa = String(character).toLowerCase() === 'lisa';
  const playerName = isLisa ? 'Lisa' : 'Mike';

  // UI States
  const [showTutorial, setShowTutorial] = useState(true);
  const [deliveries, setDeliveries] = useState(0);
  const [carryingFlowers, setCarryingFlowers] = useState(false);
  const [runCoins, setRunCoins] = useState(0);
  const [dialog, setDialog] = useState(null); // { speaker, text, voice, onClose }
  const [visibleChars, setVisibleChars] = useState(0);
  const [fadeBlack, setFadeBlack] = useState(false);
  const [nearbyPrompt, setNearbyPrompt] = useState(null);
  const [finished, setFinished] = useState(false);

  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const pausedRef = useRef(false);
  pausedRef.current = isPaused;
  const dialogRef = useRef(null);
  dialogRef.current = dialog;
  const tutorialRef = useRef(true);
  tutorialRef.current = showTutorial;
  const finishedRef = useRef(false);
  finishedRef.current = finished;

  useEffect(() => {
    if (isPaused) {
      keysRef.current = { up: false, down: false, left: false, right: false };
    }
  }, [isPaused]);

  const spritesRef = useRef({
    mapCanvas: null,
    playerSheet: null,
    npcs: [],
    coin: null
  });

  const stateRef = useRef(null);

  const resetGame = useCallback(() => {
    stateRef.current = {
      player: { x: PLAYER_START_POS.x, y: PLAYER_START_POS.y, dir: 'down', animTimer: 0, animFrame: 0 },
      camera: { x: PLAYER_START_POS.x - CANVAS_W / 2, y: PLAYER_START_POS.y - CANVAS_H / 2 },
      // missionStep:
      // 1..5 = active mission number
      // missionStage: 'need_order' | 'delivering' | 'return_admirer' | 'done'
      missionNum: 1,
      missionStage: 'delivering',
      coins: INITIAL_COINS.map(([x, y], i) => ({ id: i + 1, x, y, collected: false })),
      coinsEarnedInRun: 0,
      particles: [],
      time: 0
    };
    setDeliveries(0);
    setCarryingFlowers(true);
    setRunCoins(0);
    setFinished(false);
    setShowTutorial(true);
    setDialog(null);
  }, []);

  // Preload original sprites
  useEffect(() => {
    const loadImg = (rel) => {
      const img = new Image();
      img.src = assetUrl(rel);
      return img;
    };
    const playerFiles = isLisa
      ? [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `sprites/Lisa_${n}.png`)
      : [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => `sprites/Mike_${n}.png`);
    const npcFiles = [
      'sprites/Objetos_para_meter_en_UNITY_7.png',
      'sprites/Objetos_para_meter_en_UNITY_9.png',
      'sprites/Objetos_para_meter_en_UNITY_18.png',
      'sprites/Objetos_para_meter_en_UNITY_19.png',
      'sprites/Objetos_para_meter_en_UNITY_20.png',
      'sprites/Objetos_para_meter_en_UNITY_21.png'
    ];
    const atlasHeredia = loadImg('textures/Heredia_Entrega_de_Flores.png');
    const atlasRoguelike = loadImg('textures/roguelikeCity_32x32.png');
    const atlasObj0 = loadImg('textures/Objetos_para_integrar_en_UNITY.png');
    const atlasObj1 = loadImg('textures/Objetos_para_integrar_en_UNITY_1.png');

    const tryBakeMap = () => {
      if (
        !atlasHeredia.complete ||
        !atlasRoguelike.complete ||
        !atlasObj0.complete ||
        !atlasObj1.complete ||
        atlasHeredia.naturalWidth === 0 ||
        atlasRoguelike.naturalWidth === 0 ||
        atlasObj0.naturalWidth === 0 ||
        atlasObj1.naturalWidth === 0
      ) {
        return;
      }
      const off = document.createElement('canvas');
      off.width = WORLD_W;
      off.height = WORLD_H;
      const octx = off.getContext('2d');
      octx.imageSmoothingEnabled = false;
      octx.fillStyle = '#c5cdd4';
      octx.fillRect(0, 0, WORLD_W, WORLD_H);

      // 1. Bake all static Tiled2Unity mesh layers (skip animated fountain frames)
      for (const layer of herediaFlowersMap.layers) {
        if (layer.anim) continue;
        const tex = layer.tex === 'roguelike' ? atlasRoguelike : atlasHeredia;
        const tw = tex.naturalWidth;
        const th = tex.naturalHeight;
        for (const [wx, wy, ww, wh, u, v, uw, vh, fx = 0, fy = 0] of layer.quads) {
          const dx = (wx - MAP_BOUNDS.minX) * PX_PER_UNIT;
          const dy = (MAP_BOUNDS.maxY - (wy + wh)) * PX_PER_UNIT;
          const dw = ww * PX_PER_UNIT;
          const dh = wh * PX_PER_UNIT;
          const sx = u * tw;
          const sy = (1 - (v + vh)) * th;
          const sw = uw * tw;
          const sh = vh * th;
          if (sw > 0 && sh > 0) {
            if (fx || fy) {
              octx.save();
              octx.translate(dx + (fx ? dw : 0), dy + (fy ? dh : 0));
              octx.scale(fx ? -1 : 1, fy ? -1 : 1);
              octx.drawImage(tex, sx, sy, sw, sh, 0, 0, dw + 0.5, dh + 0.5);
              octx.restore();
            } else {
              octx.drawImage(tex, sx, sy, sw, sh, dx, dy, dw + 0.5, dh + 0.5);
            }
          }
        }
      }

      // 2. Bake all 124 active Unity SpriteRenderer props (Flower Shop kiosk, traffic lights, hydrants, etc.)
      for (const pr of herediaFlowersMap.props || []) {
        const tex = pr.tex === 'obj0' ? atlasObj0 : atlasObj1;
        const th = tex.naturalHeight;
        const [rx, ry, rw, rh] = pr.rect;
        const sy = th - (ry + rh);
        const dx = (pr.x - MAP_BOUNDS.minX) * PX_PER_UNIT;
        const dy = (MAP_BOUNDS.maxY - (pr.y + pr.h)) * PX_PER_UNIT;
        const dw = pr.w * PX_PER_UNIT;
        const dh = pr.h * PX_PER_UNIT;
        if (rw > 0 && rh > 0) {
          octx.save();
          if (pr.fx) {
            octx.translate(dx + dw, dy);
            octx.scale(-1, 1);
            octx.drawImage(tex, rx, sy, rw, rh, 0, 0, dw, dh);
          } else {
            octx.drawImage(tex, rx, sy, rw, rh, dx, dy, dw, dh);
          }
          octx.restore();
        }
      }
      spritesRef.current.mapCanvas = off;
    };

    atlasHeredia.onload = tryBakeMap;
    atlasRoguelike.onload = tryBakeMap;
    atlasObj0.onload = tryBakeMap;
    atlasObj1.onload = tryBakeMap;

    spritesRef.current = {
      mapCanvas: null,
      atlasHeredia,
      atlasRoguelike,
      playerSheet: loadImg(isLisa ? 'textures/Lisa.png' : 'textures/Mike.png'),
      npcs: npcFiles.map(loadImg),
      coin: loadImg('sprites/moneda.png')
    };
    tryBakeMap();
    resetGame();
  }, [isLisa, resetGame]);

  // Play Heredia Delivering Flowers music
  useEffect(() => {
    playMusic(5); // audio/Heredia_-_Reparto_de_flores.m4a
  }, [playMusic]);

  const openDialog = useCallback(
    (speaker, text, voice, onClose) => {
      setVisibleChars(0);
      setDialog({ speaker, text, voice, onClose });
      if (voice) {
        playVoice(voice);
      }
    },
    [playVoice]
  );

  // Typewriter for in-game dialog
  useEffect(() => {
    if (!dialog || isPaused) return;
    if (visibleChars >= dialog.text.length) return;
    const t = setTimeout(() => {
      setVisibleChars((c) => Math.min(dialog.text.length, c + 1));
    }, 24);
    return () => clearTimeout(t);
  }, [dialog, isPaused, visibleChars]);

  const dismissTutorial = useCallback(() => {
    playSfx?.(38, 0.35);
    setShowTutorial(false);
    const clue = getMissionClue(1);
    openDialog(clue.speaker, clue.text, clue.voice, () => {
      setCarryingFlowers(true);
    });
  }, [openDialog, playSfx]);

  const advanceDialog = useCallback(() => {
    if (!dialog) return;
    if (visibleChars < dialog.text.length) {
      setVisibleChars(dialog.text.length);
      return;
    }
    playSfx?.(38, 0.35);
    stopVoice();
    const cb = dialog.onClose;
    setDialog(null);
    if (cb) cb();
  }, [dialog, visibleChars, playSfx, stopVoice]);

  const completeDeliveryTransition = useCallback(
    (newCount, nextMissionNum, isFinal = false) => {
      setFadeBlack(true);
      playSfx?.(36, 0.45);
      setTimeout(() => {
        setDeliveries(newCount);
        setCarryingFlowers(false);
        setFadeBlack(false);
        if (isFinal) {
          addCoins(COMPLETION_BONUS);
          setFinished(true);
          return;
        }
        const st = stateRef.current;
        if (st) {
          st.missionNum = nextMissionNum;
          st.missionStage = 'need_order';
        }
        openDialog(
          playerName,
          'Time to come back to the flower shop for the next order!',
          isLisa
            ? 'audio/OK_Heredia_entrega_de_Flores_Lisa_Time_to_come_back_to_tthe_flower_shop_for_the_next_order_3.m4a'
            : 'audio/Heredia_entrega_de_Flores_Mike_Time_to_come_back_to_tthe_flower_shop_for_the_next_order_1.m4a'
        );
      }, 550);
    },
    [addCoins, isLisa, openDialog, playSfx, playerName]
  );

  const handleInteract = useCallback(() => {
    if (finishedRef.current) return;
    if (tutorialRef.current) {
      dismissTutorial();
      return;
    }
    if (dialogRef.current) {
      advanceDialog();
      return;
    }
    const st = stateRef.current;
    if (!st) return;
    const { x, y } = st.player;

    // 1. Check Flower Shop interaction (Daniela)
    if (Math.hypot(x - FLOWER_SHOP_POS.x, y - FLOWER_SHOP_POS.y) < 130) {
      if (st.missionStage === 'need_order') {
        const clue = getMissionClue(st.missionNum);
        if (clue) {
          st.missionStage = 'delivering';
          openDialog(clue.speaker, clue.text, clue.voice, () => {
            setCarryingFlowers(st.missionNum !== 5);
          });
        }
      } else if (st.missionStage === 'return_admirer') {
        st.missionStage = 'done';
        openDialog(
          'Flower shop owner Daniela:',
          'Oh!! Flowers for me?! From a secret admirer? Thank you so much for helping me with all the deliveries today!',
          'audio/OK_Heredia_Flores_Entrega_admirador_Daniela_002.m4a',
          () => completeDeliveryTransition(5, 5, true)
        );
      } else {
        const clue = getMissionClue(st.missionNum);
        if (clue) openDialog(clue.speaker, clue.text, clue.voice);
      }
      return;
    }

    // 2. Check active Mission Target interaction
    if (st.missionStage === 'delivering') {
      const target = MISSION_TARGETS[st.missionNum];
      if (target && Math.hypot(x - target.x, y - target.y) < 75) {
        if (st.missionNum === 1) {
          openDialog(
            'Shy Boy',
            "Flowers? For me? Thank you. I'm sorry I hid from you, but I'm a bit shy.",
            [
              'audio/OK_Heredia_Flores_Shy_guy_001.m4a',
              'audio/OK_Heredia_Flores_Shy_guy_002.m4a',
              'audio/OK_Heredia_Flores_Shy_guy_003.m4a'
            ],
            () => completeDeliveryTransition(1, 2)
          );
        } else if (st.missionNum === 2) {
          openDialog(
            'Supermarket Owner',
            "Thank you! I didn't expect my wife would remember our anniversary. Have a chocolate.",
            'audio/OK_Heredia_Flores_Supermarket_owner_001_B.m4a',
            () => completeDeliveryTransition(2, 3)
          );
        } else if (st.missionNum === 3) {
          openDialog(
            'María',
            "Is it from a fan? That's so sweet! I love flowers... and fans. Hee, hee.",
            'audio/OK_Heredia_Flores_entrega_Maria_Centro_del_parque_Maria_001.m4a',
            () => completeDeliveryTransition(3, 4)
          );
        } else if (st.missionNum === 4) {
          openDialog(
            'Running Girl',
            'Awww, my boyfriend is so romantic!!! From now on, we will run together!',
            [
              'audio/OK_Heredia_Flores_Chica_corredora_001.m4a',
              'audio/OK_Heredia_Flores_Chica_corredora_002.m4a'
            ],
            () => completeDeliveryTransition(4, 5)
          );
        } else if (st.missionNum === 5) {
          st.missionStage = 'return_admirer';
          setCarryingFlowers(true);
          openDialog(
            'Secret Admirer',
            'Could you give these to the flower shop owner? Tell her they are from me.',
            'audio/OK_Heredia_Flores_Entrega_admirador_Daniela_003.m4a'
          );
        }
        return;
      }
    }

    // 3. Check Bystander directional hints
    for (const b of BYSTANDERS) {
      if (Math.hypot(x - b.x, y - b.y) < 72) {
        const hint =
          st.missionStage === 'delivering'
            ? getBystanderHint(st.missionNum)
            : 'Head back EAST and NORTH to Daniela’s Flower Shop!';
        openDialog(b.name, hint, null);
        return;
      }
    }
  }, [advanceDialog, completeDeliveryTransition, dismissTutorial, openDialog]);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e) => {
      if (pausedRef.current) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleInteract();
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleInteract]);

  // Main Canvas 2D Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const hitsCollider = (nx, ny) => {
      const r = 14;
      const rSq = r * r;
      if (nx < 30 || nx > WORLD_W - 30 || ny < 40 || ny > WORLD_H - 30) return true;
      for (let i = 0; i < EDGE_COLLIDERS.length; i++) {
        const e = EDGE_COLLIDERS[i];
        if (pointToSegDistSq(nx, ny, e.x1, e.y1, e.x2, e.y2) < rSq) return true;
      }
      for (let i = 0; i < COLLIDERS.length; i++) {
        const c = COLLIDERS[i];
        if (nx + r > c.x && nx - r < c.x + c.w && ny + r > c.y && ny - r < c.y + c.h) {
          return true;
        }
      }
      return false;
    };

    const update = (dt) => {
      const st = stateRef.current;
      if (!st) return;
      st.time += dt;

      const canMove = !tutorialRef.current && !dialogRef.current && !finishedRef.current;
      const p = st.player;

      if (canMove) {
        const dx = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        const dy = (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          const vx = (dx / len) * PLAYER_SPEED;
          const vy = (dy / len) * PLAYER_SPEED;
          if (!hitsCollider(p.x + vx * dt, p.y)) p.x += vx * dt;
          if (!hitsCollider(p.x, p.y + vy * dt)) p.y += vy * dt;
          if (Math.abs(dx) >= Math.abs(dy)) p.dir = dx > 0 ? 'right' : 'left';
          else p.dir = dy > 0 ? 'down' : 'up';
          p.animTimer += dt * 8;
          p.animFrame = Math.floor(p.animTimer) % 3;
        } else {
          p.animFrame = 0;
        }

        // Collect coins (+100 real-time to local HUD & global wallet!)
        for (const c of st.coins) {
          if (c.collected) continue;
          if (Math.hypot(p.x - c.x, p.y - c.y) < 34) {
            c.collected = true;
            st.coinsEarnedInRun += 100;
            setRunCoins(st.coinsEarnedInRun);
            addCoins(100);
            playSfx?.(36, 0.22);
            for (let k = 0; k < 8; k++) {
              const ang = (Math.PI * 2 * k) / 8;
              st.particles.push({
                x: c.x,
                y: c.y,
                vx: Math.cos(ang) * 75,
                vy: Math.sin(ang) * 75,
                life: 0.3,
                maxLife: 0.3
              });
            }
          }
        }

        // Check nearby interactive prompt
        let prompt = null;
        if (Math.hypot(p.x - FLOWER_SHOP_POS.x, p.y - FLOWER_SHOP_POS.y) < 130) {
          prompt = 'Press SPACE — Talk to Daniela';
        } else if (st.missionStage === 'delivering') {
          const t = MISSION_TARGETS[st.missionNum];
          if (t && Math.hypot(p.x - t.x, p.y - t.y) < 75) {
            prompt = `Press SPACE — Deliver to ${t.name}`;
          }
        }
        if (!prompt) {
          for (const b of BYSTANDERS) {
            if (Math.hypot(p.x - b.x, p.y - b.y) < 72) {
              prompt = 'Press SPACE — Ask for directions';
              break;
            }
          }
        }
        setNearbyPrompt(prompt);
      }

      st.particles = st.particles.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        return pt.life > 0;
      });

      // Smooth camera clamped to world bounds
      const targetX = Math.max(0, Math.min(WORLD_W - CANVAS_W, p.x - CANVAS_W / 2));
      const targetY = Math.max(0, Math.min(WORLD_H - CANVAS_H, p.y - CANVAS_H / 2));
      st.camera.x += (targetX - st.camera.x) * Math.min(1, dt * 8);
      st.camera.y += (targetY - st.camera.y) * Math.min(1, dt * 8);
    };

    const draw = () => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      if (!canvas || !st) return;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#c5cdd4';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      ctx.translate(-Math.round(st.camera.x), -Math.round(st.camera.y));

      // Draw 1:1 baked Unity Tiled2Unity map from level30 (static layers)
      if (spritesRef.current.mapCanvas) {
        ctx.drawImage(spritesRef.current.mapCanvas, 0, 0);
      }

      // Draw animated Tiled2Unity layers (park fountains water animation — freezes cleanly on pause)
      const animNow = st.time * 1000;
      const atlasHerediaImg = spritesRef.current.atlasHeredia;
      const atlasRoguelikeImg = spritesRef.current.atlasRoguelike;
      for (const layer of herediaFlowersMap.layers) {
        if (!layer.anim) continue;
        // Normalize ultra-fast 10ms Unity cycles (Fuentes2) to 120ms so 60 FPS alternates cleanly
        const scale = layer.anim.total <= 20 ? 12 : 1;
        const total = layer.anim.total * scale;
        const t = animNow % total;
        if (t < layer.anim.start * scale || t >= layer.anim.end * scale) continue;
        const tex = layer.tex === 'roguelike' ? atlasRoguelikeImg : atlasHerediaImg;
        if (!tex || !tex.complete || tex.naturalWidth === 0) continue;
        const tw = tex.naturalWidth;
        const th = tex.naturalHeight;
        for (const [wx, wy, ww, wh, u, v, uw, vh, fx = 0, fy = 0] of layer.quads) {
          const dx = (wx - MAP_BOUNDS.minX) * PX_PER_UNIT;
          const dy = (MAP_BOUNDS.maxY - (wy + wh)) * PX_PER_UNIT;
          const dw = ww * PX_PER_UNIT;
          const dh = wh * PX_PER_UNIT;
          const sx = u * tw;
          const sy = (1 - (v + vh)) * th;
          const sw = uw * tw;
          const sh = vh * th;
          if (sw > 0 && sh > 0) {
            if (fx || fy) {
              ctx.save();
              ctx.translate(dx + (fx ? dw : 0), dy + (fy ? dh : 0));
              ctx.scale(fx ? -1 : 1, fy ? -1 : 1);
              ctx.drawImage(tex, sx, sy, sw, sh, 0, 0, dw + 0.5, dh + 0.5);
              ctx.restore();
            } else {
              ctx.drawImage(tex, sx, sy, sw, sh, dx, dy, dw + 0.5, dh + 0.5);
            }
          }
        }
      }

      // === DANIELA BEHIND THE FLOWER SHOP COUNTER ===
      const danielaImg = spritesRef.current.npcs[2] || spritesRef.current.npcs[0];
      if (danielaImg && danielaImg.complete && danielaImg.naturalWidth > 0) {
        // Draw Daniela's torso/shoulders tucked right underneath the awning edge, flush on top of the brown counter
        ctx.drawImage(
          danielaImg,
          0,
          danielaImg.naturalHeight * 0.42,
          danielaImg.naturalWidth,
          danielaImg.naturalHeight * 0.44,
          FLOWER_SHOP_POS.x - 16,
          FLOWER_SHOP_POS.y + 4,
          34,
          24
        );
      }

      // === COLLECTIBLE COINS ===
      const coinImg = spritesRef.current.coin;
      for (const c of st.coins) {
        if (c.collected) continue;
        const bob = Math.sin(st.time * 4.5 + c.id) * 3;
        if (coinImg && coinImg.complete && coinImg.naturalWidth > 0) {
          ctx.drawImage(coinImg, c.x - 14, c.y - 14 + bob, 28, 28);
        }
      }

      // === BYSTANDER NPCs ===
      for (const b of BYSTANDERS) {
        const img = spritesRef.current.npcs[b.sp % spritesRef.current.npcs.length];
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, b.x - 16, b.y - 44, 32, 48);
        }
      }

      // === ACTIVE MISSION TARGET NPC (with subtle golden beacon) ===
      if (st.missionStage === 'delivering') {
        const target = MISSION_TARGETS[st.missionNum];
        if (target) {
          const img = spritesRef.current.npcs[target.sp % spritesRef.current.npcs.length];
          const pulse = 18 + Math.sin(st.time * 5) * 4;
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2);
          ctx.stroke();
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, target.x - 18, target.y - 48, 36, 54);
          }
        }
      }

      // === PLAYER (Mike / Lisa 4-Direction Top-Down 3x3 Spritesheet) ===
      const p = st.player;
      const pSheet = spritesRef.current.playerSheet;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      if (pSheet && pSheet.complete && pSheet.naturalWidth > 0) {
        const fw = pSheet.naturalWidth / 3;
        const fh = pSheet.naturalHeight / 3;
        // Col 0 = UP (back), Col 1 = DOWN (front), Col 2 = LEFT (flipped for RIGHT)
        const col = p.dir === 'up' ? 0 : p.dir === 'down' ? 1 : 2;
        const row = p.animFrame % 3;
        const drawW = 46;
        const drawH = 74;
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.dir === 'right') ctx.scale(-1, 1);
        ctx.drawImage(pSheet, col * fw, row * fh, fw, fh, -drawW / 2, -drawH + 6, drawW, drawH);
        ctx.restore();
      }

      // === SPARKLE PARTICLES ===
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
  }, [addCoins, playSfx]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#1e293b] overflow-hidden select-none">
      {/* Compact Minigame HUD Bar: Deliveries 0/5 + Bouquet Icon + Run Coins */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#479BD6] border-b border-white/30 text-white z-20 text-sm font-hanken">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-wide drop-shadow">
            Deliveries: {deliveries}/5
          </span>
          {carryingFlowers && (
            <img
              src={assetUrl('sprites/flores.png')}
              alt="Flowers"
              className="w-7 h-7 object-contain drop-shadow"
            />
          )}
        </div>
        <div className="flex items-center gap-2 text-amber-200 font-bold">
          <span>+{runCoins}</span>
          <img src={assetUrl('sprites/es-moneda.png')} alt="Coins" className="w-5 h-5 object-contain" />
        </div>
      </div>

      {/* Main 2D Canvas Viewport */}
      <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden bg-[#c9d1d9]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-full object-contain"
        />

        {/* Original Unity Compass Rose (`textures/windrose.png`) in top-right corner */}
        <img
          src={assetUrl('textures/windrose.png')}
          alt="Compass Rose"
          draggable={false}
          className="pointer-events-none drop-shadow"
          style={{
            position: 'absolute',
            top: '14px',
            right: '16px',
            width: '112px',
            height: '112px',
            objectFit: 'contain',
            zIndex: 15
          }}
        />

        {/* Nearby Interact Prompt */}
        {nearbyPrompt && !dialog && !showTutorial && !finished && (
          <button
            type="button"
            onClick={handleInteract}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-slate-900/90 border-2 border-amber-300 text-amber-200 font-hanken text-sm font-bold shadow-xl"
          >
            {nearbyPrompt}
          </button>
        )}

        {/* Fade-to-black transition between deliveries */}
        {fadeBlack && <div className="absolute inset-0 z-30 bg-black/90 transition-opacity" />}

        {/* Initial Controls Tutorial Overlay */}
        {showTutorial && (
          <div
            onClick={dismissTutorial}
            className="absolute inset-0 z-30 flex flex-col justify-end p-4 cursor-pointer"
          >
            <div className="self-center mb-6 flex items-center gap-6 bg-white/90 px-6 py-3 rounded-2xl border-2 border-slate-600 shadow-xl">
              <div className="px-10 py-2 rounded-lg bg-slate-200 border-b-4 border-slate-400 text-slate-800 font-bold text-sm">
                SPACE
              </div>
              <div className="flex flex-col items-center gap-1 text-slate-800 font-bold text-xs">
                <span className="px-2.5 py-1 rounded bg-slate-200 border-b-2 border-slate-400">↑</span>
                <div className="flex items-center gap-1">
                  <span className="px-2.5 py-1 rounded bg-slate-200 border-b-2 border-slate-400">←</span>
                  <span className="px-2.5 py-1 rounded bg-slate-200 border-b-2 border-slate-400">↓</span>
                  <span className="px-2.5 py-1 rounded bg-slate-200 border-b-2 border-slate-400">→</span>
                </div>
              </div>
            </div>
            <div
              className="rounded-2xl border-2 border-white/85 shadow-2xl overflow-hidden"
              style={{ backgroundColor: 'rgba(68, 71, 74, 0.95)' }}
            >
              <div className="px-5 py-4 text-white font-hanken text-base sm:text-xl">
                Use the arrow keys to move and space bar to interact.
              </div>
            </div>
          </div>
        )}

        {/* In-Game 1:1 Fungus Dialog Box */}
        {dialog && (
          <div
            onClick={advanceDialog}
            className="rounded-2xl border-2 border-white/85 shadow-2xl overflow-hidden cursor-pointer"
            style={{
              position: 'absolute',
              left: '18px',
              right: '18px',
              bottom: '16px',
              zIndex: 35
            }}
          >
            <div
              className="px-5 py-1.5 font-hanken text-base sm:text-lg font-medium"
              style={{
                backgroundColor: 'rgba(226, 232, 236, 0.88)',
                color: '#222528',
                borderBottom: '1px solid rgba(0, 0, 0, 0.25)'
              }}
            >
              {dialog.speaker}
            </div>
            <div
              className="relative px-5 py-3.5 font-hanken text-base sm:text-xl text-white leading-relaxed"
              style={{ backgroundColor: 'rgba(68, 71, 74, 0.95)', minHeight: '110px' }}
            >
              <p style={{ paddingRight: '46px' }}>{dialog.text.slice(0, visibleChars)}</p>
              {visibleChars >= dialog.text.length && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    advanceDialog();
                  }}
                  aria-label="Continue"
                  className="rounded-full border-2 border-white flex items-center justify-center text-white text-sm shadow-md"
                  style={{
                    position: 'absolute',
                    right: '14px',
                    bottom: '14px',
                    width: '34px',
                    height: '34px',
                    backgroundColor: '#3b82c4'
                  }}
                >
                  ▼
                </button>
              )}
            </div>
          </div>
        )}

        {/* 1:1 Finish Overlay ("Thanks for helping! / You collected:") */}
        {finished && (
          <div
            className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 text-center text-white"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.52)' }}
          >
            <h2
              className="font-hanken drop-shadow"
              style={{ fontSize: 'clamp(34px, 4.8vw, 52px)', fontWeight: 400, marginBottom: '10px' }}
            >
              Thanks for helping!
            </h2>
            <p
              className="font-hanken drop-shadow"
              style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 300, marginBottom: '16px' }}
            >
              You collected:
            </p>
            <div className="flex items-center justify-center gap-4" style={{ marginBottom: '34px' }}>
              <span
                className="font-hanken drop-shadow"
                style={{ fontSize: 'clamp(36px, 5vw, 54px)', fontWeight: 300 }}
              >
                {runCoins + COMPLETION_BONUS}
              </span>
              <img
                src={assetUrl('sprites/es-moneda.png')}
                alt="Coins"
                style={{ width: '48px', height: '48px', objectFit: 'contain' }}
              />
            </div>

            <div className="flex flex-col gap-3 w-full" style={{ maxWidth: '270px' }}>
              <button
                type="button"
                onClick={resetGame}
                style={{
                  backgroundImage: `url("${assetUrl('sprites/boton_2.png')}")`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  height: '46px'
                }}
                className="w-full flex items-center justify-center font-hanken text-xl text-white hover:scale-[1.02] active:scale-95 transition"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() =>
                  onComplete({
                    won: true,
                    score: runCoins + COMPLETION_BONUS,
                    coinsEarned: 0, // Already credited live + bonus on finish (zero double-counting!)
                    returnToMapImmediately: true,
                    summary: 'Completed all 5 flower deliveries across Heredia!'
                  })
                }
                style={{
                  backgroundImage: `url("${assetUrl('sprites/boton_2.png')}")`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  height: '46px'
                }}
                className="w-full flex items-center justify-center font-hanken text-xl text-white hover:scale-[1.02] active:scale-95 transition"
              >
                Return to map
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
