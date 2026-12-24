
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

import { OrderService } from '../../../../core/services/order.service';
import { OrderResponse } from '../../../../core/models/order.model';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    RouterLink
  ],
  templateUrl: './order-detail.html',
  styleUrl: './order-detail.scss'
})
export class OrderDetail implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly orderService = inject(OrderService);
  private readonly cdr = inject(ChangeDetectorRef);

  order: OrderResponse | null = null;

  loading = true;
  errorMessage = '';

  readonly orderStatuses = [
    'Payment Confirmed',
    'Processing',
    'Shipped',
    'Delivered'
  ];

  ngOnInit(): void {
    console.log('Order Detail component initialized');
    this.retryLoadOrder();
  }

  retryLoadOrder(): void {
    const orderId = this.route.snapshot.paramMap.get('id');

    if (!orderId) {
      this.errorMessage = 'Invalid order ID.';
      this.loading = false;
      this.cdr.detectChanges();
      return;
    }

    this.loadOrder(orderId);
  }

  loadOrder(orderId: string): void {
    this.loading = true;
    this.errorMessage = '';

    this.cdr.detectChanges();

    this.orderService.getOrderById(orderId).subscribe({

      next: (response: OrderResponse) => {
        this.order = response;
        this.loading = false;

        console.log('Order loaded successfully:', response);

        this.cdr.detectChanges();
      },

      error: (error) => {
        console.error('Order details API error:', error);

        this.errorMessage =
          error.status === 404
            ? 'Order not found.'
            : 'Unable to load order details. Please try again.';

        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private normalizeStatus(status: string | null | undefined): string {
    return (status ?? '')
      .replace(/[\s_-]/g, '')
      .toLowerCase();
  }

  isPaymentConfirmed(): boolean {
    return !!this.order &&
      this.normalizeStatus(this.order.paymentStatus) === 'paid';
  }

  getCurrentStatusIndex(): number {

    if (!this.order || this.isCancelled()) {
      return -1;
    }

    const status = this.normalizeStatus(this.order.status);

    switch (status) {

      case 'processing':
        return this.isPaymentConfirmed() ? 1 : 0;

      case 'shipped':
        return this.isPaymentConfirmed() ? 2 : 0;

      case 'delivered':
        return this.isPaymentConfirmed() ? 3 : 0;

      case 'pendingpayment':
      case 'pending':
        return this.isPaymentConfirmed() ? 0 : -1;

      default:
        return this.isPaymentConfirmed() ? 0 : -1;
    }
  }

  isStatusCompleted(index: number): boolean {

    if (index === 0) {
      return this.isPaymentConfirmed();
    }

    return index < this.getCurrentStatusIndex();
  }

  isStatusCurrent(index: number): boolean {

    if (index === 0) {
      return !this.isPaymentConfirmed() && !this.isCancelled();
    }

    return index === this.getCurrentStatusIndex();
  }

  getStatusClass(status: string): string {
    return this.normalizeStatus(status);
  }

  isCancelled(): boolean {
    return !!this.order &&
      this.normalizeStatus(this.order.status) === 'cancelled';
  }
}
