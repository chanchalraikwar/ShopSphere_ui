
import { inject } from '@angular/core';

import {
  CanActivateFn,
  Router
} from '@angular/router';

import {
  map,
  catchError,
  of
} from 'rxjs';

import { AuthService } from '../services/auth.service';

// ==========================================
// GUEST ACCOUNT GUARD
// ==========================================

export const guestGuard: CanActivateFn = (
  route,
  state
) => {

  const authService = inject(AuthService);

  const router = inject(Router);

  // ========================================
  // ACTIVE GUEST SESSION
  // ========================================

  if (authService.isGuest()) {

    return true;
  }

  // ========================================
  // REGISTERED ACCOUNT
  // ========================================

  if (authService.isRegisteredUser()) {

    return router.createUrlTree(['/products']);
  }

  // ========================================
  // LOGIN REDIRECTION
  // ========================================

  const redirectToLogin = () =>

    router.createUrlTree(['/login'], {

      queryParams: {

        returnUrl: state.url
      }
    });

  // ========================================
  // CHECK EXISTING GUEST SESSION
  // ========================================

  if (!authService.hasStoredGuestSession()) {

    return redirectToLogin();
  }

  // ========================================
  // RESTORE GUEST SESSION
  // ========================================

  return authService.restoreGuestSession()
    .pipe(

      map(restored => {

        if (
          restored &&
          authService.isGuest()
        ) {

          return true;
        }

        return redirectToLogin();
      }),

      catchError(() =>

        of(redirectToLogin())
      )
    );
};
