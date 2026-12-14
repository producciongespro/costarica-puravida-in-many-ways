import React from 'react';
import DeliveringFlowersCanvas from './DeliveringFlowersCanvas';
import MascaradaCanvas from './MascaradaCanvas';
import MountainBikeCanvas from './MountainBikeCanvas';

/**
 * 1. HD_Entregar_Flores - Delivering Flowers in Heredia ("The City of Flowers")
 * 2D HTML5 Canvas top-down town exploration with compass rose, 5 delivery missions,
 * bystander directional clues, and real-time coin collection.
 */
export function DeliveringFlowersGame({ minigame, character, onComplete, playSfx }) {
  return (
    <DeliveringFlowersCanvas
      minigame={minigame}
      character={character}
      onComplete={onComplete}
      playSfx={playSfx}
    />
  );
}

/**
 * 2. HD_Mascarada - Traditional Barva de Heredia Masquerade Run
 * 2D HTML5 Canvas side-scrolling chase with La Giganta & Diablos.
 */
export function MascaradaGame({ minigame, character, onComplete, playSfx }) {
  return (
    <MascaradaCanvas
      minigame={minigame}
      character={character}
      onComplete={onComplete}
      playSfx={playSfx}
    />
  );
}

/**
 * 3. HD_Mountainbike - Bosque de la Hoja Mountain Biking (Heredia)
 * 2D HTML5 Canvas side-scrolling platformer with 3-heart system, slopes, bridges & cliffs.
 */
export function MountainBikeGame({ minigame, character, onComplete, playSfx }) {
  return (
    <MountainBikeCanvas
      minigame={minigame}
      character={character}
      onComplete={onComplete}
      playSfx={playSfx}
    />
  );
}
