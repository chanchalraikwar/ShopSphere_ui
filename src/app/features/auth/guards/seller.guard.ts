import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

export const sellerGuard: CanActivateFn = (_route, state) => {

  const authService = inject(AuthService);
  const router = inject(Router);

  // ==========================================
  // VALIDATE AUTHENTICATION
  // ==========================================

  if (!authService.isAuthenticated()) {

    return router.createUrlTree(['/login'], {
      queryParams: {
        returnUrl: state.url
      }
    });

  }

  // ==========================================
  // GET CURRENT USER
  // ==========================================

  const user = authService.currentUser();

  if (!user) {

    return router.createUrlTree(['/login'], {
      queryParams: {
        returnUrl: state.url
      }
    });

  }

  const role = user.role?.trim().toLowerCase();

  // ==========================================
  // VALIDATE USER ROLE
  // ==========================================

  switch (role) {

    case 'seller':
      return true;

    case 'customer':
      return router.createUrlTree(['/seller/apply']);

    case 'admin':
      return router.createUrlTree(['/admin']);

    default:
      return router.createUrlTree(['/products']);

  }

};