import {
  Injectable,
  inject,
  signal,
  computed
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import {
  AuthResponse,
  LoginRequest,
  RegisterRequest
} from '../models/auth-response.model';

import { API_BASE_URL } from '../../../core/config/api.config';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly apiUrl = `${API_BASE_URL}/auth`;

  private readonly tokenKey = 'shopsphere-access-token';
  private readonly userKey = 'shopsphere-user';

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  private readonly userSignal = signal<AuthResponse | null>(
    this.loadUser()
  );

  readonly currentUser = this.userSignal.asReadonly();

  readonly isAuthenticated = computed(() =>
    !!this.userSignal()?.accessToken
  );

  // ==========================================
  // USER ROLE
  // ==========================================

  readonly currentRole = computed(() =>
    this.userSignal()?.role?.toLowerCase() ?? ''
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

  readonly canBecomeSeller = computed(() =>
    this.isCustomer()
  );

  // ==========================================
  // REGISTER
  // ==========================================

  register(
    request: RegisterRequest
  ): Observable<AuthResponse> {

    return this.http
      .post<AuthResponse>(
        `${this.apiUrl}/register`,
        request
      )
      .pipe(
        tap(response => this.saveSession(response))
      );
  }

  // ==========================================
  // LOGIN
  // ==========================================

  login(
    request: LoginRequest
  ): Observable<AuthResponse> {

    return this.http
      .post<AuthResponse>(
        `${this.apiUrl}/login`,
        request
      )
      .pipe(
        tap(response => this.saveSession(response))
      );
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {

    this.clearSession();

    this.router.navigate(['/login']);
  }

  // ==========================================
  // GET ACCESS TOKEN
  // ==========================================

  getToken(): string | null {

    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    return sessionStorage.getItem(this.tokenKey);
  }

  // ==========================================
  // CHECK USER ROLE
  // ==========================================

  hasRole(role: string): boolean {

    return (
      this.isAuthenticated() &&
      this.currentRole() === role.toLowerCase()
    );
  }

  // ==========================================
  // SAVE SESSION
  // ==========================================

  private saveSession(response: AuthResponse): void {

    if (typeof sessionStorage !== 'undefined') {

      sessionStorage.setItem(
        this.tokenKey,
        response.accessToken
      );

      sessionStorage.setItem(
        this.userKey,
        JSON.stringify(response)
      );
    }

    this.userSignal.set(response);
  }

  // ==========================================
  // CLEAR SESSION
  // ==========================================

  private clearSession(): void {

    if (typeof sessionStorage !== 'undefined') {

      sessionStorage.removeItem(this.tokenKey);
      sessionStorage.removeItem(this.userKey);
    }

    this.userSignal.set(null);
  }

  // ==========================================
  // LOAD EXISTING SESSION
  // ==========================================

  private loadUser(): AuthResponse | null {

    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    const token = sessionStorage.getItem(
      this.tokenKey
    );

    const storedUser = sessionStorage.getItem(
      this.userKey
    );

    if (!token || !storedUser) {
      return null;
    }

    try {

      const user = JSON.parse(
        storedUser
      ) as AuthResponse;

      const expiryTime = new Date(
        user.expiresAtUtc
      ).getTime();

      if (
        !user.accessToken ||
        user.accessToken !== token ||
        !user.expiresAtUtc ||
        !Number.isFinite(expiryTime) ||
        expiryTime <= Date.now()
      ) {

        sessionStorage.removeItem(this.tokenKey);
        sessionStorage.removeItem(this.userKey);

        return null;
      }

      return user;

    } catch {

      sessionStorage.removeItem(this.tokenKey);
      sessionStorage.removeItem(this.userKey);

      return null;
    }
  }
}