
import {
  Injectable,
  inject,
  signal,
  computed
} from '@angular/core';

import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders
} from '@angular/common/http';

import { Router } from '@angular/router';

import {
  Observable,
  of,
  throwError,
  defer,
  tap,
  map,
  catchError,
  finalize,
  shareReplay,
  switchMap
} from 'rxjs';

import {
  AuthResponse,
  LoginRequest,
  RegisterRequest
} from '../models/auth-response.model';

import { API_BASE_URL } from '../../../core/config/api.config';

// ==========================================
// EXTENDED AUTHENTICATION RESPONSE
// ==========================================

export interface AccountAuthResponse
  extends AuthResponse {

  accountType?: 'Registered' | 'Guest';

  isGuest?: boolean;

  sessionExpiresAtUtc?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);

  private readonly router = inject(Router);

  private readonly apiUrl =
    `${API_BASE_URL}/auth`;

  // ==========================================
  // STORAGE KEYS
  // ==========================================

  private readonly tokenKey =
    'shopsphere-access-token';

  private readonly userKey =
    'shopsphere-user';

  private readonly guestSessionKey =
    'shopsphere-guest-session';

  // ==========================================
  // GUEST REQUEST HEADERS
  // ==========================================

  private readonly guestHeaders =
    new HttpHeaders({
      'X-ShopSphere-Guest': 'true'
    });

  // ==========================================
  // TOKEN REFRESH CONFIGURATION
  // ==========================================

  private readonly refreshBeforeExpiryMs =
    60_000;

  private refreshTimer:
    ReturnType<typeof setTimeout> | null = null;

  private expiryTimer:
    ReturnType<typeof setTimeout> | null = null;

  private refreshRequest$:
    Observable<AccountAuthResponse> | null = null;

  private guestRequest$:
    Observable<AccountAuthResponse> | null = null;

  private sessionVersion = 0;

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  private readonly userSignal =
    signal<AccountAuthResponse | null>(
      this.loadUser()
    );

  private readonly restoringSignal =
    signal(false);

  private readonly loadingSignal =
    signal(false);

  private readonly logoutPendingSignal =
    signal(false);

  private readonly authErrorSignal =
    signal<string | null>(null);

  readonly currentUser =
    this.userSignal.asReadonly();

  readonly isRestoring =
    this.restoringSignal.asReadonly();

  readonly isLoading =
    this.loadingSignal.asReadonly();

  readonly isLoggingOut =
    this.logoutPendingSignal.asReadonly();

  readonly authError =
    this.authErrorSignal.asReadonly();

  readonly isAuthenticated = computed(() => {

    const user = this.userSignal();

    return !!user?.accessToken &&
      this.isTokenValid(user);
  });

  // ==========================================
  // USER ROLE
  // ==========================================

  readonly currentRole = computed(() =>
    this.userSignal()
      ?.role
      ?.trim()
      .toLowerCase() ?? ''
  );

  readonly isAdmin = computed(() =>
    this.isAuthenticated() &&
    this.currentRole() === 'admin'
  );

  readonly isSeller = computed(() =>
    this.isAuthenticated() &&
    this.currentRole() === 'seller'
  );

  readonly isCustomer = computed(() =>
    this.isAuthenticated() &&
    this.currentRole() === 'customer'
  );

  readonly isGuest = computed(() =>
    this.isAuthenticated() &&
    this.currentRole() === 'guest'
  );

  readonly isRegisteredUser = computed(() =>
    this.isAuthenticated() &&
    (
      this.isCustomer() ||
      this.isSeller() ||
      this.isAdmin()
    )
  );

  readonly canBecomeSeller = computed(() =>
    this.isCustomer()
  );

  // ==========================================
  // SHOPPING ACCESS
  // ==========================================

  readonly canCheckout = computed(() =>
    this.isAuthenticated() &&
    (
      this.isGuest() ||
      this.isCustomer() ||
      this.isSeller()
    )
  );

  readonly accountType = computed(() => {

    if (!this.isAuthenticated()) {
      return null;
    }

    return this.isGuest()
      ? 'Guest'
      : 'Registered';
  });

  readonly displayName = computed(() =>
    this.userSignal()?.displayName ?? 'Guest'
  );

  // ==========================================
  // CONSTRUCTOR
  // ==========================================

  constructor() {

    this.scheduleSessionTimers();
  }

  // ==========================================
  // REGISTER
  // ==========================================

  register(
    request: RegisterRequest
  ): Observable<AuthResponse> {

    return this.authenticateRegistered(
      'register',
      request
    );
  }

  // ==========================================
  // LOGIN
  // ==========================================

  login(
    request: LoginRequest
  ): Observable<AuthResponse> {

    return this.authenticateRegistered(
      'login',
      request
    );
  }

  // ==========================================
  // SHARED REGISTERED AUTHENTICATION
  // ==========================================

  private authenticateRegistered(
    endpoint: 'login' | 'register',
    request: LoginRequest | RegisterRequest
  ): Observable<AuthResponse> {

    return defer(() => {

      if (
        this.loadingSignal() ||
        this.logoutPendingSignal() ||
        this.refreshRequest$ ||
        this.guestRequest$
      ) {

        return throwError(() =>
          new Error(
            'Another authentication request is in progress.'
          )
        );
      }

      const version = ++this.sessionVersion;

      this.loadingSignal.set(true);

      this.authErrorSignal.set(null);

      return this.http
        .post<AccountAuthResponse>(
          `${this.apiUrl}/${endpoint}`,
          request
        )
        .pipe(

          tap(response => {

            this.ensureCurrentVersion(version);

            if (
              response.role?.toLowerCase() === 'guest'
            ) {

              throw new Error(
                'Invalid registered account response.'
              );
            }

            this.saveSession(response);
          }),

          catchError(error => {

            if (version === this.sessionVersion) {

              this.authErrorSignal.set(
                this.getErrorMessage(error)
              );
            }

            return throwError(() => error);
          }),

          finalize(() => {

            this.loadingSignal.set(false);
          })
        );
    });
  }

  // ==========================================
  // CONTINUE AS GUEST
  // ==========================================

  continueAsGuest():
    Observable<AccountAuthResponse> {

    if (this.isRegisteredUser()) {

      return throwError(() =>
        new Error(
          'Please sign out before starting a guest session.'
        )
      );
    }

    if (this.isGuest()) {

      return of(this.userSignal()!);
    }

    if (this.guestRequest$) {

      return this.guestRequest$;
    }

    return defer(() => {

      if (this.guestRequest$) {

        return this.guestRequest$;
      }

      if (
        this.loadingSignal() ||
        this.logoutPendingSignal() ||
        this.refreshRequest$
      ) {

        return throwError(() =>
          new Error(
            'Another authentication request is in progress.'
          )
        );
      }

      const version = ++this.sessionVersion;

      this.loadingSignal.set(true);

      this.authErrorSignal.set(null);

      this.guestRequest$ = this.http
        .post<AccountAuthResponse>(

          `${this.apiUrl}/guest`,

          {},

          {
            headers: this.guestHeaders,
            withCredentials: true
          }
        )
        .pipe(

          tap(response => {

            this.ensureCurrentVersion(version);

            this.validateGuestResponse(response);

            this.saveSession(response);
          }),

          catchError(error => {

            if (version === this.sessionVersion) {

              this.authErrorSignal.set(
                this.getErrorMessage(error)
              );
            }

            return throwError(() => error);
          }),

          finalize(() => {

            this.loadingSignal.set(false);

            this.guestRequest$ = null;
          }),

          shareReplay({
            bufferSize: 1,
            refCount: false
          })
        );

      return this.guestRequest$;
    });
  }

  // ==========================================
  // REFRESH GUEST SESSION
  // ==========================================

  refreshGuestSession():
    Observable<AccountAuthResponse> {

    if (this.refreshRequest$) {

      return this.refreshRequest$;
    }

    return defer(() => {

      if (this.refreshRequest$) {

        return this.refreshRequest$;
      }

      if (
        this.isRegisteredUser() ||
        this.loadingSignal() ||
        this.logoutPendingSignal() ||
        this.guestRequest$
      ) {

        return throwError(() =>
          new Error(
            'Guest session refresh is not available.'
          )
        );
      }

      const version = this.sessionVersion;

      this.refreshRequest$ = this.http
        .post<AccountAuthResponse>(

          `${this.apiUrl}/guest/refresh`,

          {},

          {
            headers: this.guestHeaders,
            withCredentials: true
          }
        )
        .pipe(

          tap(response => {

            this.ensureCurrentVersion(version);

            this.validateGuestResponse(response);

            this.saveSession(response);

            this.authErrorSignal.set(null);
          }),

          catchError(error => {

            if (version === this.sessionVersion) {

              if (
                error instanceof HttpErrorResponse &&
                error.status === 401
              ) {

                this.clearSession();
              }

              this.authErrorSignal.set(
                this.getErrorMessage(error)
              );
            }

            return throwError(() => error);
          }),

          finalize(() => {

            this.refreshRequest$ = null;
          }),

          shareReplay({
            bufferSize: 1,
            refCount: false
          })
        );

      return this.refreshRequest$;
    });
  }

  // ==========================================
  // RESTORE GUEST SESSION
  // ==========================================

  restoreGuestSession(): Observable<boolean> {

    return defer(() => {

      if (this.isAuthenticated()) {

        return of(true);
      }

      if (!this.hasStoredGuestSession()) {

        return of(false);
      }

      this.restoringSignal.set(true);

      return this.refreshGuestSession()
        .pipe(

          map(() => true),

          catchError(() => of(false)),

          finalize(() => {

            this.restoringSignal.set(false);
          })
        );
    });
  }

  // ==========================================
  // ENSURE AUTHENTICATION
  // Used by guards and HTTP interceptor
  // ==========================================

  ensureAuthenticated(): Observable<boolean> {

    if (this.isAuthenticated()) {

      return of(true);
    }

    return this.restoreGuestSession();
  }

  // ==========================================
  // LOGOUT
  // Preserves existing logout() usage
  // ==========================================

  logout(): void {

    if (this.logoutPendingSignal()) {
      return;
    }

    if (
      this.loadingSignal() ||
      this.guestRequest$
    ) {

      this.authErrorSignal.set(
        'Please wait for authentication to finish.'
      );

      return;
    }

    if (
      this.currentRole() === 'guest' ||
      this.hasStoredGuestSession()
    ) {

      this.logoutGuest().subscribe({

        next: () => {

          void this.router.navigate(['/login']);
        },

        error: () => {

          // Keep the current session if server
          // revocation could not be confirmed.
        }
      });

      return;
    }

    this.clearSession();

    void this.router.navigate(['/login']);
  }

  // ==========================================
  // GUEST LOGOUT
  // ==========================================

  logoutGuest(): Observable<void> {

    return defer(() => {

      if (
        this.logoutPendingSignal() ||
        this.loadingSignal() ||
        this.guestRequest$
      ) {

        return throwError(() =>
          new Error(
            'Another authentication request is in progress.'
          )
        );
      }

      this.logoutPendingSignal.set(true);

      this.authErrorSignal.set(null);

      this.clearRefreshTimer();

      // Wait for any active refresh to finish
      // before revoking the latest cookie.

      const pendingRefresh$ =
        this.refreshRequest$

          ? this.refreshRequest$.pipe(
              catchError(() => of(null))
            )

          : of(null);

      return pendingRefresh$.pipe(

        switchMap(() =>

          this.http.post<void>(

            `${this.apiUrl}/guest/logout`,

            {},

            {
              headers: this.guestHeaders,
              withCredentials: true
            }
          )
        ),

        tap(() => {

          this.clearSession();
        }),

        catchError(error => {

          this.authErrorSignal.set(
            this.getErrorMessage(error)
          );

          return throwError(() => error);
        }),

        finalize(() => {

          this.logoutPendingSignal.set(false);

          this.scheduleSessionTimers();
        })
      );
    });
  }

  // ==========================================
  // GET ACCESS TOKEN
  // ==========================================

  getToken(): string | null {

    const user = this.userSignal();

    if (!user || !this.isTokenValid(user)) {

      return null;
    }

    return user.accessToken;
  }

  // ==========================================
  // CHECK USER ROLE
  // ==========================================

  hasRole(role: string): boolean {

    return (
      this.isAuthenticated() &&
      this.currentRole() ===
        role.trim().toLowerCase()
    );
  }

  // ==========================================
  // CHECK STORED GUEST SESSION
  // ==========================================

  hasStoredGuestSession(): boolean {

    if (typeof sessionStorage === 'undefined') {

      return false;
    }

    try {

      return sessionStorage.getItem(
        this.guestSessionKey
      ) === 'true';

    } catch {

      return false;
    }
  }

  // ==========================================
  // VALIDATE ACCESS TOKEN EXPIRATION
  // ==========================================

  private isTokenValid(
    user: AuthResponse
  ): boolean {

    if (
      !user.accessToken ||
      !user.expiresAtUtc
    ) {

      return false;
    }

    const expiresAt = new Date(
      user.expiresAtUtc
    ).getTime();

    return (
      Number.isFinite(expiresAt) &&
      expiresAt > Date.now()
    );
  }

  // ==========================================
  // VALIDATE GUEST RESPONSE
  // ==========================================

  private validateGuestResponse(
    response: AccountAuthResponse
  ): void {

    if (
      !response.accessToken ||
      !response.userId ||
      response.role?.toLowerCase() !== 'guest' ||
      response.accountType !== 'Guest' ||
      response.isGuest !== true ||
      !this.isTokenValid(response)
    ) {

      throw new Error(
        'Invalid guest authentication response.'
      );
    }

    const sessionExpiry = new Date(
      response.sessionExpiresAtUtc ?? ''
    ).getTime();

    if (
      !Number.isFinite(sessionExpiry) ||
      sessionExpiry <= Date.now()
    ) {

      throw new Error(
        'Guest session has expired.'
      );
    }
  }

  // ==========================================
  // SAVE SESSION
  // ==========================================

  private saveSession(
    response: AccountAuthResponse
  ): void {

    if (!this.isTokenValid(response)) {

      throw new Error(
        'Invalid or expired authentication token.'
      );
    }

    const role =
      response.role?.toLowerCase();

    if (
      role !== 'guest' &&
      role !== 'customer' &&
      role !== 'seller' &&
      role !== 'admin'
    ) {

      throw new Error(
        'Invalid account role.'
      );
    }

    const isGuest = role === 'guest';

    const user: AccountAuthResponse = {

      ...response,

      accountType:
        isGuest ? 'Guest' : 'Registered',

      isGuest
    };

    if (typeof sessionStorage !== 'undefined') {

      try {

        sessionStorage.setItem(
          this.tokenKey,
          user.accessToken
        );

        sessionStorage.setItem(
          this.userKey,
          JSON.stringify(user)
        );

        if (isGuest) {

          sessionStorage.setItem(
            this.guestSessionKey,
            'true'
          );

        } else {

          sessionStorage.removeItem(
            this.guestSessionKey
          );
        }

      } catch {

        // Authentication can continue in memory
        // when browser storage is unavailable.
      }
    }

    this.userSignal.set(user);

    this.scheduleSessionTimers();
  }

  // ==========================================
  // CLEAR SESSION
  // ==========================================

  private clearSession(
    preserveGuestMarker = false
  ): void {

    this.sessionVersion++;

    this.clearSessionTimers();

    if (typeof sessionStorage !== 'undefined') {

      try {

        sessionStorage.removeItem(
          this.tokenKey
        );

        sessionStorage.removeItem(
          this.userKey
        );

        if (!preserveGuestMarker) {

          sessionStorage.removeItem(
            this.guestSessionKey
          );
        }

      } catch {

        // Browser storage may be unavailable.
      }
    }

    this.userSignal.set(null);
  }

  // ==========================================
  // LOAD EXISTING SESSION
  // ==========================================

  private loadUser():
    AccountAuthResponse | null {

    if (typeof sessionStorage === 'undefined') {

      return null;
    }

    try {

      const token = sessionStorage.getItem(
        this.tokenKey
      );

      const storedUser = sessionStorage.getItem(
        this.userKey
      );

      if (!token || !storedUser) {

        return null;
      }

      const user = JSON.parse(
        storedUser
      ) as AccountAuthResponse;

      const role =
        user.role?.toLowerCase();

      const isGuest =
        role === 'guest';

      if (
        isGuest &&
        user.accessToken === token
      ) {

        sessionStorage.setItem(
          this.guestSessionKey,
          'true'
        );
      }

      if (
        !user.accessToken ||
        user.accessToken !== token ||
        !this.isTokenValid(user) ||
        !['guest', 'customer', 'seller', 'admin']
          .includes(role ?? '')
      ) {

        sessionStorage.removeItem(
          this.tokenKey
        );

        sessionStorage.removeItem(
          this.userKey
        );

        // Preserve the guest marker so the
        // HTTP-only cookie can restore the session.

        return null;
      }

      return {

        ...user,

        accountType:
          isGuest ? 'Guest' : 'Registered',

        isGuest
      };

    } catch {

      try {

        sessionStorage.removeItem(
          this.tokenKey
        );

        sessionStorage.removeItem(
          this.userKey
        );

      } catch {

        // Browser storage may be unavailable.
      }

      return null;
    }
  }

  // ==========================================
  // AUTOMATIC SESSION TIMERS
  // ==========================================

  private scheduleSessionTimers(): void {

    this.clearSessionTimers();

    if (typeof window === 'undefined') {

      return;
    }

    const user = this.userSignal();

    if (!user) {

      return;
    }

    const expiryTime = new Date(
      user.expiresAtUtc
    ).getTime();

    if (!Number.isFinite(expiryTime)) {

      return;
    }

    const remainingMs =
      expiryTime - Date.now();

    const version =
      this.sessionVersion;

    const isGuest =
      user.role?.toLowerCase() === 'guest';

    // Clear expired access tokens for all roles.

    this.expiryTimer = setTimeout(() => {

      if (version !== this.sessionVersion) {

        return;
      }

      const current = this.userSignal();

      if (
        current &&
        current.accessToken === user.accessToken &&
        !this.isTokenValid(current)
      ) {

        // Do not invalidate a refresh already
        // in progress when the access token expires.

        if (isGuest && this.refreshRequest$) {

          this.userSignal.set(null);

          return;
        }

        this.clearSession(isGuest);
      }

    }, Math.max(remainingMs + 100, 0));

    // Registered users currently do not have
    // a backend refresh-token endpoint.

    if (
      !isGuest ||
      this.logoutPendingSignal()
    ) {

      return;
    }

    const sessionExpiry = new Date(
      user.sessionExpiresAtUtc ?? ''
    ).getTime();

    if (
      !Number.isFinite(sessionExpiry) ||
      sessionExpiry <= expiryTime
    ) {

      return;
    }

    const refreshDelay = Math.max(

      remainingMs -
        this.refreshBeforeExpiryMs,

      0
    );

    this.refreshTimer = setTimeout(() => {

      if (
        version !== this.sessionVersion ||
        this.logoutPendingSignal()
      ) {

        return;
      }

      this.refreshGuestSession().subscribe({

        error: () => {

          // Retry only while the current access
          // token remains valid.

          if (
            version === this.sessionVersion &&
            this.isAuthenticated() &&
            !this.logoutPendingSignal()
          ) {

            this.scheduleRefreshRetry(version);
          }
        }
      });

    }, refreshDelay);
  }

  // ==========================================
  // RETRY TRANSIENT REFRESH FAILURE
  // ==========================================

  private scheduleRefreshRetry(
    version: number
  ): void {

    this.clearRefreshTimer();

    this.refreshTimer = setTimeout(() => {

      if (
        version !== this.sessionVersion ||
        this.logoutPendingSignal() ||
        !this.isGuest()
      ) {

        return;
      }

      this.refreshGuestSession().subscribe({

        error: () => {

          if (
            version === this.sessionVersion &&
            this.isGuest() &&
            !this.logoutPendingSignal()
          ) {

            this.scheduleRefreshRetry(version);
          }
        }
      });

    }, 30_000);
  }

  // ==========================================
  // CLEAR TIMERS
  // ==========================================

  private clearRefreshTimer(): void {

    if (this.refreshTimer !== null) {

      clearTimeout(this.refreshTimer);

      this.refreshTimer = null;
    }
  }

  private clearSessionTimers(): void {

    this.clearRefreshTimer();

    if (this.expiryTimer !== null) {

      clearTimeout(this.expiryTimer);

      this.expiryTimer = null;
    }
  }

  // ==========================================
  // PREVENT STALE AUTHENTICATION RESPONSES
  // ==========================================

  private ensureCurrentVersion(
    version: number
  ): void {

    if (version !== this.sessionVersion) {

      throw new Error(
        'Authentication request is no longer current.'
      );
    }
  }

  // ==========================================
  // ERROR MESSAGE
  // ==========================================

  private getErrorMessage(
    error: unknown
  ): string {

    if (error instanceof HttpErrorResponse) {

      if (error.status === 0) {

        return 'Unable to connect to ShopSphere API.';
      }

      if (error.status === 429) {

        return 'Too many requests. Please try again later.';
      }

      if (error.status === 401) {

        return error.error?.message ??
          'Authentication failed or session expired.';
      }

      if (error.status === 403) {

        return 'You do not have permission to perform this action.';
      }

      if (error.status === 409) {

        return error.error?.message ??
          'The request conflicts with the current session.';
      }

      return error.error?.message ??
        'Authentication request failed.';
    }

    if (error instanceof Error) {

      return error.message;
    }

    return 'An unexpected authentication error occurred.';
  }
}
