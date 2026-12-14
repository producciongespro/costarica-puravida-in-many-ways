import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { useAudio } from '../../context/AudioContext';

/**
 * 1:1 Unity Visual Novel Intro for HD_Mascarada ("HD_Mascarada_Intro")
 * - Full-bleed blurred Heredia church background (`textures/mascarada.png`)
 * - Left: Mike (`sprites/Mike_Smith.png`) or Lisa (`sprites/Lisa.png`)
 * - Right: Manuel (`sprites/Local_Manuel_Fernandez.png`)
 * - Bottom: Classic Fungus dialog box with light header bar, dark charcoal body,
 *   typewriter effect, original .m4a voiceovers, and blue circular continue arrow.
 */
export default function MascaradaIntroScene({ character = 'Mike', onComplete }) {
  const { playVoice, stopVoice, playSfx } = useAudio();
  const isLisa = String(character).toLowerCase() === 'lisa';
  const playerName = isLisa ? 'Lisa' : 'Mike';

  const lines = useMemo(
    () => [
      {
        speaker: playerName,
        text: 'A "mascarada"? What\'s that?',
        voice: isLisa ? 'audio/Mascarada_Lisa_001.m4a' : 'audio/Mascarada_Mike_001.m4a'
      },
      {
        speaker: 'Manuel',
        text: 'The "mascarada" is a Costa Rican tradition. People dress in costumes and masks for many types of occasions. Many towns celebrate holidays with "mascaradas". Kids enjoy them a lot. Also typical music is played while the clowns dance along the streets.',
        voice: 'audio/Mascarada_Locutor_Masc_001.m4a'
      },
      {
        speaker: playerName,
        text: 'Wow! That sounds fun!',
        voice: isLisa
          ? 'audio/Mascarada_Lisa_002.m4a'
          : 'audio/Mascarada_Mike_002_wow_that_sounds_fun.m4a'
      }
    ],
    [isLisa, playerName]
  );

  const [lineIndex, setLineIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);

  const currentLine = lines[lineIndex];
  const isFullyTyped = visibleChars >= currentLine.text.length;

  // Play voiceover & reset typewriter whenever lineIndex changes
  useEffect(() => {
    setVisibleChars(0);
    if (currentLine?.voice) {
      playVoice(currentLine.voice);
    }
    return () => {
      stopVoice();
    };
  }, [currentLine, playVoice, stopVoice]);

  // Typewriter effect (~32 chars/sec matching Unity Fungus)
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

      {/* Right Character: Manuel */}
      <img
        src={assetUrl('sprites/Local_Manuel_Fernandez.png')}
        alt="Manuel"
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
