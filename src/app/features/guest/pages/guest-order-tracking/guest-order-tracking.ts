
import {
  Component,
  DestroyRef,
  inject,
  signal,
  computed
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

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

import {
  finalize,
  timeout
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

import type {
  GuestOrderTrackingRequest,
  GuestOrderTrackingResponse
} from '../../../checkout/models/order.model';

interface OrderTrackingStep {

  label: string;

  description: string;

  completed: boolean;

  active: boolean;
}

@Component({
  selector: 'app-guest-order-tracking',

  standalone: true,

  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink
  ],

  templateUrl: './guest-order-tracking.html',

  styleUrl: './guest-order-tracking.scss'
})
export class GuestOrderTracking {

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

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly loading =
    signal<boolean>(false);

  readonly searched =
    signal<boolean>(false);

  readonly errorMessage =
    signal<string>('');

  readonly successMessage =
    signal<string>('');

  readonly showTrackingToken =
    signal<boolean>(false);

  readonly trackedOrder =
    signal<GuestOrderTrackingResponse | null>(
      null
    );

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  readonly isGuest =
    this.authService.isGuest;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly isAuthenticated =
    this.authService.isAuthenticated;

  // ==========================================
  // TRACKING FORM
  // ==========================================

  readonly trackingForm =
    this.fb.nonNullable.group({

      orderNumber: [

        '',

        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ],

      trackingToken: [

        '',

        [
          Validators.required,

          Validators.pattern(
            /^[A-Fa-f0-9]{64}$/
          )
        ]
      ]

    });

  get controls() {

    return this.trackingForm.controls;
  }

  // ==========================================
  // ORDER STATUS
  // ==========================================

  readonly orderStatus = computed(() =>

    this.trackedOrder()
      ?.status
      ?.trim()
      .toLowerCase() || ''
  );

  readonly paymentStatus = computed(() =>

    this.trackedOrder()
      ?.paymentStatus
      ?.trim()
      .toLowerCase() || ''
  );

  readonly isPendingPayment = computed(() =>

    this.orderStatus() === 'pendingpayment' &&

    this.paymentStatus() === 'pending'
  );

  readonly isPaid = computed(() =>

    this.paymentStatus() === 'paid'
  );

  readonly isProcessing = computed(() =>

    this.orderStatus() === 'processing'
  );

  readonly isShipped = computed(() =>

    this.orderStatus() === 'shipped'
  );

  readonly isDelivered = computed(() =>

    this.orderStatus() === 'delivered'
  );

  readonly isCancelled = computed(() =>

    this.orderStatus() === 'cancelled'
  );

  readonly isCancellationPending = computed(() =>

    this.orderStatus() === 'cancellationpending'
  );

  readonly isRefunded = computed(() =>

    this.paymentStatus() === 'refunded'
  );

  readonly isExpired = computed(() =>

    this.paymentStatus() === 'expired'
  );

  readonly isPaymentFailed = computed(() =>

    this.paymentStatus() === 'failed' ||

    this.paymentStatus() === 'cancelled'
  );

  readonly hasOrder = computed(() =>

    this.trackedOrder() !== null
  );

  // ==========================================
  // ORDER QUANTITY
  // ==========================================

  readonly totalQuantity = computed(() =>

    (this.trackedOrder()?.items || [])

      .reduce(

        (total, item) =>

          total + item.quantity,

        0
      )
  );

  // ==========================================
  // ORDER STATUS LABEL
  // ==========================================

  readonly orderStatusLabel = computed(() => {

    switch (this.orderStatus()) {

      case 'pendingpayment':

        return 'Pending Payment';

      case 'processing':

        return 'Processing';

      case 'shipped':

        return 'Shipped';

      case 'delivered':

        return 'Delivered';

      case 'cancellationpending':

        return 'Cancellation Pending';

      case 'cancelled':

        return 'Cancelled';

      default:

        return (

          this.trackedOrder()?.status ||

          'Unknown'
        );
    }
  });

  // ==========================================
  // PAYMENT STATUS LABEL
  // ==========================================

  readonly paymentStatusLabel = computed(() => {

    switch (this.paymentStatus()) {

      case 'pending':

        return 'Awaiting Payment';

      case 'paid':

        return 'Paid';

      case 'refunded':

        return 'Refunded';

      case 'expired':

        return 'Expired';

      case 'failed':

        return 'Payment Failed';

      case 'cancelled':

        return 'Payment Cancelled';

      default:

        return (

          this.trackedOrder()?.paymentStatus ||

          'Unknown'
        );
    }
  });

  // ==========================================
  // ORDER STATUS CSS CLASS
  // ==========================================

  readonly orderStatusClass = computed(() => {

    switch (this.orderStatus()) {

      case 'pendingpayment':

        return 'status-pending';

      case 'processing':

        return 'status-processing';

      case 'shipped':

        return 'status-shipped';

      case 'delivered':

        return 'status-delivered';

      case 'cancellationpending':

        return 'status-pending';

      case 'cancelled':

        return 'status-cancelled';

      default:

        return 'status-default';
    }
  });

  // ==========================================
  // PAYMENT STATUS CSS CLASS
  // ==========================================

  readonly paymentStatusClass = computed(() => {

    switch (this.paymentStatus()) {

      case 'pending':

        return 'payment-pending';

      case 'paid':

        return 'payment-paid';

      case 'refunded':

        return 'payment-refunded';

      case 'expired':

        return 'payment-expired';

      case 'failed':

      case 'cancelled':

        return 'payment-failed';

      default:

        return 'payment-default';
    }
  });

  // ==========================================
  // ORDER TRACKING TIMELINE
  // ==========================================

  readonly showTimeline = computed(() =>

    this.hasOrder() &&

    !this.isCancelled() &&

    !this.isCancellationPending() &&

    !this.isRefunded() &&

    !this.isExpired() &&

    !this.isPaymentFailed()
  );

  readonly trackingSteps =
    computed<OrderTrackingStep[]>(() => {

      if (!this.showTimeline()) {

        return [];
      }

      const paid =
        this.isPaid();

      const processing =
        this.isProcessing();

      const shipped =
        this.isShipped();

      const delivered =
        this.isDelivered();

      return [

        {
          label: 'Order Created',

          description:
            'Your order has been received.',

          completed: true,

          active: false
        },

        {
          label: 'Payment Confirmed',

          description: paid

            ? 'Your payment has been confirmed.'

            : 'Waiting for payment confirmation.',

          completed: paid,

          active: this.isPendingPayment()
        },

        {
          label: 'Processing',

          description:
            'Your order is being prepared.',

          completed:

            paid &&
            (shipped || delivered),

          active:

            paid &&
            processing
        },

        {
          label: 'Shipped',

          description:
            'Your order has been dispatched.',

          completed:

            paid &&
            delivered,

          active:

            paid &&
            shipped
        },

        {
          label: 'Delivered',

          description:
            'Your order has been delivered.',

          completed:

            paid &&
            delivered,

          active: false
        }

      ];
    });

  // ==========================================
  // CURRENT ORDER MESSAGE
  // ==========================================

  readonly orderMessage = computed(() => {

    if (!this.hasOrder()) {

      return '';
    }

    if (this.isRefunded()) {

      return (

        'Your order payment has been refunded. ' +

        'Contact ShopSphere support if you have ' +

        'questions about your refund.'
      );
    }

    if (this.isExpired()) {

      return (

        'The payment session for this order ' +

        'has expired. Please create a new order ' +

        'to continue shopping.'
      );
    }

    if (this.isCancelled()) {

      return (

        'This order has been cancelled and ' +

        'is no longer available for processing.'
      );
    }

    if (this.isCancellationPending()) {

      return (

        'Your order cancellation is currently ' +

        'being processed.'
      );
    }

    if (this.isPaymentFailed()) {

      return (

        'Payment was not completed. ' +

        'Contact support if you need assistance.'
      );
    }

    if (this.isDelivered()) {

      return (

        'Your order is marked as delivered. ' +

        'Thank you for shopping with ShopSphere!'
      );
    }

    if (this.isShipped()) {

      return (

        'Your order has been shipped ' +

        'and is on its way.'
      );
    }

    if (this.isProcessing()) {

      return (

        'Your order is being prepared ' +

        'for shipment.'
      );
    }

    if (this.isPendingPayment()) {

      return (

        'Your order has been created but ' +

        'payment has not been completed.'
      );
    }

    if (this.isPaid()) {

      return (

        'Your payment has been confirmed.'
      );
    }

    return (

      'Your current order information ' +

      'is displayed below.'
    );
  });

  // ==========================================
  // TRACK GUEST ORDER
  //
  // POST /api/orders/guest/track
  // ==========================================

  trackOrder(): void {

    if (this.loading()) {

      return;
    }

    this.errorMessage.set('');

    this.successMessage.set('');

    this.trackedOrder.set(null);

    this.searched.set(false);

    // Normalize form values.

    const rawValue =
      this.trackingForm.getRawValue();

    const orderNumber =
      rawValue.orderNumber
        .trim()
        .toUpperCase();

    const trackingToken =
      rawValue.trackingToken
        .trim()
        .toUpperCase();

    this.trackingForm.patchValue({

      orderNumber,

      trackingToken

    });

    // Validate the normalized form.

    if (this.trackingForm.invalid) {

      this.trackingForm.markAllAsTouched();

      this.errorMessage.set(

        'Please enter a valid order number ' +

        'and private tracking token.'
      );

      return;
    }

    const request: GuestOrderTrackingRequest = {

      orderNumber,

      trackingToken
    };

    this.loading.set(true);

    this.searched.set(true);

    this.showTrackingToken.set(false);

    this.trackingForm.disable({
      emitEvent: false
    });

    this.orderService

      .trackGuestOrder(request)

      .pipe(

        timeout(30000),

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.loading.set(false);

          this.trackingForm.enable({
            emitEvent: false
          });
        })
      )

      .subscribe({

        next: response => {

          if (
            !this.isValidTrackingResponse(
              response,
              orderNumber
            )
          ) {

            this.trackedOrder.set(null);

            this.errorMessage.set(

              'The server returned an invalid ' +

              'order tracking response.'
            );

            return;
          }

          this.trackedOrder.set(response);

          this.successMessage.set(

            'Your order was found successfully.'
          );
        },

        error: (error: unknown) => {

          this.trackedOrder.set(null);

          this.errorMessage.set(

            this.getErrorMessage(error)
          );
        }

      });
  }

  // ==========================================
  // REFRESH TRACKING INFORMATION
  // ==========================================

  refreshTracking(): void {

    if (this.loading()) {

      return;
    }

    this.trackOrder();
  }

  // ==========================================
  // CLEAR TRACKING FORM AND RESULTS
  // ==========================================

  resetTracking(): void {

    if (this.loading()) {

      return;
    }

    this.trackingForm.reset({

      orderNumber: '',

      trackingToken: ''

    });

    this.trackingForm.markAsPristine();

    this.trackingForm.markAsUntouched();

    this.trackedOrder.set(null);

    this.errorMessage.set('');

    this.successMessage.set('');

    this.searched.set(false);

    this.showTrackingToken.set(false);
  }

  // ==========================================
  // TRACK ANOTHER ORDER
  // ==========================================

  trackAnotherOrder(): void {

    this.resetTracking();
  }

  // ==========================================
  // SHOW OR HIDE PRIVATE TOKEN
  // ==========================================

  toggleTrackingToken(): void {

    if (this.loading()) {

      return;
    }

    this.showTrackingToken.update(

      value => !value
    );
  }

  // ==========================================
  // COPY PUBLIC ORDER NUMBER
  //
  // Never automatically copy the
  // private tracking token.
  // ==========================================

  async copyOrderNumber(): Promise<void> {

    const orderNumber =
      this.trackedOrder()?.orderNumber;

    if (!orderNumber) {

      return;
    }

    try {

      await navigator.clipboard.writeText(
        orderNumber
      );

      this.successMessage.set(

        'Order number copied successfully.'
      );

    } catch {

      this.errorMessage.set(

        'Unable to copy the order number. ' +

        'Please copy it manually.'
      );
    }
  }

  // ==========================================
  // GUEST ORDER HISTORY
  // ==========================================

  goToGuestOrders(): void {

    if (!this.isGuest()) {

      return;
    }

    void this.router.navigate([
      '/guest/orders'
    ]);
  }

  // ==========================================
  // REGISTERED ORDER HISTORY
  // ==========================================

  goToMyOrders(): void {

    if (!this.isRegisteredUser()) {

      return;
    }

    void this.router.navigate([
      '/orders'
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
  // CREATE ACCOUNT
  // ==========================================

  createAccount(): void {

    void this.router.navigate([
      '/register'
    ]);
  }

  // ==========================================
  // SIGN IN
  // ==========================================

  signIn(): void {

    void this.router.navigate(

      ['/login'],

      {
        queryParams: {

          returnUrl: '/guest/track-order'
        }
      }
    );
  }

  // ==========================================
  // CONTACT SUPPORT
  // ==========================================

  contactSupport(): void {

    void this.router.navigate([
      '/contact-us'
    ]);
  }

  // ==========================================
  // VALIDATE TRACKING RESPONSE
  // ==========================================

  private isValidTrackingResponse(

    response: GuestOrderTrackingResponse,

    requestedOrderNumber: string

  ): boolean {

    if (!response) {

      return false;
    }

    if (
      typeof response.orderNumber !== 'string' ||

      response.orderNumber
        .trim()
        .toUpperCase() !== requestedOrderNumber
    ) {

      return false;
    }

    if (
      response.accountType !== 'Guest' ||

      response.isGuestOrder !== true
    ) {

      return false;
    }

    if (
      typeof response.status !== 'string' ||

      typeof response.paymentStatus !== 'string'
    ) {

      return false;
    }

    if (!Array.isArray(response.items)) {

      return false;
    }

    const amounts = [

      response.subtotal,

      response.shippingCost,

      response.tax,

      response.total
    ];

    if (
      amounts.some(amount =>

        typeof amount !== 'number' ||

        !Number.isFinite(amount) ||

        amount < 0
      )
    ) {

      return false;
    }

    return true;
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

            'Unable to connect to ShopSphere. ' +

            'Please check your internet connection.'
          );

        case 400:

          return (

            'Please enter a valid order number ' +

            'and tracking token.'
          );

        case 401:

        case 403:

        case 404:

        case 410:

          // Use the same message to avoid
          // revealing whether an order exists.

          return (

            'Unable to find the order using ' +

            'the supplied tracking details. ' +

            'Please verify your order number ' +

            'and private tracking token.'
          );

        case 429:

          return (

            'Too many tracking attempts. ' +

            'Please wait before trying again.'
          );

        case 500:

        case 502:

        case 503:

        case 504:

          return (

            'The order tracking service is ' +

            'temporarily unavailable. ' +

            'Please try again later.'
          );

        default:

          return (

            'Unable to retrieve your order. ' +

            'Please try again.'
          );
      }
    }

    if (
      error instanceof Error &&

      error.name === 'TimeoutError'
    ) {

      return (

        'The server is taking too long ' +

        'to respond. Please try again.'
      );
    }

    return (

      'An unexpected error occurred ' +

      'while tracking your order.'
    );
  }
}
