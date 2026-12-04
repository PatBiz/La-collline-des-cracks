import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

export interface User {
  readonly id: number;
  readonly pseudo: string;
  readonly createdAt: string;
}

/** Same rules as the backend (backend/auth.js). */
export const PSEUDO_RULE = /^[\p{L}\p{N}_.-]{3,20}$/u;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/**
 * The logged-in player. The session itself is an HttpOnly cookie set by the backend:
 * the front-end never sees or stores a token.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly user = signal<User | null>(null);
  /** 'unknown' until the first /api/auth/me answer. */
  readonly status = signal<'unknown' | 'anonymous' | 'authenticated'>('unknown');
  readonly isLoggedIn = computed(() => this.status() === 'authenticated');

  private checking: Promise<User | null> | null = null;
  private readonly logoutHandlers: (() => void)[] = [];

  /** Asks the backend who is logged in (once; later calls reuse the answer). */
  check(): Promise<User | null> {
    if (this.status() !== 'unknown') return Promise.resolve(this.user());
    this.checking ??= firstValueFrom(this.http.get<User>('/api/auth/me'))
      .then((user) => this.setUser(user))
      .catch((err: unknown) => {
        if (!(err instanceof HttpErrorResponse && err.status === 401)) console.error('Auth check failed', err);
        return this.setUser(null);
      })
      .finally(() => (this.checking = null));
    return this.checking;
  }

  async login(pseudo: string, password: string): Promise<User> {
    const user = await firstValueFrom(this.http.post<User>('/api/auth/login', { pseudo, password }));
    return this.setUser(user)!;
  }

  async register(pseudo: string, password: string): Promise<User> {
    const user = await firstValueFrom(this.http.post<User>('/api/auth/register', { pseudo, password }));
    return this.setUser(user)!;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } finally {
      this.setUser(null);
      for (const handler of this.logoutHandlers) handler();
      await this.router.navigateByUrl('/');
    }
  }

  /** Lets other services forget the player's data on logout. */
  onLogout(handler: () => void): void {
    this.logoutHandlers.push(handler);
  }

  private setUser(user: User | null): User | null {
    this.user.set(user);
    this.status.set(user ? 'authenticated' : 'anonymous');
    return user;
  }
}
