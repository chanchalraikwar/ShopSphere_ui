
import {
  Component,
  OnInit,
  DestroyRef,
  HostListener,
  computed,
  inject,
  signal
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  NavigationEnd
} from '@angular/router';

import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CartService } from './features/cart/services/cart.service';
import { AuthService } from './features/auth/services/auth.service';
import { API_BASE_URL } from './core/config/api.config';

interface HealthResponse {
  status: string;
  application: string;
  database: string;
  timestamp: string;
}

type MenuType =
  | 'categories'
  | 'admin'
  | 'seller'
  | 'customer'
  | 'account';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    FormsModule,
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
  private readonly destroyRef = inject(DestroyRef);

  readonly cartService = inject(CartService);
  readonly authService = inject(AuthService);

  // ==========================================
  // SYSTEM HEALTH
  // ==========================================

  readonly apiStatus = signal('Checking...');
  readonly databaseStatus = signal('Checking...');

  // ==========================================
  // NAVIGATION STATE
  // ==========================================

  readonly activeMenu = signal<MenuType | null>(null);
  readonly mobileMenuOpen = signal(false);

  readonly currentYear = new Date().getFullYear();

  // ==========================================
  // USER ROLE
  // ==========================================

  readonly currentRole = computed(() => {

    if (!this.authService.isAuthenticated()) {
      return '';
    }

    return this.authService.currentUser()
      ?.role?.trim().toLowerCase() ?? '';
  });

  readonly isAdmin = computed(
    () => this.currentRole() === 'admin'
  );

  readonly isSeller = computed(
    () => this.currentRole() === 'seller'
  );

  readonly isCustomer = computed(
    () => this.currentRole() === 'customer'
  );

  readonly roleLabel = computed(() => {

    switch (this.currentRole()) {

      case 'admin':
        return 'Administrator';

      case 'seller':
        return 'Seller';

      case 'customer':
        return 'Customer';

      default:
        return 'Guest';
    }
  });

  // ==========================================
  // MARKETPLACE FEATURE AVAILABILITY
  // ==========================================

  // Seller product management is now enabled

  readonly sellerProductsEnabled = signal(true);

  // Seller order management - upcoming

  readonly sellerOrdersEnabled = signal(false);

  // Seller earnings and payouts - upcoming

  readonly sellerEarningsEnabled = signal(false);

  // Admin product approval is now enabled

  readonly productApprovalsEnabled = signal(true);

  // ==========================================
  // PRODUCT CATEGORIES
  // ==========================================

  readonly categories = [
    {
      name: 'Electronics',
      value: 'Electronics',
      icon: '💻'
    },
    {
      name: 'Fashion',
      value: 'Fashion',
      icon: '👕'
    },
    {
      name: 'Home & Living',
      value: 'Home',
      icon: '🏠'
    },
    {
      name: 'Sports',
      value: 'Sports',
      icon: '⚽'
    }
  ];

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    this.loadHealthStatus();

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.closeNavigation();
      });
  }

  // ==========================================
  // SYSTEM HEALTH
  // ==========================================

  private loadHealthStatus(): void {

    this.http
      .get<HealthResponse>(`${API_BASE_URL}/health`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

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

  // ==========================================
  // PRODUCT SEARCH
  // ==========================================

  searchProducts(searchTerm: string): void {

    const search = searchTerm.trim();

    this.closeNavigation();

    this.router.navigate(['/products'], {
      queryParams: search ? { search } : {}
    });
  }

  // ==========================================
  // DROPDOWN CONTROLS
  // ==========================================

  toggleMenu(menu: MenuType): void {

    this.activeMenu.update(current =>
      current === menu ? null : menu
    );
  }

  isMenuOpen(menu: MenuType): boolean {

    return this.activeMenu() === menu;
  }

  closeMenu(): void {

    this.activeMenu.set(null);
  }

  // ==========================================
  // MOBILE NAVIGATION
  // ==========================================

  toggleMobileMenu(): void {

    this.mobileMenuOpen.update(value => !value);

    if (!this.mobileMenuOpen()) {
      this.closeMenu();
    }
  }

  closeNavigation(): void {

    this.activeMenu.set(null);

    this.mobileMenuOpen.set(false);
  }

  // ==========================================
  // CLOSE DROPDOWN WHEN CLICKING OUTSIDE
  // ==========================================

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {

    const target = event.target;

    if (
      target instanceof Element &&
      !target.closest('.nav-dropdown') &&
      !target.closest('.mobile-menu-button')
    ) {
      this.closeMenu();
    }
  }

  // ==========================================
  // KEYBOARD NAVIGATION
  // ==========================================

  @HostListener('document:keydown.escape')
  onEscape(): void {

    this.closeNavigation();
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {

    this.closeNavigation();

    this.authService.logout();
  }
}
