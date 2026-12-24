
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import {
  CommonModule,
  CurrencyPipe,
  DatePipe
} from '@angular/common';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import { AdminOrdersService } from '../../services/admin-orders.service';
import { OrderResponse } from '../../../../core/models/order.model';

type AdminOrder = OrderResponse & {
  userId?: string | null;
  paidAtUtc?: string | null;
  stripeRefundId?: string | null;
  refundedAtUtc?: string | null;
  cancellationReason?: string | null;
  cancellationStartedAtUtc?: string | null;
};

@Component({
  selector: 'app-admin-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    RouterLink
  ],
  templateUrl: './admin-order-detail.html',
  styleUrl: './admin-order-detail.scss'
})
export class AdminOrderDetail implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly adminOrdersService = inject(AdminOrdersService);
  private readonly cdr = inject(ChangeDetectorRef);

  order: AdminOrder | null = null;

  loading = true;
  errorMessage = '';

  readonly orderStatuses = [
    'Payment Confirmed',
    'Processing',
    'Shipped',
    'Delivered'
  ];

  ngOnInit(): void {
    this.loadOrder();
  }

  loadOrder(): void {
    const orderId = this.route.snapshot.paramMap.get('id');

    if (!orderId) {
      this.errorMessage = 'Invalid order ID.';
      this.loading = false;
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.adminOrdersService.getOrderById(orderId).subscribe({
      next: (response: OrderResponse) => {
        this.order = response as AdminOrder;
        this.loading = false;
        this.cdr.detectChanges();

        console.log('Admin order loaded:', response);
      },

      error: (error) => {
        console.error('Admin order details API error:', error);

        this.errorMessage =
          error.status === 404
            ? 'Order not found.'
            : error.status === 401 || error.status === 403
              ? 'You are not authorized to view this order.'
              : 'Unable to load order details. Please try again.';

        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  retryLoadOrder(): void {
    this.loadOrder();
  }

  private normalizeStatus(
    status: string | null | undefined
  ): string {
    return (status ?? '')
      .replace(/[\s_-]/g, '')
      .toLowerCase();
  }

  isPaymentConfirmed(): boolean {
    return !!this.order &&
      this.normalizeStatus(this.order.paymentStatus) === 'paid';
  }

  isCancelled(): boolean {
    return !!this.order &&
      this.normalizeStatus(this.order.status) === 'cancelled';
  }

  isCancellationPending(): boolean {
    return !!this.order &&
      this.normalizeStatus(this.order.status) === 'cancellationpending';
  }

  getCurrentStatusIndex(): number {
    if (
      !this.order ||
      this.isCancelled() ||
      this.isCancellationPending() ||
      !this.isPaymentConfirmed()
    ) {
      return -1;
    }

    switch (this.normalizeStatus(this.order.status)) {
      case 'processing':
        return 1;

      case 'shipped':
        return 2;

      case 'delivered':
        return 3;

      default:
        return -1;
    }
  }

  isStatusCompleted(index: number): boolean {
    if (index === 0) {
      return this.isPaymentConfirmed();
    }

    return this.isPaymentConfirmed() &&
      index < this.getCurrentStatusIndex();
  }

  isStatusCurrent(index: number): boolean {
    return this.isPaymentConfirmed() &&
      index === this.getCurrentStatusIndex();
  }

  getStatusClass(
    status: string | null | undefined
  ): string {
    return this.normalizeStatus(status);
  }
}
