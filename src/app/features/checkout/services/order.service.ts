
import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable,
  throwError
} from 'rxjs';

import {
  CreateOrderRequest,
  OrderResponse,
  OrderHistoryResponse,
  GuestOrderHistoryResponse,
  GuestOrderTrackingRequest,
  GuestOrderTrackingResponse
} from '../models/order.model';

import {
  API_BASE_URL
} from '../../../core/config/api.config';

@Injectable({
  providedIn: 'root'
})
export class OrderService {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL.replace(/\/+$/, '')}/orders`;

  // ==========================================
  // CREATE ORDER
  //
  // Supports:
  // - Registered Customer
  // - Seller purchasing products
  // - Guest Customer
  //
  // Account ownership is determined by JWT.
  // ==========================================

  createOrder(
    request: CreateOrderRequest
  ): Observable<OrderResponse> {

    return this.http.post<OrderResponse>(

      this.apiUrl,

      request
    );
  }

  // ==========================================
  // REGISTERED CUSTOMER ORDER HISTORY
  //
  // GET /api/orders/my-orders
  // ==========================================

  getMyOrders(

    page: number = 1,

    pageSize: number = 10

  ): Observable<OrderHistoryResponse> {

    const params =
      this.createPaginationParams(
        page,
        pageSize
      );

    return this.http.get<OrderHistoryResponse>(

      `${this.apiUrl}/my-orders`,

      { params }
    );
  }

  // ==========================================
  // GUEST ORDER HISTORY
  //
  // GET /api/orders/guest/my-orders
  //
  // Requires an active guest JWT.
  // ==========================================

  getGuestOrders(

    page: number = 1,

    pageSize: number = 10

  ): Observable<GuestOrderHistoryResponse> {

    const params =
      this.createPaginationParams(
        page,
        pageSize
      );

    return this.http.get<GuestOrderHistoryResponse>(

      `${this.apiUrl}/guest/my-orders`,

      { params }
    );
  }

  // ==========================================
  // GET INDIVIDUAL ORDER DETAILS
  //
  // GET /api/orders/{orderId}
  //
  // Supports registered and guest accounts.
  // Backend validates order ownership.
  // ==========================================

  getOrderById(
    orderId: string
  ): Observable<OrderResponse> {

    const normalizedOrderId =
      orderId?.trim();

    if (
      !normalizedOrderId ||
      !this.isValidObjectId(normalizedOrderId)
    ) {

      return throwError(() =>

        new Error('Invalid order ID.')
      );
    }

    return this.http.get<OrderResponse>(

      `${this.apiUrl}/${encodeURIComponent(normalizedOrderId)}`
    );
  }

  // ==========================================
  // TRACK GUEST ORDER
  //
  // POST /api/orders/guest/track
  //
  // Public endpoint.
  // Does not require authentication.
  //
  // Requires:
  // - Order number
  // - Private tracking token
  // ==========================================

  trackGuestOrder(

    request: GuestOrderTrackingRequest

  ): Observable<GuestOrderTrackingResponse> {

    const orderNumber =
      request.orderNumber
        ?.trim()
        .toUpperCase();

    const trackingToken =
      request.trackingToken
        ?.trim()
        .toUpperCase();

    // Validate order number.

    if (
      !orderNumber ||
      orderNumber.length > 100
    ) {

      return throwError(() =>

        new Error(
          'Please enter a valid order number.'
        )
      );
    }

    // Guest tracking tokens contain
    // exactly 64 hexadecimal characters.

    if (
      !trackingToken ||
      !/^[A-F0-9]{64}$/.test(trackingToken)
    ) {

      return throwError(() =>

        new Error(
          'Please enter a valid guest tracking token.'
        )
      );
    }

    const trackingRequest:
      GuestOrderTrackingRequest = {

        orderNumber,

        trackingToken
      };

    return this.http.post<GuestOrderTrackingResponse>(

      `${this.apiUrl}/guest/track`,

      trackingRequest
    );
  }

  // ==========================================
  // PAGINATION HELPER
  // ==========================================

  private createPaginationParams(

    page: number,

    pageSize: number

  ): HttpParams {

    const normalizedPage =
      Number.isFinite(page)
        ? Math.max(
            1,
            Math.min(
              2147483647,
              Math.floor(page)
            )
          )
        : 1;

    const normalizedPageSize =
      Number.isFinite(pageSize)
        ? Math.min(
            100,
            Math.max(
              1,
              Math.floor(pageSize)
            )
          )
        : 10;

    return new HttpParams()

      .set(
        'page',
        normalizedPage.toString()
      )

      .set(
        'pageSize',
        normalizedPageSize.toString()
      );
  }

  // ==========================================
  // MONGODB OBJECT ID VALIDATION
  // ==========================================

  private isValidObjectId(
    value: string
  ): boolean {

    return /^[a-fA-F0-9]{24}$/.test(value);
  }
}
