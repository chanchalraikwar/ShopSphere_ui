
import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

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
  OrderResponse
} from '../../../checkout/models/order.model';

@Component({
  selector: 'app-guest-order-history',

  standalone: true,

  imports: [
    CommonModule,
    RouterLink
  ],

  templateUrl: './guest-order-history.html',

  styleUrl: './guest-order-history.scss'
})
export class GuestOrderHistory implements OnInit {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly authService =
    inject(AuthService);

  private readonly orderService =
    inject(OrderService);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly orders =
    signal<OrderResponse[]>([]);

  readonly loading =
    signal<boolean>(false);

  readonly errorMessage =
    signal<string>('');

  readonly successMessage =
    signal<string>('');

  readonly sessionExpired =
    signal<boolean>(false);

  // ==========================================
  // PAGINATION
  // ==========================================

  readonly page =
    signal<number>(1);

  readonly pageSize =
    signal<number>(10);

  readonly totalCount =
    signal<number>(0);

  readonly totalPages =
    signal<number>(0);

  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  readonly isGuest =
    this.authService.isGuest;

  readonly currentUser =
    this.authService.currentUser;

  readonly isRegisteredUser =
    this.authService.isRegisteredUser;

  readonly isBusy = computed(() =>

    this.loading() ||

    this.authService.isRestoring() ||

    this.authService.isLoading() ||

    this.authService.isLoggingOut()
  );

  // ==========================================
  // ORDER SUMMARY
  //
  // These statistics apply to the
  // currently loaded page.
  // ==========================================

  readonly pendingOrderCount = computed(() =>

    this.orders().filter(order =>

      this.isPendingPayment(order)

    ).length
  );

  readonly paidOrderCount = computed(() =>

    this.orders().filter(order =>

      this.isPaid(order)

    ).length
  );

  readonly deliveredOrderCount = computed(() =>

    this.orders().filter(order =>

      order.status?.toLowerCase() === 'delivered'

    ).length
  );

  readonly cancelledOrderCount = computed(() =>

    this.orders().filter(order =>

      order.status?.toLowerCase() === 'cancelled'

    ).length
  );

  readonly pagePaidTotal = computed(() =>

    this.orders()

      .filter(order => this.isPaid(order))

      .reduce(

        (total, order) => total + order.total,

        0
      )
  );

  readonly hasOrders = computed(() =>

    this.orders().length > 0
  );

  // ==========================================
  // PAGINATION STATE
  // ==========================================

  readonly hasPreviousPage = computed(() =>

    this.page() > 1
  );

  readonly hasNextPage = computed(() =>

    this.page() < this.totalPages()
  );

  readonly firstItem = computed(() => {

    if (!this.hasOrders()) {

      return 0;
    }

    return (

      (this.page() - 1) *

      this.pageSize()

    ) + 1;
  });

  readonly lastItem = computed(() => {

    if (!this.hasOrders()) {

      return 0;
    }

    return Math.min(

      this.firstItem() +

      this.orders().length - 1,

      this.totalCount()
    );
  });

  readonly pageNumbers = computed(() => {

    const total =
      this.totalPages();

    const current =
      this.page();

    if (total <= 0) {

      return [];
    }

    const start =
      Math.max(

        1,

        Math.min(current - 2, total - 4)
      );

    const end =
      Math.min(total, start + 4);

    return Array.from(

      {
        length: end - start + 1
      },

      (_, index) => start + index
    );
  });

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    if (this.isRegisteredUser()) {

      void this.router.navigate([
        '/orders'
      ]);

      return;
    }

    if (this.isGuest()) {

      this.loadOrders();

      return;
    }

    this.restoreSession();
  }

  // ==========================================
  // RESTORE EXISTING GUEST SESSION
  //
  // Never create a new guest session
  // to retrieve existing guest orders.
  // ==========================================

  restoreSession(): void {

    if (this.isBusy()) {

      return;
    }

    this.errorMessage.set('');

    this.successMessage.set('');

    this.sessionExpired.set(false);

    if (this.isGuest()) {

      this.loadOrders();

      return;
    }

    if (
      !this.authService.hasStoredGuestSession()
    ) {

      this.handleExpiredSession();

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

        next: restored => {

          if (
            restored &&
            this.isGuest()
          ) {

            this.sessionExpired.set(false);

            this.loadOrders();

            return;
          }

          this.handleExpiredSession();
        },

        error: () => {

          this.handleExpiredSession();
        }

      });
  }

  // ==========================================
  // LOAD GUEST ORDERS
  //
  // GET /api/orders/guest/my-orders
  // ==========================================

  loadOrders(): void {

    if (this.loading()) {

      return;
    }

    if (!this.isGuest()) {

      this.handleExpiredSession();

      return;
    }

    this.loading.set(true);

    this.errorMessage.set('');

    this.successMessage.set('');

    this.sessionExpired.set(false);

    // Capture the current account identity.

    const guestUserId =
      this.currentUser()?.userId;

    const requestedPage =
      this.page();

    const requestedPageSize =
      this.pageSize();

    this.orderService

      .getGuestOrders(

        requestedPage,

        requestedPageSize
      )

      .pipe(

        timeout(30000),

        takeUntilDestroyed(
          this.destroyRef
        ),

        finalize(() => {

          this.loading.set(false);
        })
      )

      .subscribe({

        next: response => {

          // Prevent displaying orders after
          // switching to a different account.

          if (
            !this.isGuest() ||

            this.currentUser()?.userId !==
              guestUserId
          ) {

            this.clearOrders();

            this.handleExpiredSession();

            return;
          }

          if (
            !response ||

            !Array.isArray(response.items)
          ) {

            this.clearOrders();

            this.errorMessage.set(
              'The server returned an invalid order response.'
            );

            return;
          }

          // The backend is responsible for
          // validating ownership.
          //
          // This additional check prevents
          // displaying unexpected account types.

          const guestOrders =
            response.items.filter(order =>

              order.accountType === 'Guest' &&

              order.isGuestOrder === true
            );

          this.orders.set(
            guestOrders
          );

          this.totalCount.set(

            Math.max(
              0,
              response.totalCount
            )
          );

          this.totalPages.set(

            Math.max(
              0,
              response.totalPages
            )
          );

          this.page.set(

            Math.max(
              1,
              response.page
            )
          );

          this.pageSize.set(

            Math.max(
              1,
              response.pageSize
            )
          );
        },

        error: (error: unknown) => {

          this.clearOrders();

          if (
            error instanceof HttpErrorResponse &&

            error.status === 401
          ) {

            this.handleExpiredSession();

            return;
          }

          this.errorMessage.set(

            this.getErrorMessage(error)
          );
        }

      });
  }

  // ==========================================
  // REFRESH ORDERS
  // ==========================================

  refreshOrders(): void {

    if (this.isBusy()) {

      return;
    }

    if (!this.isGuest()) {

      this.restoreSession();

      return;
    }

    this.loadOrders();
  }

  // ==========================================
  // PAGINATION ACTIONS
  // ==========================================

  goToPage(pageNumber: number): void {

    if (
      this.isBusy() ||

      !Number.isInteger(pageNumber) ||

      pageNumber < 1 ||

      pageNumber > this.totalPages() ||

      pageNumber === this.page()
    ) {

      return;
    }

    this.page.set(pageNumber);

    this.loadOrders();
  }

  previousPage(): void {

    if (!this.hasPreviousPage()) {

      return;
    }

    this.goToPage(

      this.page() - 1
    );
  }

  nextPage(): void {

    if (!this.hasNextPage()) {

      return;
    }

    this.goToPage(

      this.page() + 1
    );
  }

  changePageSize(value: number | string): void {

    if (this.isBusy()) {

      return;
    }

    const normalizedValue =
      Number(value);

    if (
      ![5, 10, 20, 50].includes(
        normalizedValue
      )
    ) {

      return;
    }

    if (
      normalizedValue === this.pageSize()
    ) {

      return;
    }

    this.pageSize.set(
      normalizedValue
    );

    this.page.set(1);

    this.loadOrders();
  }

  // ==========================================
  // ORDER STATUS HELPERS
  // ==========================================

  isPendingPayment(
    order: OrderResponse
  ): boolean {

    return (

      order.status?.toLowerCase() ===
        'pendingpayment' &&

      order.paymentStatus?.toLowerCase() ===
        'pending'
    );
  }

  isPaid(
    order: OrderResponse
  ): boolean {

    return (

      order.paymentStatus?.toLowerCase() ===
        'paid'
    );
  }

  isRefunded(
    order: OrderResponse
  ): boolean {

    return (

      order.paymentStatus?.toLowerCase() ===
        'refunded'
    );
  }

  isCancelled(
    order: OrderResponse
  ): boolean {

    return (

      order.status?.toLowerCase() ===
        'cancelled'
    );
  }

  isExpired(
    order: OrderResponse
  ): boolean {

    return (

      order.paymentStatus?.toLowerCase() ===
        'expired'
    );
  }

  // ==========================================
  // PAYMENT AVAILABILITY
  // ==========================================

  canPay(
    order: OrderResponse
  ): boolean {

    return (

      this.isGuest() &&

      !this.isBusy() &&

      order.accountType === 'Guest' &&

      order.isGuestOrder === true &&

      this.isPendingPayment(order) &&

      !this.isCancelled(order) &&

      !this.isExpired(order) &&

      !this.isRefunded(order) &&

      !order.cancellationStartedAtUtc
    );
  }

  // ==========================================
  // ORDER NUMBER
  // ==========================================

  getOrderNumber(
    order: OrderResponse
  ): string {

    return (

      order.orderNumber ||

      order.id
    );
  }

  // ==========================================
  // ORDER STATUS LABEL
  // ==========================================

  getOrderStatusLabel(
    status: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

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

        return status || 'Unknown';
    }
  }

  // ==========================================
  // ORDER STATUS CSS CLASS
  // ==========================================

  getOrderStatusClass(
    status: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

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
  }

  // ==========================================
  // PAYMENT STATUS LABEL
  // ==========================================

  getPaymentStatusLabel(
    status: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

      case 'pending':

        return 'Awaiting Payment';

      case 'paid':

        return 'Paid';

      case 'refunded':

        return 'Refunded';

      case 'expired':

        return 'Expired';

      case 'failed':

        return 'Failed';

      case 'cancelled':

        return 'Cancelled';

      default:

        return status || 'Unknown';
    }
  }

  // ==========================================
  // PAYMENT STATUS CSS CLASS
  // ==========================================

  getPaymentStatusClass(
    status: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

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
  }

  // ==========================================
  // GET TOTAL PRODUCT QUANTITY
  // ==========================================

  getTotalQuantity(
    order: OrderResponse
  ): number {

    return (

      order.items || []

    ).reduce(

      (total, item) =>

        total + item.quantity,

      0
    );
  }

  // ==========================================
  // VIEW GUEST ORDER DETAILS
  //
  // Reuse the order confirmation page.
  // ==========================================

  viewOrderDetails(
    order: OrderResponse
  ): void {

    if (
      this.isBusy() ||

      !this.isGuest() ||

      order.accountType !== 'Guest' ||

      !this.isValidOrderId(order.id)
    ) {

      return;
    }

    void this.router.navigate([

      '/order-confirmation',

      order.id
    ]);
  }

  // ==========================================
  // COMPLETE PENDING PAYMENT
  // ==========================================

  completePayment(
    order: OrderResponse
  ): void {

    if (!this.canPay(order)) {

      return;
    }

    this.viewOrderDetails(order);
  }

  // ==========================================
  // PUBLIC GUEST ORDER TRACKING
  // ==========================================

  goToTracking(): void {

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
  // CREATE REGISTERED ACCOUNT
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

          returnUrl: '/guest/orders'
        }
      }
    );
  }

  // ==========================================
  // HANDLE EXPIRED GUEST SESSION
  // ==========================================

  private handleExpiredSession(): void {

    this.clearOrders();

    this.sessionExpired.set(true);

    this.errorMessage.set(

      'Your guest session is no longer available. ' +

      'You can try restoring your session or use ' +

      'your saved order number and tracking token ' +

      'to track an existing order.'
    );
  }

  // ==========================================
  // CLEAR ORDER DATA
  // ==========================================

  private clearOrders(): void {

    this.orders.set([]);

    this.totalCount.set(0);

    this.totalPages.set(0);

    this.page.set(1);
  }

  // ==========================================
  // ORDER ID VALIDATION
  // ==========================================

  private isValidOrderId(
    orderId: string
  ): boolean {

    return /^[a-fA-F0-9]{24}$/.test(
      orderId || ''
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

            'Unable to connect to ShopSphere. ' +

            'Please check your internet connection.'
          );

        case 400:

          return 'The order history request is invalid.';

        case 401:

          return 'Your guest session has expired.';

        case 403:

          return (

            'You do not have permission ' +

            'to access guest order history.'
          );

        case 404:

          return 'Guest order history is unavailable.';

        case 429:

          return (

            'Too many requests. ' +

            'Please wait before trying again.'
          );

        case 500:

        case 502:

        case 503:

        case 504:

          return (

            'The order service is temporarily unavailable. ' +

            'Please try again later.'
          );

        default:

          return 'Unable to load your guest orders.';
      }
    }

    if (
      error instanceof Error &&

      error.name === 'TimeoutError'
    ) {

      return (

        'The server is taking too long to respond. ' +

        'Please try refreshing your orders.'
      );
    }

    if (error instanceof Error) {

      return error.message;
    }

    return 'An unexpected error occurred.';
  }
}
