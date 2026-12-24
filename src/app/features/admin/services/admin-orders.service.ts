
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import {
  OrderHistoryResponse,
  OrderResponse
} from '../../../core/models/order.model';

@Injectable({
  providedIn: 'root'
})
export class AdminOrdersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${API_BASE_URL}/orders`;

  getAllOrders(
    page: number = 1,
    pageSize: number = 10
  ): Observable<OrderHistoryResponse> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    return this.http.get<OrderHistoryResponse>(
      `${this.apiUrl}/admin/all`,
      { params }
    );
  }

  searchOrders(
    query: string,
    page: number = 1,
    pageSize: number = 10
  ): Observable<OrderHistoryResponse> {
    const params = new HttpParams()
      .set('q', query)
      .set('page', page)
      .set('pageSize', pageSize);

    return this.http.get<OrderHistoryResponse>(
      `${this.apiUrl}/admin/search`,
      { params }
    );
  }

  getOrderById(orderId: string): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(
      `${this.apiUrl}/admin/${encodeURIComponent(orderId)}`
    );
  }

  updateOrderStatus(
    orderId: string,
    status: string
  ): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(
      `${this.apiUrl}/admin/${encodeURIComponent(orderId)}/status`,
      { status }
    );
  }

  cancelOrder(
    orderId: string,
    reason: string
  ): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(
      `${this.apiUrl}/admin/${encodeURIComponent(orderId)}/cancel`,
      { reason }
    );
  }
}
