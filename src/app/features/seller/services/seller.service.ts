import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';

// SELLER APPLICATION REQUEST

export interface SellerApplicationRequest {
  businessName: string;
  businessEmail: string;
  phoneNumber: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
}

// SELLER APPLICATION RESPONSE

export interface SellerApplicationResponse {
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
  rejectionReason?: string | null;
  reviewedByUserId?: string | null;
  reviewedAtUtc?: string | null;
  createdAtUtc: string;
}

// ELIGIBLE CUSTOMER FOR DROPDOWN

export interface EligibleCustomer {
  id: string;
  displayName: string;
  email: string;
}

// ADMIN SELLER REGISTRATION REQUEST

export interface AdminSellerApplicationRequest {
  userId: string;
  application: SellerApplicationRequest;
}

@Injectable({
  providedIn: 'root'
})
export class SellerService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL}/sellers`;

  private readonly adminApiUrl =
    `${API_BASE_URL}/admin/sellers`;

  // CUSTOMER: REGISTER SELLER APPLICATION

  registerApplication(
    request: SellerApplicationRequest
  ): Observable<SellerApplicationResponse> {

    return this.http.post<SellerApplicationResponse>(
      `${this.apiUrl}/register`,
      request
    );
  }

  // CUSTOMER: GET MY SELLER APPLICATION

  getMyApplication(): Observable<SellerApplicationResponse> {

    return this.http.get<SellerApplicationResponse>(
      `${this.apiUrl}/me`
    );
  }

  // ADMIN: GET ELIGIBLE CUSTOMERS

  getEligibleCustomers(): Observable<EligibleCustomer[]> {

    return this.http.get<EligibleCustomer[]>(
      `${this.adminApiUrl}/eligible-customers`
    );
  }

  // ADMIN: REGISTER EXISTING CUSTOMER AS SELLER

  registerCustomerAsSeller(
    request: AdminSellerApplicationRequest
  ): Observable<SellerApplicationResponse> {

    return this.http.post<SellerApplicationResponse>(
      `${this.adminApiUrl}/register`,
      request
    );
  }
}