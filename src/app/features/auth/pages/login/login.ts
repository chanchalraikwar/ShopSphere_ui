
import {
  Component,
  inject,
  signal,
  computed,
  DestroyRef
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  Router,
  RouterLink,
  ActivatedRoute
} from '@angular/router';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  finalize
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  AuthService
} from '../../services/auth.service';

@Component({
  selector: 'app-login',

  standalone: true,

  imports: [
    ReactiveFormsModule,
    RouterLink
  ],

  templateUrl: './login.html',

  styleUrl: './login.scss'
})
export class Login {

  private readonly fb =
    inject(FormBuilder);

  private readonly authService =
    inject(AuthService);

  private readonly router =
    inject(Router);

  private readonly route =
    inject(ActivatedRoute);

  private readonly destroyRef =
    inject(DestroyRef);

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly loading = signal(false);

  readonly guestLoading = signal(false);

  readonly errorMessage = signal('');

  readonly successMessage = signal('');

  readonly showPassword = signal(false);

  readonly isGuest =
    this.authService.isGuest;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly isBusy = computed(() =>

    this.loading() ||

    this.guestLoading() ||

    this.authService.isLoading() ||

    this.authService.isRestoring() ||

    this.authService.isLoggingOut()
  );

  // ==========================================
  // RETURN URL
  // ==========================================

  readonly returnUrl = signal(

    this.getSafeReturnUrl(

      this.route.snapshot.queryParamMap
        .get('returnUrl')
    )
  );

  readonly isCheckout = computed(() =>

    this.route.snapshot.queryParamMap
      .get('checkout') === 'true' ||

    this.returnUrl() === '/checkout'
  );

  // ==========================================
  // LOGIN FORM
  // ==========================================

  readonly loginForm =
    this.fb.nonNullable.group({

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      password: [
        '',
        [
          Validators.required
        ]
      ]
    });

  // ==========================================
  // FORM CONTROLS
  // ==========================================

  get email() {

    return this.loginForm.controls.email;
  }

  get password() {

    return this.loginForm.controls.password;
  }

  // ==========================================
  // TOGGLE PASSWORD VISIBILITY
  // ==========================================

  togglePassword(): void {

    this.showPassword.update(
      value => !value
    );
  }

  // ==========================================
  // REGISTERED USER LOGIN
  // ==========================================

  onSubmit(): void {

    if (this.isBusy()) {

      return;
    }

    this.clearMessages();

    if (this.loginForm.invalid) {

      this.loginForm.markAllAsTouched();

      return;
    }

    this.loading.set(true);

    const formValue =
      this.loginForm.getRawValue();

    const request = {

      email: formValue.email.trim(),

      password: formValue.password
    };

    this.authService
      .login(request)
      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.loading.set(false);
        })
      )
      .subscribe({

        next: response => {

          this.successMessage.set(

            `Welcome back, ${response.displayName}!`
          );

          this.redirectAfterLogin(
            response.role
          );
        },

        error: (error: unknown) => {

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              false
            )
          );
        }
      });
  }

  // ==========================================
  // CONTINUE AS GUEST
  // ==========================================

  continueAsGuest(): void {

    if (this.isBusy()) {

      return;
    }

    this.clearMessages();

    if (this.authService.isRegisteredUser()) {

      this.errorMessage.set(

        'You are already signed in. ' +
        'Please sign out before continuing as a guest.'
      );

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

          this.successMessage.set(

            'Guest session is ready.'
          );

          this.redirectAfterGuestLogin();
        },

        error: (error: unknown) => {

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              true
            )
          );
        }
      });
  }

  // ==========================================
  // REDIRECT REGISTERED USERS
  // ==========================================

  private redirectAfterLogin(
    role: string
  ): void {

    const currentRole =
      role?.trim().toLowerCase();

    const target =
      this.returnUrl();

    const path =
      this.getPath(target);

    // Admin accounts cannot checkout.

    if (
      currentRole === 'admin' &&
      this.isShoppingRoute(path)
    ) {

      void this.router.navigate(
        ['/admin']
      );

      return;
    }

    // Prevent unauthorized admin navigation.

    if (
      this.isRouteUnder(path, '/admin') &&
      currentRole !== 'admin'
    ) {

      void this.router.navigate(
        ['/products']
      );

      return;
    }

    // Seller dashboard and product management
    // require a Seller account.

    if (
      this.isRouteUnder(path, '/seller') &&
      path !== '/seller/apply' &&
      currentRole !== 'seller'
    ) {

      void this.router.navigate(
        ['/products']
      );

      return;
    }

    // Only customers can apply to become sellers.

    if (
      path === '/seller/apply' &&
      currentRole !== 'customer'
    ) {

      void this.router.navigate(
        ['/products']
      );

      return;
    }

    // Registered users cannot access
    // guest-only order history.

    if (
      this.isRouteUnder(path, '/guest')
    ) {

      void this.router.navigate(
        ['/orders']
      );

      return;
    }

    // Preserve the requested return URL.

    void this.router.navigateByUrl(
      target
    );
  }

  // ==========================================
  // REDIRECT GUEST USERS
  // ==========================================

  private redirectAfterGuestLogin(): void {

    const target =
      this.returnUrl();

    const path =
      this.getPath(target);

    // Guests cannot access registered-only
    // account or management pages.

    if (

      this.isRouteUnder(path, '/admin') ||

      this.isRouteUnder(path, '/seller') ||

      this.isRouteUnder(path, '/profile') ||

      this.isRouteUnder(path, '/orders')

    ) {

      void this.router.navigate(
        ['/products']
      );

      return;
    }

    // Guests can return to checkout,
    // cart, products and guest pages.

    void this.router.navigateByUrl(
      target
    );
  }

  // ==========================================
  // VALIDATE RETURN URL
  //
  // Only allow internal application routes.
  // ==========================================

  private getSafeReturnUrl(
    value: string | null
  ): string {

    const fallback = '/products';

    if (!value) {

      return fallback;
    }

    const url = value.trim();

    if (

      !url.startsWith('/') ||

      url.startsWith('//') ||

      url.includes('\\') ||

      /[\u0000-\u001F\u007F]/.test(url)

    ) {

      return fallback;
    }

    try {

      const decodedUrl =
        decodeURIComponent(url);

      if (

        decodedUrl.startsWith('//') ||

        decodedUrl.includes('\\') ||

        /[\u0000-\u001F\u007F]/
          .test(decodedUrl)

      ) {

        return fallback;
      }

      const urlTree =
        this.router.parseUrl(url);

      const normalizedUrl =
        this.router.serializeUrl(urlTree);

      const path =
        this.getPath(normalizedUrl);

      // Prevent authentication redirect loops.

      if (

        this.isRouteUnder(path, '/login') ||

        this.isRouteUnder(path, '/register')

      ) {

        return fallback;
      }

      return normalizedUrl;

    } catch {

      return fallback;
    }
  }

  // ==========================================
  // EXTRACT ROUTE PATH
  // ==========================================

  private getPath(url: string): string {

    try {

      const tree =
        this.router.parseUrl(url);

      const segments =
        tree.root.children['primary']
          ?.segments ?? [];

      return '/' + segments
        .map(segment => segment.path)
        .join('/');

    } catch {

      return '/products';
    }
  }

  // ==========================================
  // CHECK ROUTE PREFIX
  // ==========================================

  private isRouteUnder(
    path: string,
    prefix: string
  ): boolean {

    return (

      path === prefix ||

      path.startsWith(`${prefix}/`)
    );
  }

  // ==========================================
  // CHECK SHOPPING ROUTE
  // ==========================================

  private isShoppingRoute(
    path: string
  ): boolean {

    return (

      this.isRouteUnder(
        path,
        '/checkout'
      ) ||

      this.isRouteUnder(
        path,
        '/order-confirmation'
      )
    );
  }

  // ==========================================
  // CLEAR MESSAGES
  // ==========================================

  private clearMessages(): void {

    this.errorMessage.set('');

    this.successMessage.set('');
  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  private getErrorMessage(
    error: unknown,
    isGuestLogin: boolean
  ): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:

          return (
            'Unable to connect to the server. ' +
            'Please try again.'
          );

        case 400:

          return (
            error.error?.message ||
            'Invalid authentication request.'
          );

        case 401:

          return isGuestLogin

            ? 'Unable to start the guest session.'

            : 'Invalid email or password.';

        case 403:

          return isGuestLogin

            ? 'Guest access is currently unavailable.'

            : 'You do not have permission to sign in.';

        case 409:

          return (
            error.error?.message ||

            'Another authentication request ' +
            'is in progress.'
          );

        case 429:

          return (
            'Too many requests. ' +
            'Please wait and try again.'
          );

        default:

          return (
            error.error?.message ||

            (
              isGuestLogin

                ? 'Guest login failed. Please try again.'

                : 'Login failed. Please try again.'
            )
          );
      }
    }

    if (error instanceof Error) {

      return error.message;
    }

    return (
      'An unexpected authentication error occurred.'
    );
  }
}
