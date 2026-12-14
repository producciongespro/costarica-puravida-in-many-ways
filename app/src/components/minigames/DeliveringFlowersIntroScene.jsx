import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { useAudio } from '../../context/AudioContext';

/**
 * 1:1 Unity Visual Novel Intro for HD_Entregar_Flores ("HD_Entregar_Flores_Intro")
 * - Full-bleed blurred Heredia church background (`textures/mascarada.png`)
 * - Left: Mike (`sprites/Mike_Smith.png`) or Lisa (`sprites/Lisa.png`)
 * - Right: Daniela (`sprites/Floristeria_Daniela_Rose.png`)
 * - Bottom: Full-width Unity Fungus dialog box with light header bar, dark charcoal body,
 *   typewriter effect, original .m4a voiceovers, and blue circular continue arrow.
 */
export default function DeliveringFlowersIntroScene({ character = 'Mike', onComplete }) {
  const { playVoice, stopVoice, playSfx } = useAudio();
  const isLisa = String(character).toLowerCase() === 'lisa';
  const playerName = isLisa ? 'Lisa' : 'Mike';

  const lines = useMemo(
    () => [
      {
        speaker: playerName,
        text: isLisa ? "Hi! I'm Lisa." : "Hi! I'm Mike.",
        voice: isLisa ? 'audio/OK_Lisa_001.m4a' : 'audio/OK_MIKE_001.m4a'
      },
      {
        speaker: 'Daniela',
        text: "Hi! I'm Daniela the owner of the flower shop. Are you a tourist? Where are you from?",
        voice: 'audio/OK_Daniela_001.m4a'
      },
      {
        speaker: playerName,
        text: "Yes, I'm visiting Costa Rica and I love it!! I'm from the States. I see that you are busy today. Do you need some help?",
        voice: isLisa ? 'audio/OK_Lisa_002_B.m4a' : 'audio/OK_Mike_002.m4a'
      },
      {
        speaker: 'Daniela',
        text: "Yes! I can use some help. I will pay you if you help me with today's deliveries.",
        voice: 'audio/OK_Daniela_002.m4a'
      },
      {
        speaker: playerName,
        text: "Let's start delivering flowers!",
        voice: isLisa ? 'audio/OK_Lisa_003.m4a' : 'audio/OK_Mike_003.m4a'
      }
    ],
    [isLisa, playerName]
  );

  const [lineIndex, setLineIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);

  const currentLine = lines[lineIndex];
  const isFullyTyped = visibleChars >= currentLine.text.length;

  useEffect(() => {
    setVisibleChars(0);
    if (currentLine?.voice) {
      playVoice(currentLine.voice);
    }
    return () => {
      stopVoice();
    };
  }, [currentLine, playVoice, stopVoice]);

  useEffect(() => {
    if (visibleChars >= currentLine.text.length) return;
    const timer = setTimeout(() => {
      setVisibleChars((c) => Math.min(currentLine.text.length, c + 1));
    }, 28);
    return () => clearTimeout(timer);
  }, [visibleChars, currentLine.text.length]);

  const handleAdvance = useCallback(() => {
    if (!isFullyTyped) {
      setVisibleChars(currentLine.text.length);
      return;
    }
    playSfx?.(38, 0.45);
    stopVoice();
    if (lineIndex + 1 < lines.length) {
      setLineIndex((i) => i + 1);
    } else {
      onComplete?.();
    }
  }, [isFullyTyped, currentLine.text.length, lineIndex, lines.length, onComplete, playSfx, stopVoice]);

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
        backgroundImage: `url("${assetUrl('textures/mascarada.png')}")`,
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
          height: '82%',
          maxWidth: '42%',
          objectFit: 'contain',
          objectPosition: 'bottom left'
        }}
      />

      {/* Right Character: Daniela */}
      <img
        src={assetUrl('sprites/Floristeria_Daniela_Rose.png')}
        alt="Daniela"
        draggable={false}
        className="pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
        style={{
          position: 'absolute',
          bottom: 0,
          right: '5%',
          height: '80%',
          maxWidth: '42%',
          objectFit: 'contain',
          objectPosition: 'bottom right'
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
          {currentLine.speaker}
        </div>

        {/* Dark Charcoal Dialogue Body */}
        <div
          className="relative px-5 py-4 font-hanken text-base sm:text-xl leading-relaxed text-white"
          style={{
            backgroundColor: 'rgba(68, 71, 74, 0.94)',
            minHeight: '135px'
          }}
        >
          <p style={{ paddingRight: '48px' }}>{currentLine.text.slice(0, visibleChars)}</p>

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
