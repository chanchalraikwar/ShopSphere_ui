
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api.config';
export interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {

  private readonly http = inject(HttpClient);

  //private readonly apiUrl = '/api/payments';
  private readonly apiUrl = `${API_BASE_URL}/payments`;

  createCheckoutSession(
    orderId: string
  ): Observable<CheckoutSessionResponse> {

    return this.http.post<CheckoutSessionResponse>(
      `${this.apiUrl}/checkout-session/${orderId}`,
      {}
    );
  }
}
