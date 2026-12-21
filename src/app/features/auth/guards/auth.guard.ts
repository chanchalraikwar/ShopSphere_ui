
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
// REGISTERED USER AUTHENTICATION GUARD
//
// Allowed roles:
// Customer, Seller, Admin
//
// Guest accounts are not allowed.
// ==========================================

export const authGuard: CanActivateFn = (
  route,
  state
) => {

  const authService = inject(AuthService);

  const router = inject(Router);

  // ========================================
  // REGISTERED USER ACCESS
  // ========================================

  if (authService.isRegisteredUser()) {

    return true;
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
  // ACTIVE GUEST ACCOUNT
  // ========================================

  if (authService.isGuest()) {

    return redirectToLogin();
  }

  // ========================================
  // RESTORE EXISTING AUTHENTICATION
  // ========================================

  return authService.ensureAuthenticated()
    .pipe(

      map(isAuthenticated => {

        if (
          isAuthenticated &&
          authService.isRegisteredUser()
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
