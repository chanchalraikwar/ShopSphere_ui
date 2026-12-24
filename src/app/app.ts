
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

import {
  filter,
  finalize,
  timeout
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import { CartService } from './features/cart/services/cart.service';
import { AuthService } from './features/auth/services/auth.service';
import { API_BASE_URL } from './core/config/api.config';

// ==========================================
// HEALTH RESPONSE
// ==========================================

interface HealthResponse {
  status: string;
  application: string;
  database: string;
  timestamp: string;
}

// ==========================================
// NAVIGATION MENU TYPES
// ==========================================

type MenuType =
  | 'categories'
  | 'admin'
  | 'seller'
  | 'customer'
  | 'guest'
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

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly http =
    inject(HttpClient);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly cartService =
    inject(CartService);

  readonly authService =
    inject(AuthService);

  // ==========================================
  // SYSTEM HEALTH
  // ==========================================

  readonly apiStatus =
    signal('Checking...');

  readonly databaseStatus =
    signal('Checking...');

  // ==========================================
  // NAVIGATION STATE
  // ==========================================

  readonly activeMenu =
    signal<MenuType | null>(null);

  readonly mobileMenuOpen =
    signal(false);

  readonly currentYear =
    new Date().getFullYear();

  // ==========================================
  // GUEST SESSION STATE
  // ==========================================

  readonly guestLoading =
    signal(false);

  readonly guestErrorMessage =
    signal('');

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  readonly isAuthenticated =
    this.authService.isAuthenticated;

  readonly isGuest =
    this.authService.isGuest;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly currentUser =
    this.authService.currentUser;

  readonly isRestoring =
    this.authService.isRestoring;

  readonly isLoggingOut =
    this.authService.isLoggingOut;

  readonly canCheckout =
    this.authService.canCheckout;

  readonly isAuthBusy = computed(() =>

    this.guestLoading() ||

    this.authService.isLoading() ||

    this.authService.isRestoring() ||

    this.authService.isLoggingOut()
  );

  // ==========================================
  // USER ROLE
  // ==========================================

  readonly currentRole = computed(() => {

    if (!this.isAuthenticated()) {

      return '';
    }

    return this.currentUser()

      ?.role

      ?.trim()

      .toLowerCase() ?? '';
  });

  readonly isAdmin = computed(() =>

    this.currentRole() === 'admin'
  );

  readonly isSeller = computed(() =>

    this.currentRole() === 'seller'
  );

  readonly isCustomer = computed(() =>

    this.currentRole() === 'customer'
  );

  readonly isVisitor = computed(() =>

    !this.isAuthenticated() &&

    !this.isRestoring()
  );

  // ==========================================
  // ACCOUNT TYPE
  // ==========================================

  readonly accountType = computed(() => {

    if (this.isGuest()) {

      return 'Guest';
    }

    if (this.isRegisteredUser()) {

      return 'Registered';
    }

    return 'Visitor';
  });

  // ==========================================
  // ROLE LABEL
  // ==========================================

  readonly roleLabel = computed(() => {

    switch (this.currentRole()) {

      case 'admin':

        return 'Administrator';

      case 'seller':

        return 'Seller';

      case 'customer':

        return 'Customer';

      case 'guest':

        return 'Guest';

      default:

        return 'Visitor';
    }
  });

  // ==========================================
  // DISPLAY NAME
  // ==========================================

  readonly displayName = computed(() => {

    if (this.isGuest()) {

      return 'Guest';
    }

    if (this.isRegisteredUser()) {

      return (

        this.currentUser()
          ?.displayName
          ?.trim() ||

        this.roleLabel()
      );
    }

    return 'Sign In';
  });

  // ==========================================
  // ACCOUNT INITIALS
  // ==========================================

  readonly accountInitials = computed(() => {

    if (this.isGuest()) {

      return 'G';
    }

    if (!this.isRegisteredUser()) {

      return '';
    }

    const name = this.displayName();

    return name

      .split(/\s+/)

      .filter(Boolean)

      .slice(0, 2)

      .map(part => part.charAt(0))

      .join('')

      .toUpperCase();
  });

  // ==========================================
  // ACCOUNT NAVIGATION PERMISSIONS
  // ==========================================

  readonly canViewProfile = computed(() =>

    this.isRegisteredUser()
  );

  readonly canViewCustomerOrders = computed(() =>

    this.isRegisteredUser()
  );

  readonly canViewGuestOrders = computed(() =>

    this.isGuest()
  );

  readonly canBecomeSeller = computed(() =>

    this.isCustomer()
  );

  // ==========================================
  // ORDER HISTORY ROUTE
  // ==========================================

  readonly orderHistoryRoute = computed(() => {

    if (this.isGuest()) {

      return '/guest/orders';
    }

    if (this.isRegisteredUser()) {

      return '/orders';
    }

    return '/guest/track-order';
  });

  readonly orderHistoryLabel = computed(() => {

    if (this.isGuest()) {

      return 'My Guest Orders';
    }

    if (this.isRegisteredUser()) {

      return 'My Orders';
    }

    return 'Track Order';
  });

  // ==========================================
  // MARKETPLACE FEATURE AVAILABILITY
  // ==========================================

  // Seller product management enabled.

  readonly sellerProductsEnabled =
    signal(true);

  // Seller order management - upcoming.

  readonly sellerOrdersEnabled =
    signal(false);

  // Seller earnings and payouts - upcoming.

  readonly sellerEarningsEnabled =
    signal(false);

  // Admin product approval enabled.

  readonly productApprovalsEnabled =
    signal(true);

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

    this.restoreGuestSession();

    this.router.events

      .pipe(

        filter(
          event => event instanceof NavigationEnd
        ),

        takeUntilDestroyed(
          this.destroyRef
        )
      )

      .subscribe(() => {

        this.closeNavigation();
      });
  }

  // ==========================================
  // RESTORE EXISTING GUEST SESSION
  //
  // Restore only when a previously created
  // guest session is available.
  //
  // Never create a new guest session
  // automatically.
  // ==========================================

  private restoreGuestSession(): void {

    if (

      this.isAuthenticated() ||

      this.isRegisteredUser() ||

      this.isRestoring() ||

      this.isLoggingOut()

    ) {

      return;
    }

    if (
      !this.authService.hasStoredGuestSession()
    ) {

      return;
    }

    this.authService

      .restoreGuestSession()

      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        )
      )

      .subscribe({

        next: () => {

          // Authentication state is managed
          // by AuthService signals.
        },

        error: () => {

          // Public browsing remains available
          // when guest restoration fails.
        }
      });
  }

  // ==========================================
  // SYSTEM HEALTH
  // ==========================================

  private loadHealthStatus(): void {

    const baseUrl =
      API_BASE_URL.replace(/\/+$/, '');

    this.http

      .get<HealthResponse>(
        `${baseUrl}/health`
      )

      .pipe(

        timeout(30000),

        takeUntilDestroyed(
          this.destroyRef
        )
      )

      .subscribe({

        next: response => {

          this.apiStatus.set(
            response.status
          );

          this.databaseStatus.set(
            response.database
          );
        },

        error: () => {

          this.apiStatus.set(
            'Unavailable'
          );

          this.databaseStatus.set(
            'Unavailable'
          );
        }
      });
  }

  // ==========================================
  // PRODUCT SEARCH
  // ==========================================

  searchProducts(
    searchTerm: string
  ): void {

    const search =
      searchTerm.trim();

    this.closeNavigation();

    void this.router.navigate(

      ['/products'],

      {
        queryParams:
          search ? { search } : {}
      }
    );
  }

  // ==========================================
  // CONTINUE AS GUEST
  // ==========================================

  continueAsGuest(): void {

    if (this.isAuthBusy()) {

      return;
    }

    this.guestErrorMessage.set('');

    if (this.isRegisteredUser()) {

      this.closeNavigation();

      return;
    }

    if (this.isGuest()) {

      this.closeNavigation();

      void this.router.navigate([
        '/products'
      ]);

      return;
    }

    this.guestLoading.set(true);

    this.authService

      .continueAsGuest()

      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.guestLoading.set(false);
        })
      )

      .subscribe({

        next: () => {

          if (!this.isGuest()) {

            this.guestErrorMessage.set(

              'Unable to initialize the guest session.'

            );

            return;
          }

          this.closeNavigation();

          void this.router.navigate([
            '/products'
          ]);
        },

        error: () => {

          this.guestErrorMessage.set(

            'Unable to start a guest session. ' +

            'Please try again.'
          );
        }
      });
  }

  // ==========================================
  // DISMISS GUEST ERROR
  // ==========================================

  dismissGuestError(): void {

    this.guestErrorMessage.set('');
  }

  // ==========================================
  // SIGN IN
  // ==========================================

  signIn(): void {

    if (this.isAuthBusy()) {

      return;
    }

    this.closeNavigation();

    this.guestErrorMessage.set('');

    void this.router.navigate([
      '/login'
    ]);
  }

  // ==========================================
  // CREATE ACCOUNT
  // ==========================================

  createAccount(): void {

    if (

      this.isAuthBusy() ||

      this.isRegisteredUser()

    ) {

      return;
    }

    this.closeNavigation();

    this.guestErrorMessage.set('');

    void this.router.navigate([
      '/register'
    ]);
  }

  // ==========================================
  // VIEW PROFILE
  // ==========================================

  goToProfile(): void {

    this.closeNavigation();

    if (!this.isRegisteredUser()) {

      void this.router.navigate(

        ['/login'],

        {
          queryParams: {

            returnUrl: '/profile'
          }
        }
      );

      return;
    }

    void this.router.navigate([
      '/profile'
    ]);
  }

  // ==========================================
  // VIEW ORDER HISTORY
  // ==========================================

  goToOrders(): void {

    this.closeNavigation();

    void this.router.navigateByUrl(
      this.orderHistoryRoute()
    );
  }

  // ==========================================
  // VIEW GUEST ORDERS
  // ==========================================

  goToGuestOrders(): void {

    this.closeNavigation();

    if (!this.isGuest()) {

      void this.router.navigate([
        '/guest/track-order'
      ]);

      return;
    }

    void this.router.navigate([
      '/guest/orders'
    ]);
  }

  // ==========================================
  // PUBLIC ORDER TRACKING
  // ==========================================

  trackOrder(): void {

    this.closeNavigation();

    void this.router.navigate([
      '/guest/track-order'
    ]);
  }

  // ==========================================
  // CHECKOUT
  // ==========================================

  goToCheckout(): void {

    if (this.isAuthBusy()) {

      return;
    }

    this.closeNavigation();

    if (this.isAdmin()) {

      void this.router.navigate([
        '/products'
      ]);

      return;
    }

    // checkoutGuard handles guest restoration
    // and authentication requirements.

    void this.router.navigate([
      '/checkout'
    ]);
  }

  // ==========================================
  // BECOME A SELLER
  // ==========================================

  becomeSeller(): void {

    this.closeNavigation();

    if (this.isCustomer()) {

      void this.router.navigate([
        '/seller/apply'
      ]);

      return;
    }

    if (this.isSeller()) {

      void this.router.navigate([
        '/seller/dashboard'
      ]);

      return;
    }

    if (this.isAdmin()) {

      void this.router.navigate([
        '/admin/sellers'
      ]);

      return;
    }

    // Guest and anonymous users must first
    // authenticate as registered customers.

    void this.router.navigate(

      ['/login'],

      {
        queryParams: {

          returnUrl: '/seller/apply'
        }
      }
    );
  }

  // ==========================================
  // DROPDOWN CONTROLS
  // ==========================================

  toggleMenu(
    menu: MenuType
  ): void {

    this.activeMenu.update(

      current =>

        current === menu
          ? null
          : menu
    );
  }

  isMenuOpen(
    menu: MenuType
  ): boolean {

    return this.activeMenu() === menu;
  }

  closeMenu(): void {

    this.activeMenu.set(null);
  }

  // ==========================================
  // MOBILE NAVIGATION
  // ==========================================

  toggleMobileMenu(): void {

    this.mobileMenuOpen.update(

      value => !value
    );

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

  @HostListener(
    'document:click',
    ['$event']
  )
  onDocumentClick(
    event: MouseEvent
  ): void {

    const target =
      event.target;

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

  @HostListener(
    'document:keydown.escape'
  )
  onEscape(): void {

    this.closeNavigation();
  }

  // ==========================================
  // END GUEST SESSION
  // ==========================================

  endGuestSession(): void {

    if (

      !this.isGuest() ||

      this.isAuthBusy()

    ) {

      return;
    }

    this.closeNavigation();

    this.guestErrorMessage.set('');

    // AuthService handles server-side guest
    // session revocation and local cleanup.

    this.authService.logout();
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {

    if (this.isAuthBusy()) {

      return;
    }

    this.closeNavigation();

    this.guestErrorMessage.set('');

    if (this.isGuest()) {

      this.endGuestSession();

      return;
    }

    if (this.isRegisteredUser()) {

      this.authService.logout();

      return;
    }

    void this.router.navigate([
      '/login'
    ]);
  }
}
