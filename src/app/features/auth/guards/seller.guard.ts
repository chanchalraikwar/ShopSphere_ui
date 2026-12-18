import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

export const sellerGuard: CanActivateFn = (route, state) => {

  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.currentUser();
  const role = user?.role?.trim().toLowerCase();

  console.log('[SellerGuard] Requested URL:', state.url);

  console.log(
    '[SellerGuard] Authenticated:',
    authService.isAuthenticated()
  );

  console.log('[SellerGuard] Current Role:', role);

  // Not authenticated
  if (!authService.isAuthenticated()) {

    console.warn('[SellerGuard] Redirecting to login');

    return router.createUrlTree(['/login'], {
      queryParams: {
        returnUrl: state.url
      }
    });
  }

  // Approved seller role
  if (role === 'seller') {

    console.log('[SellerGuard] Access granted');

    return true;
  }

  // Customer
  if (role === 'customer') {

    console.warn('[SellerGuard] Redirecting to seller application');

    return router.createUrlTree(['/seller/apply']);
  }

  // Admin
  if (role === 'admin') {

    console.warn('[SellerGuard] Redirecting to admin dashboard');

    return router.createUrlTree(['/admin']);
  }

  console.warn('[SellerGuard] Access denied');

  return router.createUrlTree(['/products']);
};