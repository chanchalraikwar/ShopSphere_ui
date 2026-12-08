
import { Injectable, inject, signal, computed } from '@angular/core';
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

  // private readonly apiUrl = '/api/auth';
  private readonly apiUrl = `${API_BASE_URL}/auth`;
  private readonly tokenKey = 'shopsphere-access-token';
  private readonly userKey = 'shopsphere-user';

  private readonly userSignal = signal<AuthResponse | null>(
    this.loadUser()
  );

  readonly currentUser = this.userSignal.asReadonly();

  readonly isAuthenticated = computed(() =>
    !!this.userSignal()?.accessToken
  );

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, request)
      .pipe(
        tap(response => this.saveSession(response))
      );
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, request)
      .pipe(
        tap(response => this.saveSession(response))
      );
  }

  logout(): void {
    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem(this.userKey);

    this.userSignal.set(null);

    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return sessionStorage.getItem(this.tokenKey);
  }

  private saveSession(response: AuthResponse): void {
    sessionStorage.setItem(
      this.tokenKey,
      response.accessToken
    );

    sessionStorage.setItem(
      this.userKey,
      JSON.stringify(response)
    );

    this.userSignal.set(response);
  }

  private loadUser(): AuthResponse | null {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    const token = sessionStorage.getItem(this.tokenKey);
    const storedUser = sessionStorage.getItem(this.userKey);

    if (!token || !storedUser) {
      return null;
    }

    try {
      const user = JSON.parse(storedUser) as AuthResponse;

      if (
        !user.expiresAtUtc ||
        new Date(user.expiresAtUtc).getTime() <= Date.now()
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
