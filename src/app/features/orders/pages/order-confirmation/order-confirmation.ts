
import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed
} from '@angular/core';
import {
  OrderResponse,
  GuestOrderTrackingInfo
} from '../../../checkout/models/order.model';
import {
  CommonModule
} from '@angular/common';

import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  finalize,
  timer,
  EMPTY,
  exhaustMap,
  catchError,
  takeWhile,
  take
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  AuthService
} from '../../../auth/services/auth.service';

import {
  OrderService
} from '../../../checkout/services/order.service';

import {
  PaymentService
} from '../../../checkout/services/payment.service';


@Component({
  selector: 'app-order-confirmation',
  standalone: true,

  imports: [
    CommonModule,
    RouterLink
  ],

  templateUrl: './order-confirmation.html',
  styleUrl: './order-confirmation.scss'
})
export class OrderConfirmation implements OnInit {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly authService =
    inject(AuthService);

  private readonly orderService =
    inject(OrderService);

  private readonly paymentService =
    inject(PaymentService);

  private readonly destroyRef =
    inject(DestroyRef);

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

  readonly orderId =
    signal<string>('');

  readonly order =
    signal<OrderResponse | null>(null);

  readonly loading =
    signal<boolean>(false);

  readonly orderLoading =
    signal<boolean>(false);

  readonly verifyingPayment =
    signal<boolean>(false);

  readonly paymentError =
    signal<string>('');

  readonly orderError =
    signal<string>('');

  readonly paymentMessage =
    signal<string>('');

  readonly paymentCancelled =
    signal<boolean>(false);

  readonly returnedFromStripe =
    signal<boolean>(false);

  readonly trackingCopied =
    signal<boolean>(false);

  readonly guestTrackingInfo =
    signal<GuestOrderTrackingInfo | null>(null);

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  readonly isGuest =
    this.authService.isGuest;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly currentUser =
    this.authService.currentUser;

  // ==========================================
  // COMPUTED ORDER STATE
  // ==========================================

  readonly isGuestOrder = computed(() =>

    this.order()?.accountType === 'Guest'
  );

  readonly orderNumber = computed(() =>

    this.order()?.orderNumber ||

    this.guestTrackingInfo()?.orderNumber ||

    this.orderId()
  );

  readonly isPaid = computed(() =>

    this.order()?.paymentStatus
      ?.toLowerCase() === 'paid'
  );

  readonly isRefunded = computed(() =>

    this.order()?.paymentStatus
      ?.toLowerCase() === 'refunded'
  );

  readonly isCancelled = computed(() =>

    this.order()?.status
      ?.toLowerCase() === 'cancelled'
  );

  readonly isExpired = computed(() =>

    this.order()?.paymentStatus
      ?.toLowerCase() === 'expired'
  );

  readonly isPaymentPending = computed(() => {

    const order =
      this.order();

    if (!order) {

      return false;
    }

    return (

      order.status?.toLowerCase() ===
        'pendingpayment' &&

      order.paymentStatus?.toLowerCase() ===
        'pending'
    );
  });

  readonly isBusy = computed(() =>

    this.loading() ||

    this.orderLoading() ||

    this.verifyingPayment() ||

    this.authService.isRestoring() ||

    this.authService.isLoading() ||

    this.authService.isLoggingOut()
  );

  readonly canPay = computed(() =>

    !!this.order() &&

    this.authService.canCheckout() &&

    this.isPaymentPending() &&

    !this.isPaid() &&

    !this.isRefunded() &&

    !this.isCancelled() &&

    !this.isExpired() &&

    !this.isBusy()
  );

  readonly accountLabel = computed(() =>

    this.isGuestOrder() || this.isGuest()

      ? 'Guest Order'

      : 'Customer Order'
  );

  readonly paymentStatusLabel = computed(() => {

    if (this.isRefunded()) {

      return 'Refunded';
    }

    if (this.isPaid()) {

      return 'Payment Successful';
    }

    if (this.isExpired()) {

      return 'Payment Expired';
    }

    if (this.isCancelled()) {

      return 'Order Cancelled';
    }

    if (this.verifyingPayment()) {

      return 'Verifying Payment';
    }

    if (this.paymentCancelled()) {

      return 'Payment Cancelled';
    }

    if (this.isPaymentPending()) {

      return 'Awaiting Payment';
    }

    return this.order()?.paymentStatus
      || 'Unknown';
  });

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    const orderId =
      this.route.snapshot.paramMap
        .get('id')
        ?.trim()
        .toLowerCase();

    if (
      !orderId ||
      !/^[a-f0-9]{24}$/.test(orderId)
    ) {

      this.orderError.set(
        'A valid order ID is required.'
      );

      return;
    }

    this.orderId.set(orderId);

    // Read Stripe redirect parameters.

    const payment =
      this.route.snapshot.queryParamMap
        .get('payment');

    const sessionId =
      this.route.snapshot.queryParamMap
        .get('session_id');

    if (payment === 'cancelled') {

      this.paymentCancelled.set(true);

      this.paymentMessage.set(
        'Payment was cancelled. ' +
        'You can complete payment if your order is still available.'
      );
    }

    if (sessionId) {

      // A Stripe redirect does not prove
      // that payment was successful.

      this.returnedFromStripe.set(true);

      this.paymentMessage.set(
        'Checking your payment status...'
      );
    }

    // Restore guest tracking credentials.

    if (this.isGuest()) {

      this.loadGuestTrackingInfo();
    }

    // Load order details from backend.

    this.loadOrder();
  }

  // ==========================================
  // LOAD ORDER DETAILS
  // ==========================================

  loadOrder(): void {

    const orderId =
      this.orderId();

    if (
      !orderId ||
      this.orderLoading() ||
      this.loading() ||
      this.verifyingPayment()
    ) {

      return;
    }

    this.orderLoading.set(true);

    this.orderError.set('');

    this.orderService
      .getOrderById(orderId)
      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.orderLoading.set(false);
        })
      )
      .subscribe({

        next: order => {

          this.order.set(order);

          if (
            order.accountType === 'Guest' &&
            this.isGuest()
          ) {

            this.loadGuestTrackingInfo();
          }

          this.updatePaymentState();

          // Stripe may redirect before the
          // webhook updates MongoDB.

          if (
            this.returnedFromStripe() &&
            this.isPaymentPending()
          ) {

            this.verifyPaymentStatus();
          }
        },

        error: (error: unknown) => {

          this.order.set(null);

          this.orderError.set(
            this.getOrderErrorMessage(error)
          );
        }

      });
  }

  // ==========================================
  // START STRIPE PAYMENT
  // ==========================================

  payNow(): void {

    if (!this.canPay()) {

      return;
    }

    this.loading.set(true);

    this.paymentError.set('');

    this.paymentMessage.set('');

    this.paymentCancelled.set(false);

    const orderId =
      this.orderId();

    this.paymentService
      .startPayment(orderId)
      .pipe(

        takeUntilDestroyed(
          this.destroyRef
        )
      )
      .subscribe({

        next: () => {

          // Keep loading enabled while the
          // browser navigates to Stripe.

          this.paymentMessage.set(
            'Redirecting to secure Stripe Checkout...'
          );
        },

        error: (error: unknown) => {

          this.loading.set(false);

          this.paymentError.set(

            this.paymentService
              .getErrorMessage(error)

          );

          // Do not automatically retry payment.
          // Refresh order state when the
          // server reports a conflict.

          if (
            error instanceof HttpErrorResponse &&
            error.status === 409
          ) {

            this.loadOrder();
          }
        }

      });
  }

  // ==========================================
  // VERIFY PAYMENT STATUS
  //
  // The backend webhook is the source
  // of truth for successful payment.
  //
  // Poll every 3 seconds, up to 10 times.
  // ==========================================

  verifyPaymentStatus(): void {

    if (
      !this.orderId() ||
      this.verifyingPayment() ||
      this.loading() ||
      !this.isPaymentPending()
    ) {

      return;
    }

    this.verifyingPayment.set(true);

    this.paymentError.set('');

    this.paymentMessage.set(
      'Waiting for payment confirmation...'
    );

    timer(0, 3000)
      .pipe(

        take(10),

        exhaustMap(() =>

          this.orderService
            .getOrderById(this.orderId())
            .pipe(

              catchError((error: unknown) => {

                if (
                  error instanceof HttpErrorResponse &&
                  [401, 403, 404].includes(error.status)
                ) {

                  this.paymentError.set(
                    this.getOrderErrorMessage(error)
                  );

                  // Stop polling on access errors.

                  throw error;
                }

                // Ignore temporary failures.
                // The next polling attempt can retry.

                return EMPTY;
              })
            )
        ),

        takeWhile(order =>

          order.status?.toLowerCase() ===
            'pendingpayment' &&

          order.paymentStatus?.toLowerCase() ===
            'pending',

          true
        ),

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.verifyingPayment.set(false);
        })
      )
      .subscribe({

        next: order => {

          this.order.set(order);

          this.updatePaymentState();
        },

        error: (error: unknown) => {

          this.paymentMessage.set('');

          this.paymentError.set(
            this.getOrderErrorMessage(error)
          );
        },

        complete: () => {

          if (
            !this.destroyRef.destroyed &&
            this.isPaymentPending()
          ) {

            this.paymentMessage.set(
              'Payment has not been confirmed yet. ' +
              'If you completed payment, please refresh ' +
              'your order status before attempting to pay again.'
            );
          }
        }

      });
  }

  // ==========================================
  // MANUALLY REFRESH ORDER STATUS
  // ==========================================

  refreshOrderStatus(): void {

    if (this.isBusy()) {

      return;
    }

    this.paymentError.set('');

    this.loadOrder();
  }

  // ==========================================
  // UPDATE PAYMENT STATE
  // ==========================================

  private updatePaymentState(): void {

    if (this.isRefunded()) {

      this.paymentMessage.set(
        'Your payment has been refunded.'
      );

      this.paymentCancelled.set(false);

      this.clearPendingOrder();

      return;
    }

    if (this.isPaid()) {

      this.paymentCancelled.set(false);

      this.paymentError.set('');

      this.paymentMessage.set(
        'Your payment has been confirmed successfully.'
      );

      this.clearPendingOrder();

      return;
    }

    if (this.isExpired()) {

      this.paymentMessage.set(
        'This payment session has expired. ' +
        'Please create a new order if you wish to purchase again.'
      );

      this.clearPendingOrder();

      return;
    }

    if (this.isCancelled()) {

      this.paymentMessage.set(
        'This order has been cancelled.'
      );

      this.clearPendingOrder();

      return;
    }
  }

  // ==========================================
  // LOAD GUEST TRACKING INFORMATION
  // ==========================================

  private loadGuestTrackingInfo(): void {

    this.guestTrackingInfo.set(null);

    if (
      !this.isGuest() ||
      !this.orderId()
    ) {

      return;
    }

    try {

      const storageKey =
        `${this.guestTrackingKey}:${this.orderId()}`;

      const storedValue =
        sessionStorage.getItem(storageKey);

      if (!storedValue) {

        return;
      }
 
const trackingInfo: GuestOrderTrackingInfo = JSON.parse(storedValue);
      if (
        trackingInfo.orderId !== this.orderId() ||

        typeof trackingInfo.orderNumber !== 'string' ||

        !trackingInfo.orderNumber ||

        typeof trackingInfo.trackingToken !== 'string' ||

        !/^[A-F0-9]{64}$/.test(
          trackingInfo.trackingToken
        )
      ) {

        return;
      }

      if (
        trackingInfo.trackingTokenExpiresAtUtc
      ) {

        const expiry =
          Date.parse(
            trackingInfo.trackingTokenExpiresAtUtc
          );

        if (
          !Number.isFinite(expiry) ||
          expiry <= Date.now()
        ) {

          sessionStorage.removeItem(
            storageKey
          );

          return;
        }
      }

      this.guestTrackingInfo.set(
        trackingInfo
      );

    } catch {

      // Storage may be unavailable.
      // The order can still be loaded
      // using the active guest session.
    }
  }

  // ==========================================
  // COPY GUEST TRACKING DETAILS
  // ==========================================

  async copyTrackingDetails(): Promise<void> {

    const trackingInfo =
      this.guestTrackingInfo();

    if (!trackingInfo) {

      return;
    }

    this.trackingCopied.set(false);

    const trackingText = [

      'ShopSphere Guest Order',

      `Order Number: ${trackingInfo.orderNumber}`,

      `Tracking Token: ${trackingInfo.trackingToken}`,

      trackingInfo.trackingTokenExpiresAtUtc

        ? `Expires: ${trackingInfo.trackingTokenExpiresAtUtc}`

        : ''

    ].filter(Boolean).join('\n');

    try {

      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard
      ) {

        throw new Error(
          'Clipboard is unavailable.'
        );
      }

      await navigator.clipboard.writeText(
        trackingText
      );

      this.trackingCopied.set(true);

    } catch {

      this.paymentError.set(
        'Unable to copy automatically. ' +
        'Please copy your order number and tracking token manually.'
      );
    }
  }

  // ==========================================
  // CLEAR PENDING ORDER REFERENCE
  // ==========================================

  private clearPendingOrder(): void {

    try {

      const pendingOrderId =
        sessionStorage.getItem(
          this.pendingOrderKey
        );

      if (
        pendingOrderId === this.orderId()
      ) {

        sessionStorage.removeItem(
          this.pendingOrderKey
        );
      }

    } catch {

      // Storage may be unavailable.
    }
  }

  // ==========================================
  // NAVIGATE TO ORDER HISTORY
  // ==========================================

  goToOrders(): void {

    if (this.isGuest()) {

      void this.router.navigate([
        '/guest/orders'
      ]);

      return;
    }

    if (this.isRegisteredUser()) {

      void this.router.navigate([
        '/orders'
      ]);

      return;
    }

    this.goToGuestTracking();
  }

  // ==========================================
  // NAVIGATE TO ORDER DETAILS
  // ==========================================

  viewOrderDetails(): void {

    if (!this.orderId()) {

      return;
    }

    if (this.isGuest()) {

      // Guest details are displayed
      // directly on this confirmation page.

      this.refreshOrderStatus();

      return;
    }

    if (this.isRegisteredUser()) {

      void this.router.navigate([

        '/orders',

        this.orderId()

      ]);

      return;
    }

    this.goToGuestTracking();
  }

  // ==========================================
  // NAVIGATE TO PUBLIC GUEST TRACKING
  // ==========================================

  goToGuestTracking(): void {

    // Never include the private tracking
    // token in URL query parameters.

    void this.router.navigate([
      '/guest/track-order'
    ]);
  }

  // ==========================================
  // CONTINUE SHOPPING
  // ==========================================

  continueShopping(): void {

    void this.router.navigate([
      '/products'
    ]);
  }

  // ==========================================
  // RESTORE CURRENT ACCOUNT
  // ==========================================

  signIn(): void {

    void this.router.navigate(

      ['/login'],

      {
        queryParams: {

          returnUrl:
            `/order-confirmation/${this.orderId()}`

        }
      }

    );
  }

  // ==========================================
  // ORDER ERROR HANDLING
  // ==========================================

  private getOrderErrorMessage(
    error: unknown
  ): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:

          return (
            'Unable to connect to the order server.'
          );

        case 400:

          return (
            'The order request is invalid.'
          );

        case 401:

          return (
            'Your session has expired. ' +
            'Please restore your guest session or sign in ' +
            'using the account that created this order.'
          );

        case 403:

          return (
            'You do not have permission to access this order.'
          );

        case 404:

          return (
            'The order could not be found ' +
            'or is not available to your account.'
          );

        case 429:

          return (
            'Too many requests. ' +
            'Please wait before refreshing your order.'
          );

        case 500:

        case 502:

        case 503:

        case 504:

          return (
            'The order service is temporarily unavailable.'
          );

        default:

          return (
            'Unable to load your order details.'
          );
      }
    }

    if (error instanceof Error) {

      return error.message;
    }

    return 'An unexpected order error occurred.';
  }
}
