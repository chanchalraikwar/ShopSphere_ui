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

    let params = new HttpParams()
      .set('page', query.page ?? 1)
      .set('pageSize', query.pageSize ?? 20);

    if (query.search?.trim()) {
      params = params.set(
        'search',
        query.search.trim()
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
      `${this.apiUrl}/${encodeURIComponent(id)}`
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
      `${this.apiUrl}/${encodeURIComponent(id)}`,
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
      `${this.apiUrl}/${encodeURIComponent(id)}`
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
      pageSize: limit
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

        withdrawnProducts:
          result.withdrawn.totalCount

      }))

    );
  }
}