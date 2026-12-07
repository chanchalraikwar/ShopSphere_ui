
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  CreateOrderRequest,
  OrderResponse,
  OrderHistoryResponse
} from '../models/order.model';

@Injectable({
  providedIn: 'root'
})
export class OrderService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl = '/api/orders';

  // Create a new order
  createOrder(request: CreateOrderRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(
      this.apiUrl,
      request
    );
  }

  // Get logged-in customer's order history
  getMyOrders(
    page: number = 1,
    pageSize: number = 10
  ): Observable<OrderHistoryResponse> {

    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    return this.http.get<OrderHistoryResponse>(
      `${this.apiUrl}/my-orders`,
      { params }
    );
  }

  // Get individual order details
  getOrderById(orderId: string): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(
      `${this.apiUrl}/${encodeURIComponent(orderId)}`
    );
  }
}
