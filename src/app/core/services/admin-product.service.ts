import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import { Observable } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';

import { Product } from '../models/product.model';

import {
  AdminProductQuery,
  AdminProductResponse,
  ReviewProductRequest,
  AdminProductReviewResponse
} from '../models/seller-product.model';

@Injectable({
  providedIn: 'root'
})
export class AdminProductService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL}/admin/products`;

  // ==========================================
  // GET ALL PRODUCTS
  // ==========================================

  getProducts(
    query: AdminProductQuery = {}
  ): Observable<AdminProductResponse> {

    let params = this.buildQueryParams(query);

    if (
      query.approvalStatus &&
      query.approvalStatus !== 'All'
    ) {

      params = params.set(
        'approvalStatus',
        query.approvalStatus
      );

    }

    return this.http.get<AdminProductResponse>(
      this.apiUrl,
      { params }
    );
  }

  // ==========================================
  // GET PENDING PRODUCTS
  // ==========================================

  getPendingProducts(
    query: AdminProductQuery = {}
  ): Observable<AdminProductResponse> {

    const params = this.buildQueryParams(query);

    return this.http.get<AdminProductResponse>(
      `${this.apiUrl}/pending`,
      { params }
    );
  }

  // ==========================================
  // GET PRODUCT BY ID
  // ==========================================

  getProductById(
    id: string
  ): Observable<Product> {

    return this.http.get<Product>(
      this.getProductUrl(id)
    );
  }

  // ==========================================
  // REVIEW PRODUCT
  // ==========================================

  reviewProduct(
    id: string,
    request: ReviewProductRequest
  ): Observable<AdminProductReviewResponse> {

    return this.http.put<AdminProductReviewResponse>(
      `${this.getProductUrl(id)}/review`,
      request
    );
  }

  // ==========================================
  // APPROVE PRODUCT
  // ==========================================

  approveProduct(
    id: string,
    expectedUpdatedAt: string | null
  ): Observable<AdminProductReviewResponse> {

    const request: ReviewProductRequest = {

      approve: true,
      rejectionReason: null,
      expectedUpdatedAt

    };

    return this.reviewProduct(id, request);
  }

  // ==========================================
  // REJECT PRODUCT
  // ==========================================

  rejectProduct(
    id: string,
    rejectionReason: string,
    expectedUpdatedAt: string | null
  ): Observable<AdminProductReviewResponse> {

    const request: ReviewProductRequest = {

      approve: false,
      rejectionReason: rejectionReason.trim(),
      expectedUpdatedAt

    };

    return this.reviewProduct(id, request);
  }

  // ==========================================
  // BUILD QUERY PARAMETERS
  // ==========================================

  private buildQueryParams(
    query: AdminProductQuery
  ): HttpParams {

    const page = this.normalizePage(
      query.page ?? 1
    );

    const pageSize = this.normalizePageSize(
      query.pageSize ?? 20
    );

    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    const search = query.search?.trim();

    if (search) {

      params = params.set(
        'search',
        search
      );

    }

    return params;
  }

  // ==========================================
  // BUILD PRODUCT URL
  // ==========================================

  private getProductUrl(
    id: string
  ): string {

    return `${this.apiUrl}/${encodeURIComponent(id.trim())}`;

  }

  // ==========================================
  // NORMALIZE PAGE
  // ==========================================

  private normalizePage(
    page: number
  ): number {

    if (!Number.isFinite(page)) {
      return 1;
    }

    return Math.min(
      2147483647,
      Math.max(1, Math.floor(page))
    );
  }

  // ==========================================
  // NORMALIZE PAGE SIZE
  // ==========================================

  private normalizePageSize(
    pageSize: number
  ): number {

    if (!Number.isFinite(pageSize)) {
      return 20;
    }

    return Math.min(
      100,
      Math.max(1, Math.floor(pageSize))
    );
  }

}