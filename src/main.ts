import './style.css';
import { DevCheatPanel } from './game/devPanel';
import { GameEngine } from './game/engine';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('Could not find #game-canvas element');
}

const engine = new GameEngine(canvas);
new DevCheatPanel(engine);
engine.start();
