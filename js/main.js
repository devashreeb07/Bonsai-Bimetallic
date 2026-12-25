/**
 * Entry point for Bonsai Bimetallic.
 */
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Could not find #game-canvas element.");
  }

  const ui = {
    btnMute: document.getElementById("btn-mute"),
    stateBadge: document.getElementById("state-badge"),
    fpsCounter: document.getElementById("fps-counter"),
    overlayMenu: document.getElementById("overlay-menu"),
    overlayHowto: document.getElementById("overlay-howto"),
    overlayLevels: document.getElementById("overlay-levels"),
    overlayExit: document.getElementById("overlay-exit"),
    overlayPaused: document.getElementById("overlay-paused"),
    overlayLevelComplete: document.getElementById("overlay-level-complete"),
    overlayAllComplete: document.getElementById("overlay-all-complete"),
    overlayGameover: document.getElementById("overlay-gameover"),
    btnStart: document.getElementById("btn-start"),
    btnHowToPlay: document.getElementById("btn-how-to-play"),
    btnLevelSelect: document.getElementById("btn-level-select"),
    btnExit: document.getElementById("btn-exit"),
    btnHowtoBack: document.getElementById("btn-howto-back"),
    btnHowtoStart: document.getElementById("btn-howto-start"),
    btnLevelsBack: document.getElementById("btn-levels-back"),
    btnLevelsStart: document.getElementById("btn-levels-start"),
    btnExitCancel: document.getElementById("btn-exit-cancel"),
    btnExitConfirm: document.getElementById("btn-exit-confirm"),
    btnResume: document.getElementById("btn-resume"),
    btnPauseRestart: document.getElementById("btn-pause-restart"),
    btnMenu: document.getElementById("btn-menu"),
    btnNextLevel: document.getElementById("btn-next-level"),
    btnCompleteReplay: document.getElementById("btn-complete-replay"),
    btnCompleteMenu: document.getElementById("btn-complete-menu"),
    btnAllRestart: document.getElementById("btn-all-restart"),
    btnAllMenu: document.getElementById("btn-all-menu"),
    btnRestart: document.getElementById("btn-restart"),
    btnGameoverMenu: document.getElementById("btn-gameover-menu"),
    btnHudPause: document.getElementById("btn-hud-pause"),
    btnHudEnd: document.getElementById("btn-hud-end"),
    levelGrid: document.getElementById("level-grid"),
    menuSelectedLevel: document.getElementById("menu-selected-level"),
    exitMessage: document.getElementById("exit-message"),
    completeMessage: document.getElementById("complete-message"),
    completeScore: document.getElementById("complete-score"),
    completeBest: document.getElementById("complete-best"),
    allCompleteScore: document.getElementById("all-complete-score"),
    allCompleteBest: document.getElementById("all-complete-best"),
    hudLevel: document.getElementById("hud-level"),
    hudScore: document.getElementById("hud-score"),
    hudTemp: document.getElementById("hud-temp"),
    hudTarget: document.getElementById("hud-target"),
    hudTime: document.getElementById("hud-time"),
    hudEnergy: document.getElementById("hud-energy"),
    hudLatches: document.getElementById("hud-latches"),
    hudBarrier: document.getElementById("hud-barrier"),
    hudBest: document.getElementById("hud-best"),
    finalScore: document.getElementById("final-score"),
    bestScore: document.getElementById("best-score"),
  };

  const game = new window.Game(canvas, ui);
  game.start();
  window.bonsaiGame = game;
});
