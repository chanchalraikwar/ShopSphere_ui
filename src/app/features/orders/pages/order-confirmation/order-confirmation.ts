
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { API_BASE_URL } from '../../../../core/config/api.config';
interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

@Component({
  selector: 'app-order-confirmation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-confirmation.html',
  styleUrl: './order-confirmation.scss'
})
export class OrderConfirmation implements OnInit {

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);

  //private apiUrl = 'http://localhost:5080/api/payments';
  private apiUrl = `${API_BASE_URL}/payments`;

  orderId = signal<string>('');

  loading = signal<boolean>(false);
  paymentError = signal<string>('');
  paymentCancelled = signal<boolean>(false);

  ngOnInit(): void {

    const orderId = this.route.snapshot.paramMap.get('id');

    if (!orderId) {
      this.paymentError.set('Order ID is missing.');
      return;
    }

    this.orderId.set(orderId);

    const payment = this.route.snapshot.queryParamMap.get('payment');
    const sessionId = this.route.snapshot.queryParamMap.get('session_id');

    if (payment === 'cancelled') {
      this.paymentCancelled.set(true);
      return;
    }

    if (sessionId) {
      // The webhook, not this redirect, confirms payment.
      // Navigate to the order details page to check status.
      this.router.navigate(['/orders', orderId]);
      return;
    }
  }

  payNow(): void {

    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.paymentError.set('');
    this.paymentCancelled.set(false);

    const orderId = this.orderId();

    this.http.post<CheckoutSessionResponse>(
      `${this.apiUrl}/checkout-session/${orderId}`,
      {}
    ).subscribe({

      next: (response) => {

        if (!response.url) {
          this.paymentError.set(
            'Stripe did not return a checkout URL.'
          );

          this.loading.set(false);
          return;
        }

        // Redirect customer to Stripe Checkout.
        window.location.assign(response.url);
      },

      error: (error: HttpErrorResponse) => {

        console.error('Payment initialization failed:', error);
        console.error('HTTP status:', error.status);
        console.error('API response:', error.error);

        const message =
          error.error?.error ||
          error.error?.message ||
          error.message ||
          'Unable to initialize payment.';

        this.paymentError.set(message);
        this.loading.set(false);
      }

    });
  }

  goToOrders(): void {
    this.router.navigate(['/orders']);
  }
}
