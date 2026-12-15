
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api.config';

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

@Injectable({
  providedIn: 'root'
})
export class SellerService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${API_BASE_URL}/sellers`;

  registerApplication(
    request: SellerApplicationRequest
  ): Observable<SellerApplicationResponse> {
    return this.http.post<SellerApplicationResponse>(
      `${this.apiUrl}/register`,
      request
    );
  }

  getMyApplication(): Observable<SellerApplicationResponse> {
    return this.http.get<SellerApplicationResponse>(
      `${this.apiUrl}/me`
    );
  }
}
