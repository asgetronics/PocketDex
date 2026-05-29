import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // TODO: Implementar manejo de errores centralizado (toasts, log, etc.)
      console.error('API Error:', error);
      return throwError(() => error);
    })
  );
};
