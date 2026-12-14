import type { GameEvent } from './types.ts';

export class EventQueue {
  private events: GameEvent[] = [];

  emit(event: GameEvent): void {
    this.events.push(event);
  }

  consume(): GameEvent[] {
    if (this.events.length === 0) {
      return [];
    }
    const out = this.events;
    this.events = [];
    return out;
  }

  peek(): readonly GameEvent[] {
    return this.events;
  }

  clear(): void {
    this.events = [];
  }
}
