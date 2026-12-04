import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Auth } from './auth';

/** Only logged-in players get in; others go to the login page, then come back. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const user = await inject(Auth).check();
  return user ? true : router.createUrlTree(['/connexion'], { queryParams: { redirect: state.url } });
};

/** The login page is useless once logged in: go straight to the casino. */
export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const user = await inject(Auth).check();
  return user ? router.createUrlTree(['/casino']) : true;
};
