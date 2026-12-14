import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { X, Sparkles } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useAudio } from '../../context/AudioContext';
import provincesData from '../../data/provinces.json';
import { assetUrl } from '../../utils/assetUrl';
import StarMeter from './StarMeter';

export default function GlobalModals() {
  const {
    showPauseMenu,
    setShowPauseMenu,
    showCancelGameModal,
    setShowCancelGameModal,
    showEndingModal,
    setShowEndingModal,
    navigateTo,
    returnToMap
  } = useGame();

  const { playSfx, playMusic } = useAudio();

  // Close active global modals on Escape key
  useEffect(() => {
    if (!showCancelGameModal && !showPauseMenu) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSfx(39);
        if (showCancelGameModal) {
          setShowCancelGameModal(false);
        } else if (showPauseMenu) {
          setShowPauseMenu(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCancelGameModal, showPauseMenu, playSfx, setShowCancelGameModal, setShowPauseMenu]);

  // Trigger victory music (track 26) and confetti when GameEndingModal opens
  useEffect(() => {
    if (showEndingModal) {
      playMusic(26, { loop: false });
      try {
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.55 }
        });
      } catch {
        // Ignore confetti errors
      }
    }
  }, [showEndingModal, playMusic]);

  return (
    <>
      {/* 1. Pause Main Menu Modal ("Panel Menu Principal" in level0) */}
      {showPauseMenu && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="relative w-full max-w-md rounded-3xl border-4 border-sky-300/80 bg-[#2b6ca3] p-6 shadow-2xl text-white"
            style={{
              backgroundImage: `url("${assetUrl('sprites/fondo_mid.png')}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <button
              type="button"
              onClick={() => {
                playSfx(39);
                setShowPauseMenu(false);
              }}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-center font-amaranth text-3xl font-bold text-amber-300 drop-shadow mb-5">
              Main Menu
            </h2>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  navigateTo('NewGameWarning');
                }}
                className="w-full flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-sky-950/80 hover:bg-sky-800 border border-sky-300/40 transition"
              >
                <img
                  src={assetUrl('sprites/newGame.png')}
                  alt="New Game"
                  className="w-10 h-10 object-contain"
                />
                <span className="text-lg font-bold">New Game</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  navigateTo('Glosario');
                }}
                className="w-full flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-sky-950/80 hover:bg-sky-800 border border-sky-300/40 transition"
              >
                <img
                  src={assetUrl('sprites/icono_glosario.png')}
                  alt="Keywords"
                  className="w-10 h-10 object-contain"
                />
                <span className="text-lg font-bold">Keywords (Glossary)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  navigateTo('Creditos');
                }}
                className="w-full flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-sky-950/80 hover:bg-sky-800 border border-sky-300/40 transition"
              >
                <img
                  src={assetUrl('sprites/icono_creditos.png')}
                  alt="Credits"
                  className="w-10 h-10 object-contain"
                />
                <span className="text-lg font-bold">Credits</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  navigateTo('Opciones');
                }}
                className="w-full flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-sky-950/80 hover:bg-sky-800 border border-sky-300/40 transition"
              >
                <img
                  src={assetUrl('sprites/icono_creditos_copy.png')}
                  alt="Options"
                  className="w-10 h-10 object-contain"
                />
                <span className="text-lg font-bold">Options</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx(39);
                  navigateTo('Main');
                }}
                className="w-full flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-rose-900/80 hover:bg-rose-700 border border-rose-300/40 transition"
              >
                <img
                  src={assetUrl('sprites/icono_exit.png')}
                  alt="Exit"
                  className="w-10 h-10 object-contain"
                />
                <span className="text-lg font-bold">Exit to Game Title</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Cancel Minigame Confirmation Modal ("Panel Cancel Game" in level0 — 1:1 Original Unity UI) */}
      {showCancelGameModal && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 select-none"
          style={{ backgroundColor: 'rgba(64, 148, 218, 0.62)' }}
        >
          <h3
            className="font-sans text-3xl sm:text-5xl font-normal text-white text-center leading-tight mb-8 max-w-2xl"
            style={{
              textShadow:
                '-1px -1px 0 rgba(0,0,0,0.45), 1px -1px 0 rgba(0,0,0,0.45), -1px 1px 0 rgba(0,0,0,0.45), 1px 1px 0 rgba(0,0,0,0.45)'
            }}
          >
            Do you want to exit the
            <br />
            current game?
          </h3>

          <div
            className="flex flex-col items-center gap-5"
            style={{ width: '320px', maxWidth: '85vw' }}
          >
            <button
              type="button"
              onClick={() => {
                playSfx(38);
                returnToMap();
              }}
              className="w-full shadow-md transition-transform active:scale-95 hover:brightness-110"
              style={{
                padding: '4px',
                borderRadius: '7px',
                background:
                  'linear-gradient(90deg, #e04f26 0% 8%, #f59e0b 8% 34%, #e04f26 34% 66%, #f59e0b 66% 92%, #e04f26 92% 100%)'
              }}
            >
              <span
                className="block w-full text-white font-sans text-2xl sm:text-3xl font-normal tracking-wide"
                style={{
                  backgroundColor: '#5e86b0',
                  borderRadius: '4px',
                  padding: '8px 0'
                }}
              >
                Yes
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSfx(39);
                setShowCancelGameModal(false);
              }}
              className="w-full shadow-md transition-transform active:scale-95 hover:brightness-110"
              style={{
                padding: '4px',
                borderRadius: '7px',
                background:
                  'linear-gradient(90deg, #e04f26 0% 8%, #f59e0b 8% 34%, #e04f26 34% 66%, #f59e0b 66% 92%, #e04f26 92% 100%)'
              }}
            >
              <span
                className="block w-full text-white font-sans text-2xl sm:text-3xl font-normal tracking-wide"
                style={{
                  backgroundColor: '#5e86b0',
                  borderRadius: '4px',
                  padding: '8px 0'
                }}
              >
                No
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Game Ending Victory Modal ("Panel Ending" when all 21 star pieces are earned) */}
      {showEndingModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div
            className="w-full max-w-2xl rounded-3xl border-4 border-amber-300 bg-[#23649e] p-6 sm:p-8 text-center shadow-[0_0_50px_rgba(251,191,36,0.5)]"
            style={{
              backgroundImage: `url("${assetUrl('sprites/fondo.png')}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <img
              src={assetUrl('sprites/Logo_Costa_Rica_Final_Grande.png')}
              alt="Costa Rica Pura Vida in Many Ways"
              className="w-48 sm:w-56 mx-auto mb-3 object-contain drop-shadow-lg"
            />

            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-400 text-slate-950 font-extrabold text-sm uppercase tracking-wider mb-3 shadow">
              <Sparkles className="w-4 h-4" />
              21 / 21 Stars Completed!
            </div>

            <p className="font-amaranth text-2xl sm:text-3xl text-white drop-shadow mb-6 whitespace-pre-line">
              {'Hope you have enjoyed \nyour stay in Costa Rica!\n\nWe hope to see you back soon!'}
            </p>

            {/* 7 Completed Province Stars */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 bg-sky-950/70 border border-sky-300/40 rounded-2xl p-3 mb-6">
              {provincesData.provinces.map((prov) => (
                <div key={prov.id} className="flex flex-col items-center">
                  <StarMeter levelStr="111" size="sm" />
                  <img
                    src={assetUrl(prov.coatOfArmsSprite)}
                    alt={prov.nameEn}
                    className="w-7 h-7 object-contain mt-1"
                  />
                  <span className="text-[11px] font-bold text-amber-200 mt-0.5">
                    {prov.nameEn}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  setShowEndingModal(false);
                  navigateTo('Creditos');
                }}
                className="px-8 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-lg shadow-xl transition"
              >
                Credits
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx(38);
                  setShowEndingModal(false);
                  playMusic(1);
                }}
                className="px-6 py-3 rounded-2xl bg-sky-900/90 hover:bg-sky-800 text-white font-bold text-base border border-white/30 shadow transition"
              >
                Keep Exploring Map
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
