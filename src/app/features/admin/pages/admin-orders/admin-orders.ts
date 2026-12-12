
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminOrdersService } from '../../services/admin-orders.service';
import { OrderResponse } from '../../../../core/models/order.model';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './admin-orders.html',
  styleUrl: './admin-orders.scss'
})
export class AdminOrders implements OnInit {
  private readonly ordersService = inject(AdminOrdersService);
  private readonly cdr = inject(ChangeDetectorRef);

  orders: OrderResponse[] = [];

  searchTerm = '';
  loading = false;
  errorMessage = '';
  successMessage = '';

  busyOrderId: string | null = null;

  page = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading = true;
    this.errorMessage = '';

    const request = this.searchTerm.trim()
      ? this.ordersService.searchOrders(
          this.searchTerm.trim(),
          this.page,
          this.pageSize
        )
      : this.ordersService.getAllOrders(this.page, this.pageSize);

    request.subscribe({
      next: (response) => {
        this.orders = response.items ?? [];
        this.page = response.page;
        this.pageSize = response.pageSize;
        this.totalCount = response.totalCount;
        this.totalPages = response.totalPages;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Admin orders loading failed:', error);

        this.errorMessage =
          error.status === 401 || error.status === 403
            ? 'You are not authorized to view admin orders.'
            : 'Unable to load orders. Please try again.';

        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  search(): void {
    this.page = 1;
    this.successMessage = '';
    this.loadOrders();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.page = 1;
    this.successMessage = '';
    this.loadOrders();
  }

  previousPage(): void {
    if (this.page > 1 && !this.loading) {
      this.page--;
      this.loadOrders();
    }
  }

  nextPage(): void {
    if (this.page < this.totalPages && !this.loading) {
      this.page++;
      this.loadOrders();
    }
  }

  getStatusClass(status: string): string {
    return (status ?? '').toLowerCase().replace(/[\s_-]/g, '-');
  }

  canCancelWithoutRefund(order: OrderResponse): boolean {
    return this.normalize(order.status) === 'pendingpayment' &&
      this.normalize(order.paymentStatus) === 'pending';
  }

  canCancelAndRefund(order: OrderResponse): boolean {
    return this.normalize(order.status) === 'processing' &&
      this.normalize(order.paymentStatus) === 'paid';
  }

  canMarkAsShipped(order: OrderResponse): boolean {
    return this.normalize(order.status) === 'processing' &&
      this.normalize(order.paymentStatus) === 'paid';
  }

  canMarkAsDelivered(order: OrderResponse): boolean {
    return this.normalize(order.status) === 'shipped' &&
      this.normalize(order.paymentStatus) === 'paid';
  }

  isCancellationPending(order: OrderResponse): boolean {
    return this.normalize(order.status) === 'cancellationpending';
  }

  isOrderBusy(order: OrderResponse): boolean {
    return this.busyOrderId === order.id;
  }

  cancelUnpaidOrder(order: OrderResponse): void {
    const confirmed = window.confirm(
      `Cancel order #${order.id}?\n\n` +
      'This order has not been paid. It will be cancelled without a refund.'
    );

    if (!confirmed) {
      return;
    }

    const reason = window.prompt(
      'Enter a cancellation reason (optional):',
      'Cancelled by administrator'
    );

    if (reason === null) {
      return;
    }

    this.cancelOrder(order, reason.trim());
  }

  cancelPaidOrder(order: OrderResponse): void {
    const confirmed = window.confirm(
      `Cancel order #${order.id} and issue a FULL refund of ` +
      `${order.total.toFixed(2)} CAD?\n\n` +
      'The backend will request the refund through Stripe. ' +
      'Do not repeat this action if the refund is still processing.'
    );

    if (!confirmed) {
      return;
    }

    const reason = window.prompt(
      'Enter a cancellation/refund reason (optional):',
      'Cancelled by administrator'
    );

    if (reason === null) {
      return;
    }

    this.cancelOrder(order, reason.trim());
  }

  private cancelOrder(order: OrderResponse, reason: string): void {
    if (this.busyOrderId) {
      return;
    }

    this.busyOrderId = order.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.ordersService.cancelOrder(order.id, reason).subscribe({
      next: (updatedOrder) => {
        this.successMessage =
          this.normalize(updatedOrder.status) === 'cancellationpending'
            ? `Cancellation/refund is pending for order #${order.id}.`
            : `Order #${order.id} was cancelled successfully.`;

        this.busyOrderId = null;
        this.loadOrders();
      },
      error: (error) => {
        console.error('Order cancellation failed:', error);

        this.errorMessage =
          error.error?.message ??
          'Unable to cancel this order. Refresh the list and check its current status.';

        this.busyOrderId = null;
        this.cdr.detectChanges();
      }
    });
  }

  markAsShipped(order: OrderResponse): void {
    this.updateStatus(
      order,
      'Shipped',
      `Mark order #${order.id} as Shipped?`
    );
  }

  markAsDelivered(order: OrderResponse): void {
    this.updateStatus(
      order,
      'Delivered',
      `Mark order #${order.id} as Delivered?`
    );
  }

  private updateStatus(
    order: OrderResponse,
    newStatus: string,
    confirmationMessage: string
  ): void {
    if (this.busyOrderId) {
      return;
    }

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    this.busyOrderId = order.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.ordersService.updateOrderStatus(order.id, newStatus).subscribe({
      next: () => {
        this.successMessage =
          `Order #${order.id} was updated to ${newStatus}.`;

        this.busyOrderId = null;
        this.loadOrders();
      },
      error: (error) => {
        console.error('Order status update failed:', error);

        this.errorMessage =
          error.error?.message ??
          `Unable to update order #${order.id}. Please refresh and try again.`;

        this.busyOrderId = null;
        this.cdr.detectChanges();
      }
    });
  }

  private normalize(value: string | null | undefined): string {
    return (value ?? '').toLowerCase().replace(/[\s_-]/g, '');
  }

  trackOrder(index: number, order: OrderResponse): string {
    return order.id;
  }
}
