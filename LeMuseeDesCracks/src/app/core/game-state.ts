import { Injectable, computed, signal } from '@angular/core';

import { OwnedCard, Rarity } from './cards';
import { loadJson, saveJson } from './storage';

const COLLECTION_KEY = 'musee-des-cracks.collection';

/**
 * Game data shared by every screen. It lives as long as the app,
 * so it survives navigation between pages. The collection is also saved in the browser.
 */
@Injectable({ providedIn: 'root' })
export class GameState {
  readonly score = signal(0);
  readonly visitedRooms = signal<string[]>([]);
  readonly collection = signal<OwnedCard[]>(loadJson(COLLECTION_KEY, []));

  readonly hasStarted = computed(() => this.visitedRooms().length > 0);

  addPoints(points: number): void {
    this.score.update((s) => s + points);
  }

  visit(room: string): void {
    this.visitedRooms.update((rooms) => (rooms.includes(room) ? rooms : [...rooms, room]));
  }

  /** Adds `count` cards of the given rarity and returns them. */
  addCards(rarity: Rarity, count = 1): OwnedCard[] {
    const now = Date.now();
    const cards: OwnedCard[] = Array.from({ length: count }, () => ({
      uid: `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      rarity,
      obtainedAt: now,
    }));
    this.collection.update((owned) => [...cards, ...owned]);
    saveJson(COLLECTION_KEY, this.collection());
    return cards;
  }

  reset(): void {
    this.score.set(0);
    this.visitedRooms.set([]);
    this.collection.set([]);
    saveJson(COLLECTION_KEY, []);
  }
}
