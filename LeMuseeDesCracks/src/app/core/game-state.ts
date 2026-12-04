import { Injectable, computed, signal } from '@angular/core';

/**
 * Game data shared by every screen. It lives as long as the app,
 * so it survives navigation between pages.
 * The player's cards are in PlayerCollection (stored in the database).
 */
@Injectable({ providedIn: 'root' })
export class GameState {
  readonly score = signal(0);
  readonly visitedRooms = signal<string[]>([]);

  readonly hasStarted = computed(() => this.visitedRooms().length > 0);

  addPoints(points: number): void {
    this.score.update((s) => s + points);
  }

  visit(room: string): void {
    this.visitedRooms.update((rooms) => (rooms.includes(room) ? rooms : [...rooms, room]));
  }

  reset(): void {
    this.score.set(0);
    this.visitedRooms.set([]);
  }
}
