
import {
  Component,
  inject,
  signal,
  computed,
  DestroyRef
} from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  Router,
  RouterLink
} from '@angular/router';

import {
  HttpErrorResponse
} from '@angular/common/http';

import { finalize } from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  CartService
} from '../../../cart/services/cart.service';

import {
  AuthService
} from '../../../auth/services/auth.service';

import {
  OrderService
} from '../../services/order.service';

import {
  CreateOrderRequest,
  GuestOrderTrackingInfo
} from '../../models/order.model';

@Component({
  selector: 'app-checkout',
  standalone: true,

  imports: [
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe
  ],

  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class Checkout {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly fb =
    inject(FormBuilder);

  private readonly router =
    inject(Router);

  private readonly authService =
    inject(AuthService);

  private readonly orderService =
    inject(OrderService);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly cartService =
    inject(CartService);

  // ==========================================
  // STORAGE KEYS
  // ==========================================

  private readonly pendingOrderKey =
    'shopsphere-pending-order';

  private readonly guestTrackingKey =
    'shopsphere-guest-order-tracking';

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly errorMessage = signal('');

  readonly successMessage = signal('');

  readonly loading = signal(false);

  readonly navigating = signal(false);

  readonly createdOrderId =
    signal<string | null>(null);

  readonly guestTrackingInfo =
    signal<GuestOrderTrackingInfo | null>(null);

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  readonly isGuest =
    this.authService.isGuest;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly canCheckout =
    this.authService.canCheckout;

  readonly currentUser =
    this.authService.currentUser;

  readonly accountLabel = computed(() => {

    if (this.isGuest()) {

      return 'Guest Checkout';
    }

    return 'Customer Checkout';
  });

  readonly isBusy = computed(() =>

    this.loading() ||

    this.navigating() ||

    this.authService.isRestoring() ||

    this.authService.isLoggingOut() ||

    this.authService.isLoading()
  );

  // ==========================================
  // CHECKOUT FORM
  // ==========================================

  readonly checkoutForm =
    this.fb.nonNullable.group({

      fullName: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(150)
        ]
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.maxLength(254)
        ]
      ],

      phone: [
        '',
        [
          Validators.required,
          Validators.minLength(7),
          Validators.maxLength(30),
          Validators.pattern(
            /^[0-9+().\-\s]+$/
          )
        ]
      ],

      address: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(250)
        ]
      ],

      city: [
        '',
        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ],

      province: [
        '',
        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ],

      postalCode: [
        '',
        [
          Validators.required,
          Validators.maxLength(20)
        ]
      ],

      country: [
        'Canada',
        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ]

    });

  // ==========================================
  // INITIALIZATION
  // ==========================================

  constructor() {

    this.populateCustomerInformation();
  }

  // ==========================================
  // FORM CONTROLS
  // ==========================================

  get controls() {

    return this.checkoutForm.controls;
  }

  // ==========================================
  // PREFILL REGISTERED CUSTOMER INFORMATION
  // ==========================================

  private populateCustomerInformation(): void {

    const user =
      this.currentUser();

    if (!user || this.isGuest()) {

      return;
    }

    this.checkoutForm.patchValue({

      fullName: user.displayName ?? '',

      email: user.email ?? ''

    });
  }

  // ==========================================
  // PLACE ORDER
  // ==========================================

  placeOrder(): void {

    if (this.isBusy()) {

      return;
    }

    this.errorMessage.set('');

    this.successMessage.set('');

    // Prevent duplicate order creation after
    // a successful API response.

    if (this.createdOrderId()) {

      this.continueToOrder();

      return;
    }

    // ========================================
    // VALIDATE AUTHENTICATION
    // ========================================

    if (!this.canCheckout()) {

      void this.router.navigate(
        ['/login'],
        {
          queryParams: {
            returnUrl: '/checkout',
            checkout: 'true'
          }
        }
      );

      return;
    }

    // ========================================
    // VALIDATE CART
    // ========================================

    const cartItems =
      this.cartService.items();

    if (cartItems.length === 0) {

      this.errorMessage.set(
        'Your cart is empty.'
      );

      return;
    }

    if (cartItems.length > 100) {

      this.errorMessage.set(
        'An order cannot contain more than 100 items.'
      );

      return;
    }

    const invalidCartItem =
      cartItems.some(item =>

        !item.product.id ||

        !Number.isInteger(item.quantity) ||

        item.quantity < 1 ||

        item.quantity > 100
      );

    if (invalidCartItem) {

      this.errorMessage.set(
        'Your cart contains invalid products or quantities.'
      );

      return;
    }

    // ========================================
    // NORMALIZE SHIPPING INFORMATION
    // ========================================

    this.normalizeShippingInformation();

    // ========================================
    // VALIDATE SHIPPING FORM
    // ========================================

    if (this.checkoutForm.invalid) {

      this.checkoutForm.markAllAsTouched();

      this.errorMessage.set(
        'Please complete all required shipping details.'
      );

      return;
    }

    // ========================================
    // CREATE ORDER REQUEST
    //
    // Account ownership is determined
    // by the JWT token on the backend.
    // ========================================

    const request: CreateOrderRequest = {

      shippingAddress:
        this.checkoutForm.getRawValue(),

      items: cartItems.map(item => ({

        productId: item.product.id,

        quantity: item.quantity

      }))

    };

    const wasGuest =
      this.isGuest();

    this.loading.set(true);

    // ========================================
    // CALL ORDER API
    // ========================================

    this.orderService
      .createOrder(request)
      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.loading.set(false);
        })
      )
      .subscribe({

        next: order => {

          // Validate order response.

          if (!order?.id) {

            this.errorMessage.set(
              'The server returned an invalid order response. ' +
              'Please check your orders before trying again.'
            );

            return;
          }

          // ==================================
          // SAVE CREATED ORDER ID
          // ==================================

          this.createdOrderId.set(
            order.id
          );

          this.savePendingOrder(
            order.id
          );

          // ==================================
          // HANDLE GUEST ORDER
          // ==================================

          if (wasGuest) {

            if (
              order.accountType === 'Guest' &&
              order.isGuestOrder &&
              order.orderNumber &&
              order.trackingToken
            ) {

              const trackingInfo:
                GuestOrderTrackingInfo = {

                  orderId: order.id,

                  orderNumber:
                    order.orderNumber,

                  trackingToken:
                    order.trackingToken,

                  trackingTokenExpiresAtUtc:
                    order.trackingTokenExpiresAtUtc
                    ?? null
                };

              this.guestTrackingInfo.set(
                trackingInfo
              );

              const saved =
                this.saveGuestTrackingInfo(
                  trackingInfo
                );

              if (!saved) {

                this.errorMessage.set(
                  'Your order was created, but your browser ' +
                  'could not save the guest tracking details. ' +
                  'Please copy your order number and tracking token ' +
                  'before continuing.'
                );

                return;
              }

              // Display guest tracking details before
              // navigating to the payment page.

              this.successMessage.set(
                'Your guest order has been created. ' +
                'Please save your tracking details before payment.'
              );

              this.cartService.clearCart();

              return;

            } else {

              this.errorMessage.set(
                'Your order was created, but guest tracking ' +
                'information was not returned. ' +
                'Please contact support for tracking assistance.'
              );

              return;
            }
          }

          // ==================================
          // HANDLE REGISTERED CUSTOMER ORDER
          // ==================================

          this.successMessage.set(
            'Your order has been created successfully.'
          );

          this.cartService.clearCart();

          this.continueToOrder();
        },

        error: (error: unknown) => {

          this.errorMessage.set(
            this.getErrorMessage(error)
          );
        }

      });
  }

  // ==========================================
  // NORMALIZE SHIPPING INFORMATION
  // ==========================================

  private normalizeShippingInformation(): void {

    const formValue =
      this.checkoutForm.getRawValue();

    this.checkoutForm.patchValue({

      fullName:
        formValue.fullName.trim(),

      email:
        formValue.email.trim(),

      phone:
        formValue.phone.trim(),

      address:
        formValue.address.trim(),

      city:
        formValue.city.trim(),

      province:
        formValue.province.trim(),

      postalCode:
        formValue.postalCode
          .trim()
          .toUpperCase(),

      country:
        formValue.country.trim()

    });
  }

  // ==========================================
  // SAVE PENDING ORDER
  // ==========================================

  private savePendingOrder(
    orderId: string
  ): void {

    try {

      sessionStorage.setItem(

        this.pendingOrderKey,

        orderId
      );

    } catch {

      // The order ID remains available
      // in the component and route.
    }
  }

  // ==========================================
  // SAVE GUEST TRACKING INFORMATION
  // ==========================================

  private saveGuestTrackingInfo(
    trackingInfo: GuestOrderTrackingInfo
  ): boolean {

    try {

      const storageKey =
        `${this.guestTrackingKey}:${trackingInfo.orderId}`;

      sessionStorage.setItem(

        storageKey,

        JSON.stringify(trackingInfo)
      );

      return true;

    } catch {

      return false;
    }
  }

  // ==========================================
  // CONTINUE TO ORDER CONFIRMATION
  // ==========================================

  continueToOrder(): void {

    const orderId =
      this.createdOrderId();

    if (!orderId || this.navigating()) {

      return;
    }

    this.navigating.set(true);

    this.cartService.clearCart();

    void this.router.navigate([

      '/order-confirmation',

      orderId

    ]).then(navigated => {

      if (!navigated) {

        this.errorMessage.set(
          'Your order was created, but navigation failed. ' +
          'Please continue to your order again.'
        );
      }

    }).catch(() => {

      this.errorMessage.set(
        'Unable to open your order confirmation.'
      );

    }).finally(() => {

      this.navigating.set(false);

    });
  }

  // ==========================================
  // SWITCH TO REGISTERED ACCOUNT
  // ==========================================

  signIn(): void {

    if (
      this.isBusy() ||
      this.createdOrderId()
    ) {

      return;
    }

    void this.router.navigate(
      ['/login'],
      {
        queryParams: {
          returnUrl: '/checkout',
          checkout: 'true'
        }
      }
    );
  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  private getErrorMessage(
    error: unknown
  ): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:

          return (
            'Unable to connect to the server. ' +
            'Your order may have been created. ' +
            'Please check your orders before trying again.'
          );

        case 400:

          return (
            error.error?.message ||
            'Unable to create your order. ' +
            'Please verify your shipping details and cart.'
          );

        case 401:

          return (
            'Your session has expired. ' +
            'Please sign in or restore your guest session.'
          );

        case 403:

          return (
            'Your account does not have permission ' +
            'to place an order.'
          );

        case 404:

          return (
            'One or more requested products ' +
            'could not be found.'
          );

        case 409:

          return (
            error.error?.message ||
            'Some products may no longer be available.'
          );

        case 429:

          return (
            'Too many requests. ' +
            'Please wait and try again.'
          );

        case 500:

        case 502:

        case 503:

        case 504:

          return (
            'Unable to confirm order creation. ' +
            'Please check your orders before trying again.'
          );

        default:

          return (
            error.error?.message ||
            'Unable to create your order.'
          );
      }
    }

    if (error instanceof Error) {

      return error.message;
    }

    return 'An unexpected checkout error occurred.';
  }
}
