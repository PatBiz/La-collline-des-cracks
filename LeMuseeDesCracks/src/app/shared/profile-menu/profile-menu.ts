import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Auth } from '../../core/auth';

/** Avatar + pseudo button for the top bars, with a small menu (profile, collection, logout). */
@Component({
  selector: 'app-profile-menu',
  imports: [RouterLink],
  templateUrl: './profile-menu.html',
  styleUrl: './profile-menu.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class ProfileMenu {
  protected readonly auth = inject(Auth);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly open = signal(false);
  protected readonly initial = computed(() => (this.auth.user()?.pseudo ?? '?').charAt(0).toUpperCase());

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  protected async logout(): Promise<void> {
    this.open.set(false);
    await this.auth.logout();
  }
}
