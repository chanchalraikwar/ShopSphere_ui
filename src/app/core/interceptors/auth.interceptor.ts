
import { inject } from '@angular/core';

import {
  HttpInterceptorFn,
  HttpErrorResponse,
  HttpRequest
} from '@angular/common/http';

import {
  catchError,
  switchMap,
  throwError
} from 'rxjs';

import { AuthService } from '../../features/auth/services/auth.service';

import { API_BASE_URL } from '../config/api.config';

// ==========================================
// CHECK SHOPSPHERE API REQUEST
// ==========================================

function isShopSphereApiRequest(
  url: string
): boolean {

  const baseUrl =
    API_BASE_URL.replace(/\/+$/, '');

  return (
    url === baseUrl ||
    url.startsWith(`${baseUrl}/`) ||
    url.startsWith(`${baseUrl}?`)
  );
}

// ==========================================
// CHECK PUBLIC API ENDPOINTS
//
// These endpoints do not require a JWT
// or guest session restoration.
// ==========================================

function isPublicApiRequest(
  request: HttpRequest<unknown>
): boolean {

  const baseUrl =
    API_BASE_URL.replace(/\/+$/, '');

  const requestUrl = request.url
    .split('?')[0]
    .replace(/\/+$/, '');

  const method =
    request.method.toUpperCase();

  // ========================================
  // PUBLIC AUTHENTICATION ENDPOINTS
  // ========================================

  const publicAuthEndpoints = [

    `${baseUrl}/auth/login`,

    `${baseUrl}/auth/register`,

    `${baseUrl}/auth/guest`,

    `${baseUrl}/auth/guest/refresh`,

    `${baseUrl}/auth/guest/logout`
  ];

  if (
    publicAuthEndpoints.includes(requestUrl)
  ) {

    return true;
  }

  // ========================================
  // PUBLIC GUEST ORDER TRACKING
  //
  // Authentication is performed using the
  // order number and private tracking token.
  // ========================================

  if (
    method === 'POST' &&

    requestUrl ===
      `${baseUrl}/orders/guest/track`
  ) {

    return true;
  }

  // ========================================
  // PUBLIC PRODUCT CATALOG
  //
  // Browsing products must continue working
  // even when a guest session has expired.
  // ========================================

  if (
    method === 'GET' ||
    method === 'HEAD'
  ) {

    const productsUrl =
      `${baseUrl}/products`;

    if (requestUrl === productsUrl) {

      return true;
    }

    if (
      requestUrl.startsWith(
        `${productsUrl}/`
      )
    ) {

      const productId =
        requestUrl.substring(
          productsUrl.length + 1
        );

      // MongoDB ObjectId

      if (/^[a-fA-F0-9]{24}$/.test(productId)) {

        return true;
      }
    }

    // Public API health endpoint.

    if (
      requestUrl === `${baseUrl}/health`
    ) {

      return true;
    }
  }

  return false;
}

// ==========================================
// ATTACH ACCESS TOKEN
// ==========================================

function attachToken(
  request: HttpRequest<unknown>,
  token: string
): HttpRequest<unknown> {

  return request.clone({

    setHeaders: {

      Authorization: `Bearer ${token}`
    }
  });
}

// ==========================================
// REMOVE ACCESS TOKEN
//
// Public endpoints must not depend on
// an existing or expired access token.
// ==========================================

function removeToken(
  request: HttpRequest<unknown>
): HttpRequest<unknown> {

  if (
    !request.headers.has('Authorization')
  ) {

    return request;
  }

  return request.clone({

    headers: request.headers.delete(
      'Authorization'
    )
  });
}

// ==========================================
// CHECK WHETHER REQUEST CAN BE RETRIED
// ==========================================

function canRetryRequest(
  request: HttpRequest<unknown>
): boolean {

  const method =
    request.method.toUpperCase();

  return (
    method === 'GET' ||
    method === 'HEAD' ||
    method === 'OPTIONS'
  );
}

// ==========================================
// AUTHENTICATION INTERCEPTOR
// ==========================================

export const authInterceptor: HttpInterceptorFn = (
  req,
  next
) => {

  // ========================================
  // NEVER ATTACH JWT TO EXTERNAL SERVICES
  // ========================================

  if (!isShopSphereApiRequest(req.url)) {

    return next(req);
  }

  // ========================================
  // SKIP PUBLIC API ENDPOINTS
  //
  // Prevent recursive refresh requests
  // and allow anonymous order tracking.
  // ========================================

  if (isPublicApiRequest(req)) {

    return next(
      removeToken(req)
    );
  }

  const authService =
    inject(AuthService);

  // ========================================
  // GET CURRENT AUTHENTICATION STATE
  // ========================================

  const token =
    authService.getToken();

  const originalUserId =
    authService.currentUser()?.userId;

  const isGuestSession =

    authService.isGuest() ||

    authService.hasStoredGuestSession();

  // ========================================
  // PREVENT REQUESTS DURING GUEST LOGOUT
  // ========================================

  if (
    isGuestSession &&
    authService.isLoggingOut()
  ) {

    return throwError(() =>

      new HttpErrorResponse({

        status: 401,

        statusText:
          'Guest session is ending.',

        url: req.url
      })
    );
  }

  // ========================================
  // HANDLE EXPIRED GUEST ACCESS TOKEN
  //
  // Refresh before sending the API request.
  // ========================================

  if (!token && isGuestSession) {

    return authService
      .refreshGuestSession()
      .pipe(

        switchMap(response => {

          const refreshedToken =
            response.accessToken;

          const currentUser =
            authService.currentUser();

          // ==================================
          // VERIFY REFRESHED SESSION
          // ==================================

          if (

            !refreshedToken ||

            response.role.toLowerCase() !== 'guest' ||

            !authService.isGuest() ||

            authService.isLoggingOut() ||

            !currentUser ||

            currentUser.userId !== response.userId ||

            authService.getToken() !== refreshedToken

          ) {

            return throwError(() =>

              new HttpErrorResponse({

                status: 401,

                statusText:
                  'Guest session is unavailable.',

                url: req.url
              })
            );
          }

          // ==================================
          // PREVENT ACCOUNT IDENTITY CHANGES
          // ==================================

          if (

            originalUserId &&

            response.userId !== originalUserId

          ) {

            return throwError(() =>

              new HttpErrorResponse({

                status: 401,

                statusText:
                  'Guest account identity has changed.',

                url: req.url
              })
            );
          }

          // ==================================
          // SEND AUTHENTICATED REQUEST
          // ==================================

          return next(

            attachToken(
              req,
              refreshedToken
            )
          );
        })
      );
  }

  // ========================================
  // ANONYMOUS REQUEST
  // ========================================

  if (!token) {

    return next(req);
  }

  // ========================================
  // AUTHENTICATED REQUEST
  // ========================================

  const authenticatedRequest =
    attachToken(req, token);

  return next(authenticatedRequest)
    .pipe(

      catchError((error: unknown) => {

        // ==================================
        // HANDLE ONLY HTTP 401
        // ==================================

        if (

          !(error instanceof HttpErrorResponse) ||

          error.status !== 401

        ) {

          return throwError(() => error);
        }

        // ==================================
        // REGISTERED USER REFRESH
        //
        // Registered refresh-token support
        // is not implemented yet.
        // ==================================

        if (!isGuestSession) {

          return throwError(() => error);
        }

        // ==================================
        // DO NOT REFRESH DURING LOGOUT
        // ==================================

        if (authService.isLoggingOut()) {

          return throwError(() => error);
        }

        // ==================================
        // DO NOT RESTORE A CLEARED SESSION
        //
        // A delayed HTTP 401 response must
        // not restart a guest session after
        // the user has logged out.
        // ==================================

        if (

          !authService.isGuest() &&

          !authService.hasStoredGuestSession()

        ) {

          return throwError(() => error);
        }

        // ==================================
        // PREVENT DUPLICATE MUTATIONS
        //
        // Never automatically retry:
        // POST, PUT, PATCH or DELETE.
        // ==================================

        if (!canRetryRequest(req)) {

          return throwError(() => error);
        }

        // ==================================
        // VERIFY CURRENT ACCOUNT IDENTITY
        // ==================================

        const currentUser =
          authService.currentUser();

        if (

          currentUser &&

          (

            currentUser.userId !== originalUserId ||

            currentUser.role.toLowerCase() !== 'guest'

          )

        ) {

          return throwError(() => error);
        }

        // ==================================
        // ORIGINAL GUEST IDENTITY REQUIRED
        // ==================================

        if (!originalUserId) {

          return throwError(() => error);
        }

        // ==================================
        // CHECK WHETHER ANOTHER REQUEST
        // ALREADY REFRESHED THE TOKEN
        // ==================================

        const latestToken =
          authService.getToken();

        if (

          latestToken &&

          latestToken !== token &&

          currentUser?.userId === originalUserId &&

          authService.isGuest()

        ) {

          return next(

            attachToken(
              req,
              latestToken
            )
          );
        }

        // ==================================
        // REFRESH GUEST ACCESS TOKEN
        // ==================================

        return authService
          .refreshGuestSession()
          .pipe(

            switchMap(response => {

              const refreshedUser =
                authService.currentUser();

              // ==============================
              // VALIDATE REFRESHED ACCOUNT
              // ==============================

              if (

                !response.accessToken ||

                response.userId !== originalUserId ||

                response.role.toLowerCase() !== 'guest' ||

                !authService.isGuest() ||

                authService.isLoggingOut() ||

                refreshedUser?.userId !== originalUserId ||

                authService.getToken() !==
                  response.accessToken

              ) {

                return throwError(() => error);
              }

              // ==============================
              // RETRY ORIGINAL REQUEST ONCE
              // ==============================

              const retryRequest =
                attachToken(

                  req,

                  response.accessToken
                );

              return next(retryRequest);
            })
          );
      })
    );
};
