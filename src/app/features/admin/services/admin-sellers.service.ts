import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';

export interface SellerApplication {
  id: string;
  userId: string;
  businessName: string;
  businessEmail: string;
  phoneNumber: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
  status: string;
  rejectionReason: string | null;
  reviewedByUserId: string | null;
  reviewedAtUtc: string | null;
  createdAtUtc: string;
}

export interface SellerApplicationsResponse {
  items: SellerApplication[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface SellerReviewResponse {
  message: string;
  seller: SellerApplication;
}

@Injectable({
  providedIn: 'root'
})
export class AdminSellersService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${API_BASE_URL}/admin/sellers`;

  getApplications(
    status: string,
    page: number,
    pageSize: number
  ): Observable<SellerApplicationsResponse> {

    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (status !== 'All') {
      params = params.set('status', status);
    }

    return this.http.get<SellerApplicationsResponse>(
      this.apiUrl,
      { params }
    );
  }

  getApplication(id: string): Observable<SellerApplication> {
    return this.http.get<SellerApplication>(
      `${this.apiUrl}/${id}`
    );
  }

  approve(id: string): Observable<SellerReviewResponse> {
    return this.http.put<SellerReviewResponse>(
      `${this.apiUrl}/${id}/approve`,
      {}
    );
  }

  reject(
    id: string,
    reason: string
  ): Observable<SellerReviewResponse> {

    return this.http.put<SellerReviewResponse>(
      `${this.apiUrl}/${id}/reject`,
      { reason }
    );
  }
}
