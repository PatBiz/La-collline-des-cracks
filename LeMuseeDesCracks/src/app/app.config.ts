import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';

import { routes } from './app.routes';

registerLocaleData(localeFr);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Dates and numbers in French (DatePipe…)
    { provide: LOCALE_ID, useValue: 'fr' },
    // withViewTransitions: smooth cross-fade between screens (in supporting browsers)
    // withComponentInputBinding: ?redirect=… in the URL fills the component's `redirect` input
    provideRouter(routes, withViewTransitions(), withComponentInputBinding()),
    // Calls to /api/... go to the backend (proxied by `ng serve`, see proxy.conf.json)
    provideHttpClient(withFetch()),
  ],
};
