
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { CartService } from './features/cart/services/cart.service';
import { AuthService } from './features/auth/services/auth.service';
import { API_BASE_URL } from './core/config/api.config';
interface HealthResponse {
  status: string;
  application: string;
  database: string;
  timestamp: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly cartService = inject(CartService);
  readonly authService = inject(AuthService);

  readonly apiStatus = signal('Checking...');
  readonly databaseStatus = signal('Checking...');

  ngOnInit(): void {
    this.http.get<HealthResponse>(`${API_BASE_URL}/health`).subscribe({
      next: response => {
        this.apiStatus.set(response.status);
        this.databaseStatus.set(response.database);
      },

      error: error => {
        console.error('Health API error:', error);

        this.apiStatus.set('Unavailable');
        this.databaseStatus.set('Unavailable');
      }
    });
  }

  searchProducts(searchTerm: string): void {
    const search = searchTerm.trim();

    this.router.navigate(['/products'], {
      queryParams: search ? { search } : {}
    });
  }

  logout(): void {
    this.authService.logout();
  }
}
