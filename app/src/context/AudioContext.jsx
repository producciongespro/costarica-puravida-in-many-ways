import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import gameConfig from '../data/gameConfig.json';
import { assetUrl } from '../utils/assetUrl';

const AudioContext = createContext(null);

const musicByIndex = new Map(
  (gameConfig.audio?.musicTracks || []).map((t) => [Number(t.index), t])
);
const sfxByIndex = new Map(
  (gameConfig.audio?.soundEffects || []).map((s) => [Number(s.index), s])
);

export function AudioProvider({ children }) {
  const [musicEnabled, setMusicEnabled] = useState(() => {
    const saved = localStorage.getItem('CRPVMW_musicEnabled');
    return saved !== null ? saved === 'true' : true;
  });
  const [sfxEnabled, setSfxEnabled] = useState(() => {
    const saved = localStorage.getItem('CRPVMW_sfxEnabled');
    return saved !== null ? saved === 'true' : true;
  });
  const [musicVolume, setMusicVolume] = useState(() => {
    const saved = parseFloat(localStorage.getItem('CRPVMW_musicVolume'));
    return Number.isFinite(saved) ? saved : 0.4;
  });
  const [sfxVolume, setSfxVolume] = useState(() => {
    const saved = parseFloat(localStorage.getItem('CRPVMW_sfxVolume'));
    return Number.isFinite(saved) ? saved : 0.85;
  });
  const [currentMusicTrack, setCurrentMusicTrack] = useState(null);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);

  const musicAudioRef = useRef(null);
  const voiceAudioRef = useRef(null);
  const voiceSeqIdRef = useRef(0);
  const sfxVolumeRef = useRef(sfxVolume);
  const pendingMusicRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('CRPVMW_musicEnabled', String(musicEnabled));
    if (musicAudioRef.current) {
      musicAudioRef.current.muted = !musicEnabled;
      if (!musicEnabled) {
        musicAudioRef.current.pause();
      } else if (musicAudioRef.current.src) {
        musicAudioRef.current.play().catch(() => {});
      }
    }
  }, [musicEnabled]);

  useEffect(() => {
    localStorage.setItem('CRPVMW_sfxEnabled', String(sfxEnabled));
    if (!sfxEnabled) {
      voiceSeqIdRef.current += 1;
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
        voiceAudioRef.current = null;
      }
      setIsPlayingVoice(false);
    }
  }, [sfxEnabled]);

  useEffect(() => {
    localStorage.setItem('CRPVMW_musicVolume', String(musicVolume));
    if (musicAudioRef.current) {
      musicAudioRef.current.volume = Math.max(0, Math.min(1, musicVolume));
    }
  }, [musicVolume]);

  useEffect(() => {
    sfxVolumeRef.current = sfxVolume;
    localStorage.setItem('CRPVMW_sfxVolume', String(sfxVolume));
    if (voiceAudioRef.current) {
      voiceAudioRef.current.volume = Math.max(0, Math.min(1, sfxVolume));
    }
  }, [sfxVolume]);

  // Unlock audio playback on first user interaction
  useEffect(() => {
    const unlock = () => {
      if (!musicEnabled) return;
      const audio = musicAudioRef.current;
      if (audio && !audio.paused) return;
      if (audio && audio.paused && audio.src) {
        audio.play().catch(() => {});
      } else if (pendingMusicRef.current) {
        const { src, loop } = pendingMusicRef.current;
        if (audio) {
          audio.src = src;
          audio.loop = loop;
          audio.volume = Math.max(0, Math.min(1, musicVolume));
          audio.play().catch(() => {});
        }
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [musicEnabled, musicVolume]);

  const resolveMusicFile = useCallback((indexOrFile) => {
    if (typeof indexOrFile === 'number' || /^\d+$/.test(String(indexOrFile))) {
      const track = musicByIndex.get(Number(indexOrFile));
      return track ? track : null;
    }
    if (typeof indexOrFile === 'string' && indexOrFile.trim()) {
      return { index: -1, name: indexOrFile, file: indexOrFile };
    }
    return null;
  }, []);

  const playMusic = useCallback(
    (indexOrFile, options = {}) => {
      const track = resolveMusicFile(indexOrFile);
      if (!track || !track.file) return;
      const src = assetUrl(track.file);
      const isShortJingle = track.index === 24 || track.index === 25;
      const loop = options.loop !== undefined ? options.loop : !isShortJingle;

      if (!musicAudioRef.current) {
        musicAudioRef.current = new Audio();
      }
      const audio = musicAudioRef.current;
      pendingMusicRef.current = { src, loop, track };
      setCurrentMusicTrack(track);

      // Avoid restarting the exact same track if already playing
      if (audio.dataset.rawFile === track.file && !audio.paused && !options.forceRestart) {
        audio.loop = loop;
        audio.volume = Math.max(0, Math.min(1, musicVolume));
        audio.muted = !musicEnabled;
        return;
      }

      audio.pause();
      audio.src = src;
      audio.dataset.rawFile = track.file;
      audio.loop = loop;
      audio.volume = Math.max(0, Math.min(1, musicVolume));
      audio.muted = !musicEnabled;

      if (musicEnabled) {
        audio.play().catch(() => {
          // Will auto-resume on first pointerdown/keydown
        });
      }
    },
    [musicEnabled, musicVolume, resolveMusicFile]
  );

  const stopMusic = useCallback(() => {
    setMusicEnabled(false);
    if (musicAudioRef.current) {
      musicAudioRef.current.pause();
    }
  }, []);

  const resumeMusic = useCallback(() => {
    setMusicEnabled(true);
    if (musicAudioRef.current && musicAudioRef.current.src) {
      musicAudioRef.current.muted = false;
      musicAudioRef.current.play().catch(() => {});
    } else if (pendingMusicRef.current) {
      playMusic(pendingMusicRef.current.track.file);
    } else {
      playMusic(0);
    }
  }, [playMusic]);

  const playSfx = useCallback(
    (indexOrFile, volumeMultiplier = 1) => {
      if (!sfxEnabled) return null;
      let file = null;
      if (typeof indexOrFile === 'number' || /^\d+$/.test(String(indexOrFile))) {
        const item = sfxByIndex.get(Number(indexOrFile));
        if (item) file = item.file;
      } else if (typeof indexOrFile === 'string') {
        file = indexOrFile;
      } else if (indexOrFile && typeof indexOrFile === 'object' && indexOrFile.file) {
        file = indexOrFile.file;
      }
      if (!file) return null;

      try {
        const sfx = new Audio(assetUrl(file));
        sfx.volume = Math.max(0, Math.min(1, sfxVolume * volumeMultiplier));
        sfx.play().catch(() => {});
        return sfx;
      } catch {
        return null;
      }
    },
    [sfxEnabled, sfxVolume]
  );

  const stopVoice = useCallback(() => {
    voiceSeqIdRef.current += 1;
    if (voiceAudioRef.current) {
      const prev = voiceAudioRef.current;
      voiceAudioRef.current = null;
      prev.pause();
      try {
        prev.currentTime = 0;
      } catch {
        // Ignore reset error when media is not yet ready
      }
    }
    setIsPlayingVoice(false);
  }, []);

  const playVoice = useCallback(
    (fileOrArray, onEndedCallback) => {
      stopVoice();
      const seqId = voiceSeqIdRef.current;

      const rawList = Array.isArray(fileOrArray) ? fileOrArray : [fileOrArray];
      const files = rawList
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item === 'object' && typeof item.file === 'string') return item.file.trim();
          return '';
        })
        .filter(Boolean);

      if (!sfxEnabled || files.length === 0) {
        if (onEndedCallback) onEndedCallback();
        return null;
      }

      const playAt = (idx) => {
        if (voiceSeqIdRef.current !== seqId) return null;
        if (idx >= files.length) {
          voiceAudioRef.current = null;
          setIsPlayingVoice(false);
          if (onEndedCallback) onEndedCallback();
          return null;
        }

        try {
          const voice = new Audio(assetUrl(files[idx]));
          voice.volume = Math.max(0, Math.min(1, sfxVolumeRef.current));
          voiceAudioRef.current = voice;
          setIsPlayingVoice(true);

          let settled = false;
          const advance = () => {
            if (settled) return;
            settled = true;
            if (voiceSeqIdRef.current !== seqId) return;
            playAt(idx + 1);
          };

          voice.addEventListener('ended', advance, { once: true });
          voice.addEventListener('error', advance, { once: true });
          voice.play().catch(() => {
            if (voiceSeqIdRef.current === seqId && voiceAudioRef.current === voice) {
              voiceAudioRef.current = null;
              setIsPlayingVoice(false);
            }
          });
          return voice;
        } catch {
          if (voiceSeqIdRef.current === seqId) {
            playAt(idx + 1);
          }
          return null;
        }
      };

      return playAt(0);
    },
    [sfxEnabled, stopVoice]
  );

  const value = {
    musicEnabled,
    setMusicEnabled,
    sfxEnabled,
    setSfxEnabled,
    musicVolume,
    setMusicVolume,
    sfxVolume,
    setSfxVolume,
    currentMusicTrack,
    isPlayingVoice,
    playMusic,
    stopMusic,
    resumeMusic,
    playSfx,
    playVoice,
    stopVoice
  };

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return ctx;
}
