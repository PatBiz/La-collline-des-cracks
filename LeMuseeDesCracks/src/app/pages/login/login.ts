import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../core/api-error';
import { Auth, PASSWORD_MAX, PASSWORD_MIN, PSEUDO_RULE } from '../../core/auth';
import { GoldButton } from '../../shared/gold-button/gold-button';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-login',
  imports: [RouterLink, GoldButton],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  /** Where to go after logging in (?redirect=/collection), set by the route guard. */
  readonly redirect = input<string>();

  protected readonly mode = signal<Mode>('login');
  protected readonly pseudo = signal('');
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly passwordMin = PASSWORD_MIN;
  protected readonly passwordMax = PASSWORD_MAX;
  protected readonly isRegister = computed(() => this.mode() === 'register');

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
    this.error.set(null);
    this.confirm.set('');
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** Checks done before calling the backend (which checks again). */
  private validate(): string | null {
    const pseudo = this.pseudo().trim();
    if (!pseudo || !this.password()) return 'Renseignez votre pseudo et votre mot de passe.';
    if (!this.isRegister()) return null;
    if (!PSEUDO_RULE.test(pseudo)) return 'Le pseudo doit faire 3 à 20 caractères : lettres, chiffres, _ . -';
    if (this.password().length < PASSWORD_MIN) return `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`;
    if (this.password() !== this.confirm()) return 'Les deux mots de passe ne correspondent pas.';
    return null;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const problem = this.validate();
    this.error.set(problem);
    if (problem) return;

    this.busy.set(true);
    try {
      const pseudo = this.pseudo().trim();
      if (this.isRegister()) await this.auth.register(pseudo, this.password());
      else await this.auth.login(pseudo, this.password());
      // Only follow internal redirects ("/casino"), never "//evil.com" or "https://…"
      const target = this.redirect();
      await this.router.navigateByUrl(target && /^\/(?!\/)/.test(target) ? target : '/casino');
    } catch (err) {
      this.error.set(apiErrorMessage(err));
      this.password.set('');
      this.confirm.set('');
    } finally {
      this.busy.set(false);
    }
  }
}
