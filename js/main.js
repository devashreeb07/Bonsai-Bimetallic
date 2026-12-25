/**
 * Entry point for Bonsai Bimetallic.
 */
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Could not find #game-canvas element.");
  }

  const ui = {
    stateBadge: document.getElementById("state-badge"),
    fpsCounter: document.getElementById("fps-counter"),
    overlayMenu: document.getElementById("overlay-menu"),
    overlayPaused: document.getElementById("overlay-paused"),
    overlayGameover: document.getElementById("overlay-gameover"),
    btnStart: document.getElementById("btn-start"),
    btnResume: document.getElementById("btn-resume"),
    btnMenu: document.getElementById("btn-menu"),
    btnRestart: document.getElementById("btn-restart"),
    btnGameoverMenu: document.getElementById("btn-gameover-menu"),
    btnHudPause: document.getElementById("btn-hud-pause"),
    btnHudEnd: document.getElementById("btn-hud-end"),
    hudScore: document.getElementById("hud-score"),
    hudTime: document.getElementById("hud-time"),
    hudBest: document.getElementById("hud-best"),
    finalScore: document.getElementById("final-score"),
    bestScore: document.getElementById("best-score"),
  };

  const game = new window.Game(canvas, ui);
  game.start();
  window.bonsaiGame = game;
});
