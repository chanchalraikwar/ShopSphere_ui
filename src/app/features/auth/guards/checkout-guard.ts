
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
// CHECKOUT AUTHORIZATION GUARD
//
// Allowed roles:
// Customer, Seller, Guest
//
// Admin accounts are not allowed.
// ==========================================

export const checkoutGuard: CanActivateFn = (
  route,
  state
) => {

  const authService = inject(AuthService);

  const router = inject(Router);

  // ========================================
  // ALLOW AUTHORIZED SHOPPING ACCOUNTS
  // ========================================

  if (authService.canCheckout()) {

    return true;
  }

  // ========================================
  // BLOCK ADMIN ACCOUNTS
  // ========================================

  if (authService.isAdmin()) {

    return router.createUrlTree(['/products']);
  }

  // ========================================
  // LOGIN REDIRECTION
  // ========================================

  const redirectToLogin = () =>

    router.createUrlTree(['/login'], {

      queryParams: {

        returnUrl: state.url,

        checkout: 'true'
      }
    });

  // ========================================
  // CHECK EXISTING GUEST SESSION
  // ========================================

  if (!authService.hasStoredGuestSession()) {

    return redirectToLogin();
  }

  // ========================================
  // RESTORE GUEST AUTHENTICATION
  // ========================================

  return authService.restoreGuestSession()
    .pipe(

      map(restored => {

        if (
          restored &&
          authService.canCheckout()
        ) {

          return true;
        }

        if (authService.isAdmin()) {

          return router.createUrlTree(
            ['/products']
          );
        }

        return redirectToLogin();
      }),

      catchError(() =>

        of(redirectToLogin())
      )
    );
};
