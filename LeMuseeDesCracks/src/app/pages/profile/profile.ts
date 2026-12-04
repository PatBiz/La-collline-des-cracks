import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../core/api-error';
import { Auth, PSEUDO_RULE } from '../../core/auth';
import { Friend, Friends } from '../../core/friends';
import { PlayerCollection } from '../../core/player-collection';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';
import { TicketChip } from '../../shared/ticket-chip/ticket-chip';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, DatePipe, GoldButton, ProfileMenu, TicketChip],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly auth = inject(Auth);
  protected readonly friends = inject(Friends);
  protected readonly collection = inject(PlayerCollection);

  protected readonly newFriend = signal('');
  protected readonly message = signal<{ kind: 'error' | 'success'; text: string } | null>(null);
  protected readonly busy = signal(false);
  protected readonly initial = computed(() => (this.auth.user()?.pseudo ?? '?').charAt(0).toUpperCase());

  constructor() {
    this.friends.load();
    this.collection.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async addFriend(event: Event): Promise<void> {
    event.preventDefault();
    const pseudo = this.newFriend().trim();
    if (!PSEUDO_RULE.test(pseudo)) {
      this.message.set({ kind: 'error', text: 'Entrez un pseudo valide (3 à 20 caractères).' });
      return;
    }
    this.busy.set(true);
    try {
      const friend = await this.friends.add(pseudo);
      this.newFriend.set('');
      this.message.set({ kind: 'success', text: `${friend.pseudo} fait maintenant partie de vos amis.` });
    } catch (err) {
      this.message.set({ kind: 'error', text: apiErrorMessage(err) });
    } finally {
      this.busy.set(false);
    }
  }

  protected async removeFriend(friend: Friend): Promise<void> {
    try {
      await this.friends.remove(friend);
      this.message.set({ kind: 'success', text: `${friend.pseudo} a été retiré de vos amis.` });
    } catch (err) {
      this.message.set({ kind: 'error', text: apiErrorMessage(err) });
    }
  }
}
