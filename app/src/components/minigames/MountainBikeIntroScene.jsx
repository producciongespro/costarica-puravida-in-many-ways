import React, { useState, useEffect, useCallback } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { useAudio } from '../../context/AudioContext';

/**
 * 1:1 Unity Visual Novel Intro for HD_Mountainbike ("HD_Mountainbike_Intro")
 * - Full-bleed blurred Bosque de la Hoja forest background (`sprites/bosquehoja.png`)
 * - Left: Mike (`sprites/Mike_Smith.png`) or Lisa (`sprites/Lisa.png`)
 * - Bottom: Full-width Unity Fungus dialog box with light header bar, dark charcoal body,
 *   typewriter effect, original .m4a voiceover, and blue circular continue arrow.
 */
export default function MountainBikeIntroScene({ character = 'Mike', onComplete }) {
  const { playVoice, stopVoice, playSfx } = useAudio();
  const isLisa = String(character).toLowerCase() === 'lisa';
  const playerName = isLisa ? 'Lisa' : 'Mike';

  const text =
    '“Bosque de la Hoja” is a wonderful place to go mountain biking. Enjoy the scenery and the fresh air.';
  const voiceFile = isLisa
    ? 'audio/Alajuela_Bosque_de_la_hoja_Locutor_1_Fem.m4a'
    : 'audio/Alajuela_Bosque_de_la_hoja_Locutor_1_Masc.m4a';

  const [visibleChars, setVisibleChars] = useState(0);
  const isFullyTyped = visibleChars >= text.length;

  useEffect(() => {
    setVisibleChars(0);
    playVoice(voiceFile);
    return () => {
      stopVoice();
    };
  }, [voiceFile, playVoice, stopVoice]);

  useEffect(() => {
    if (visibleChars >= text.length) return;
    const timer = setTimeout(() => {
      setVisibleChars((c) => Math.min(text.length, c + 1));
    }, 28);
    return () => clearTimeout(timer);
  }, [visibleChars, text.length]);

  const handleAdvance = useCallback(() => {
    if (!isFullyTyped) {
      setVisibleChars(text.length);
      return;
    }
    playSfx?.(38, 0.45);
    stopVoice();
    onComplete?.();
  }, [isFullyTyped, text.length, onComplete, playSfx, stopVoice]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvance]);

  return (
    <div
      onClick={handleAdvance}
      className="relative w-full h-full overflow-hidden select-none cursor-pointer"
      style={{
        backgroundImage: `url("${assetUrl('sprites/bosquehoja.png')}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }}
    >
      {/* Left Character: Mike / Lisa */}
      <img
        src={assetUrl(isLisa ? 'sprites/Lisa.png' : 'sprites/Mike_Smith.png')}
        alt={playerName}
        draggable={false}
        className="pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
        style={{
          position: 'absolute',
          bottom: 0,
          left: '5%',
          height: '84%',
          maxWidth: '44%',
          objectFit: 'contain',
          objectPosition: 'bottom left'
        }}
      />

      {/* Bottom 1:1 Unity Fungus Dialog Box (full width) */}
      <div
        className="rounded-2xl border-2 border-white/85 shadow-2xl overflow-hidden"
        style={{
          position: 'absolute',
          left: '20px',
          right: '20px',
          bottom: '18px',
          zIndex: 20
        }}
      >
        {/* Speaker Name Header Strip */}
        <div
          className="px-5 py-1.5 font-hanken text-lg sm:text-xl font-medium tracking-wide"
          style={{
            backgroundColor: 'rgba(226, 232, 236, 0.86)',
            color: '#222528',
            borderBottom: '1px solid rgba(0, 0, 0, 0.25)'
          }}
        >
          {playerName}
        </div>

        {/* Dark Charcoal Dialogue Body */}
        <div
          className="relative px-5 py-4 font-hanken text-base sm:text-xl leading-relaxed text-white"
          style={{
            backgroundColor: 'rgba(68, 71, 74, 0.94)',
            minHeight: '135px'
          }}
        >
          <p style={{ paddingRight: '48px' }}>{text.slice(0, visibleChars)}</p>

          {/* Blue Circular Continue Arrow (bottom-right) */}
          {isFullyTyped && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleAdvance();
              }}
              aria-label="Continue"
              className="rounded-full border-2 border-white flex items-center justify-center text-white text-sm shadow-md transition active:scale-95"
              style={{
                position: 'absolute',
                right: '14px',
                bottom: '14px',
                width: '36px',
                height: '36px',
                backgroundColor: '#3b82c4'
              }}
            >
              ▼
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
