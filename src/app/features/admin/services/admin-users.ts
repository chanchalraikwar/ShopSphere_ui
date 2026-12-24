import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import { Observable } from 'rxjs';

import {
  API_BASE_URL
} from '../../../core/config/api.config';

export type UserRole = 'Customer' | 'Seller' | 'Admin';

export interface AdminUser {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAtUtc: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface UpdateRoleResponse {
  message: string;
  user: AdminUser;
}

@Injectable({
  providedIn: 'root'
})
export class AdminUsersService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL}/admin/users`;

  getUsers(
    search: string = '',
    role: string = '',
    page: number = 1,
    pageSize: number = 10
  ): Observable<AdminUsersResponse> {

    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (search.trim()) {
      params = params.set('search', search.trim());
    }

    if (role && role !== 'All') {
      params = params.set('role', role);
    }

    return this.http.get<AdminUsersResponse>(
      this.apiUrl,
      { params }
    );
  }

  updateRole(
    userId: string,
    role: UserRole
  ): Observable<UpdateRoleResponse> {

    return this.http.put<UpdateRoleResponse>(
      `${this.apiUrl}/${userId}/role`,
      { role }
    );
  }
}
