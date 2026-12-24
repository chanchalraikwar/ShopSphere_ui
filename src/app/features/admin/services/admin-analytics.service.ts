 
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api.config';

export interface MonthlyRevenue {
  month: string;
  revenue: number;
}

export interface OrderStatusSummary {
  status: string;
  count: number;
}

export interface BestSellingProduct {
  productId: string;
  productName: string;
  quantitySold: number;
  revenue: number;
}

export interface RecentOrder {
  id: string;
  customerName: string;
  email: string;
  total: number;
  status: string;
  paymentStatus: string;
  createdAtUtc: string;
}

export interface LowStockProduct {
  id: string;
  name: string;
  stockQuantity: number;
  price: number;
}

export interface AdminAnalytics {
  fromUtc: string;
  toUtc: string;
  totalRevenue: number;
  paidOrderCount: number;
  customerCount: number;
  activeProductCount: number;
  lowStockCount: number;
  inventoryValue: number;
  monthlyRevenue: MonthlyRevenue[];
  ordersByStatus: OrderStatusSummary[];
  bestSellingProducts: BestSellingProduct[];
  recentOrders: RecentOrder[];
  lowStockProducts: LowStockProduct[];
}

@Injectable({
  providedIn: 'root'
})
export class AdminAnalyticsService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${API_BASE_URL}/admin/analytics`;

  getDashboard(from: string, to: string): Observable<AdminAnalytics> {
    const params = new HttpParams()
      .set('from', from)
      .set('to', to);

    return this.http.get<AdminAnalytics>(this.apiUrl, { params });
  }
}
