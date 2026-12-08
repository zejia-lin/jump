import './style.css';
import { DevCheatPanel } from './game/devPanel';
import { GameEngine } from './game/engine';
import { TouchControls } from './game/touchControls';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('Could not find #game-canvas element');
}

const engine = new GameEngine(canvas);
const touchControls = new TouchControls(engine);
new DevCheatPanel(engine, touchControls);
engine.start();
