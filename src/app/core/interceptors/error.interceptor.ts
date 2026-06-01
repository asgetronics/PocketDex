import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { catchError, throwError } from 'rxjs';
import { SKIP_ERROR_TOAST } from './error-context';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snackBar = inject(MatSnackBar);
  const translate = inject(TranslateService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      console.error('API Error:', error);

      if (!req.context.get(SKIP_ERROR_TOAST)) {
        const messageKey = error.status === 0 ? 'errors.network' : 'errors.generic';
        snackBar.open(
          translate.instant(messageKey),
          translate.instant('common.close'),
          { duration: 5000, panelClass: ['snackbar-error'] }
        );
      }

      return throwError(() => error);
    })
  );
};
