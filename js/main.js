// Point d'entrée du jeu : démarre DUSKDROP une fois le DOM prêt
import { DuskdropGame } from './game/index.js';

window.addEventListener('DOMContentLoaded', () => {
  const game = new DuskdropGame();
  // Accès de debug (console navigateur / tests automatisés)
  window.__game = game;
});
