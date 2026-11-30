import { ApplicationConfig, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { initApi } from './core/api';
import { hasSession } from './core/session';
import { loadHomeStats } from './features/home/services/home-stats';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(),
    provideAppInitializer(() => {
      initApi();
      if (hasSession()) void loadHomeStats().catch(() => undefined);
    }),
  ],
};
