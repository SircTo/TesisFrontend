import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideIcons } from '@ng-icons/core';
import {
  matArrowDownwardOutline,
  matArrowUpwardOutline,
  matChevronLeftOutline,
  matChevronRightOutline,
  matCloseOutline,
  matExpandLessOutline,
  matExpandMoreOutline,
  matErrorOutlineOutline,
  matFileDownloadOutline,
  matInfoOutline,
  matInsertChartOutlinedOutline,
  matScheduleOutline,
  matTableRowsOutline,
  matUnfoldMoreOutline,
  matVisibilityOffOutline,
  matVisibilityOutline,
  matWarningAmberOutline,
} from '@ng-icons/material-icons/outline';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    // Iconos de Material disponibles en toda la app (<ng-icon name="...">). Solo los
    // registrados aquí entran al bundle.
    provideIcons({
      matArrowDownwardOutline,
      matArrowUpwardOutline,
      matChevronLeftOutline,
      matChevronRightOutline,
      matCloseOutline,
      matExpandLessOutline,
      matExpandMoreOutline,
      matErrorOutlineOutline,
      matFileDownloadOutline,
      matInfoOutline,
      matInsertChartOutlinedOutline,
      matScheduleOutline,
      matTableRowsOutline,
      matUnfoldMoreOutline,
      matVisibilityOffOutline,
      matVisibilityOutline,
      matWarningAmberOutline,
    }),
  ],
};
