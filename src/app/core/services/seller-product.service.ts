import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable,
  forkJoin,
  map
} from 'rxjs';

import { API_BASE_URL } from '../config/api.config';

import {
  SellerProduct,
  SellerProductResponse,
  SellerProductQuery,
  CreateSellerProductRequest,
  UpdateSellerProductRequest,
  SellerProductMutationResponse,
  DeleteSellerProductResponse,
  SellerProductStatistics
} from '../models/seller-product.model';

@Injectable({
  providedIn: 'root'
})
export class SellerProductService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL}/seller/products`;

  // ==========================================
  // GET SELLER PRODUCTS
  // ==========================================

  getProducts(
    query: SellerProductQuery = {}
  ): Observable<SellerProductResponse> {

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

    if (
      query.approvalStatus &&
      query.approvalStatus !== 'All'
    ) {

      params = params.set(
        'approvalStatus',
        query.approvalStatus
      );

    }

    return this.http.get<SellerProductResponse>(
      this.apiUrl,
      { params }
    );
  }

  // ==========================================
  // GET PRODUCT BY ID
  // ==========================================

  getProductById(
    id: string
  ): Observable<SellerProduct> {

    return this.http.get<SellerProduct>(
      this.getProductUrl(id)
    );
  }

  // ==========================================
  // CREATE PRODUCT
  // ==========================================

  createProduct(
    request: CreateSellerProductRequest
  ): Observable<SellerProductMutationResponse> {

    return this.http.post<SellerProductMutationResponse>(
      this.apiUrl,
      request
    );
  }

  // ==========================================
  // UPDATE PRODUCT
  // ==========================================

  updateProduct(
    id: string,
    request: UpdateSellerProductRequest
  ): Observable<SellerProductMutationResponse> {

    return this.http.put<SellerProductMutationResponse>(
      this.getProductUrl(id),
      request
    );
  }

  // ==========================================
  // WITHDRAW PRODUCT
  // ==========================================

  deleteProduct(
    id: string
  ): Observable<DeleteSellerProductResponse> {

    return this.http.delete<DeleteSellerProductResponse>(
      this.getProductUrl(id)
    );
  }

  // ==========================================
  // GET RECENT PRODUCTS
  // ==========================================

  getRecentProducts(
    limit: number = 5
  ): Observable<SellerProduct[]> {

    return this.getProducts({

      page: 1,
      pageSize: this.normalizePageSize(limit)

    }).pipe(

      map(response => response.items)

    );
  }

   // ==========================================
// GET SELLER PRODUCT STATISTICS
// ==========================================

getStatistics(): Observable<SellerProductStatistics> {

  return forkJoin({

    all: this.getProducts({
      page: 1,
      pageSize: 1
    }),

    approved: this.getProducts({
      approvalStatus: 'Approved',
      page: 1,
      pageSize: 1
    }),

    pending: this.getProducts({
      approvalStatus: 'Pending',
      page: 1,
      pageSize: 1
    }),

    rejected: this.getProducts({
      approvalStatus: 'Rejected',
      page: 1,
      pageSize: 1
    }),

    suspended: this.getProducts({
      approvalStatus: 'Suspended',
      page: 1,
      pageSize: 1
    }),

    withdrawn: this.getProducts({
      approvalStatus: 'Withdrawn',
      page: 1,
      pageSize: 1
    })

  }).pipe(

    map(result => ({

      totalProducts:
        result.all.totalCount,

      approvedProducts:
        result.approved.totalCount,

      pendingProducts:
        result.pending.totalCount,

      rejectedProducts:
        result.rejected.totalCount,

      suspendedProducts:
        result.suspended.totalCount,

      withdrawnProducts:
        result.withdrawn.totalCount

    }))

  );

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
  // NORMALIZE PAGE NUMBER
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