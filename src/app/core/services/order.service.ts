
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  CreateOrderRequest,
  OrderResponse,
  OrderHistoryResponse
} from '../models/order.model';
import { API_BASE_URL } from '../config/api.config';

@Injectable({
  providedIn: 'root'
})
export class OrderService {

  private readonly http = inject(HttpClient);
  //private readonly apiUrl = '/api/orders';
  private readonly apiUrl = `${API_BASE_URL}/orders`;

  createOrder(request: CreateOrderRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(this.apiUrl, request);
  }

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

  getOrderById(orderId: string): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(
      `${this.apiUrl}/${encodeURIComponent(orderId)}`
    );
  }
}
