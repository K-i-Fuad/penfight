import './style.css';
import { SaveManager } from './systems/SaveManager.js';
import { AudioManager } from './systems/AudioManager.js';
import { GameEngine } from './engine/GameEngine.js';
import { UIManager } from './ui/UIManager.js';

async function boot() {
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');

  const save = new SaveManager();
  const audio = new AudioManager();
  audio.applySettings(save.data.settings);

  let ui = null;
  const engine = new GameEngine(canvas, save, audio, {
    onMatchState: () => {
      if (ui && ui.screen === 'hud') ui.render();
    },
    onRoundBanner: (big, sub, color) => {
      ui?.showRoundBanner(big, sub, color);
    },
    onFloatingText: (pos, text, color) => {
      ui?.showFloatingText(pos, text, color);
    },
    onPowerChange: (pct) => {
      ui?.updatePowerBar(pct);
    },
    onMatchOver: (data) => {
      if (!ui) return;
      ui.matchOverData = data;
      ui.setScreen('match_over');
    },
  });

  ui = new UIManager(uiRoot, engine, save, audio);
  ui.setLoading(30, 'Loading Rapier 3D physics engine...');

  try {
    await engine.init();
    ui.setLoading(85, 'Setting up sunlit classroom & crowd...');
    ui.render();
    ui.setLoading(100, 'Ready!');
    setTimeout(() => ui.hideLoading(), 280);
  } catch (err) {
    console.error('Failed to boot Pen Fight 3D:', err);
    ui.setLoading(100, 'Failed to initialize 3D engine. Check console.');
  }

  // Keyboard shortcuts: Escape pauses/closes panels, C toggles camera during match
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (ui.screen === 'hud') {
        engine.togglePause();
        ui.setScreen('pause');
      } else if (ui.screen === 'pause') {
        engine.togglePause();
        ui.setScreen('hud');
      } else if (['levels', 'collection', 'shop', 'scenarios', 'profile', 'settings'].includes(ui.screen)) {
        ui.setScreen('menu');
      }
    } else if (e.key.toLowerCase() === 'c' && ui.screen === 'hud') {
      engine.cycleCameraPreset();
      ui.render();
    }
  });
}

boot();
