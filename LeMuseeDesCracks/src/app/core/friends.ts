import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';

export interface Friend {
  readonly id: number;
  readonly pseudo: string;
}

/** The logged-in player's friends (table `amis`). Friendship is mutual. */
@Injectable({ providedIn: 'root' })
export class Friends {
  private readonly http = inject(HttpClient);

  readonly list = signal<readonly Friend[]>([]);
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  constructor() {
    inject(Auth).onLogout(() => {
      this.list.set([]);
      this.status.set('idle');
    });
  }

  async load(): Promise<void> {
    this.status.set('loading');
    try {
      this.list.set(await firstValueFrom(this.http.get<Friend[]>('/api/me/friends')));
      this.status.set('ready');
    } catch (err) {
      console.error('Friends unavailable', err);
      this.status.set('error');
    }
  }

  /** Throws with the backend's message (unknown pseudo, already friends…). */
  async add(pseudo: string): Promise<Friend> {
    const friend = await firstValueFrom(this.http.post<Friend>('/api/me/friends', { pseudo }));
    this.list.update((list) =>
      [...list, friend].sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr', { sensitivity: 'base' })),
    );
    return friend;
  }

  async remove(friend: Friend): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/me/friends/${friend.id}`));
    this.list.update((list) => list.filter((f) => f.id !== friend.id));
  }
}
