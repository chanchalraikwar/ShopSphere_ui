
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  AdminAnalytics,
  AdminAnalyticsService,
  OrderStatusSummary
} from '../../../services/admin-analytics.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss'
})
export class AdminDashboard implements OnInit {
  private readonly analyticsService = inject(AdminAnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  analytics: AdminAnalytics | null = null;

  loading = false;
  errorMessage = '';

  fromDate = this.getDateString(-29);
  toDate = this.getDateString(0);

  ngOnInit(): void {
    this.loadAnalytics();
  }

  loadAnalytics(): void {
    if (!this.fromDate || !this.toDate) {
      this.errorMessage = 'Please select both dates.';
      return;
    }

    if (this.fromDate > this.toDate) {
      this.errorMessage = 'Start date cannot be after end date.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.analyticsService
      .getDashboard(this.fromDate, this.toDate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.analytics = result;
          this.loading = false;
        },
        error: (error) => {
          this.loading = false;

          if (error.status === 401) {
            this.errorMessage = 'Your session has expired. Please sign in again.';
          } else if (error.status === 403) {
            this.errorMessage = 'You do not have permission to view analytics.';
          } else {
            this.errorMessage =
              error.error?.message ||
              'Unable to load analytics. Please try again.';
          }
        }
      });
  }

  get monthlyRevenueMax(): number {
    if (!this.analytics?.monthlyRevenue.length) {
      return 1;
    }

    return Math.max(
      1,
      ...this.analytics.monthlyRevenue.map(item => item.revenue)
    );
  }

  get orderStatusMax(): number {
    if (!this.analytics?.ordersByStatus.length) {
      return 1;
    }

    return Math.max(
      1,
      ...this.analytics.ordersByStatus.map(item => item.count)
    );
  }

  revenueBarHeight(revenue: number): number {
    return Math.max(3, (revenue / this.monthlyRevenueMax) * 100);
  }

  statusBarWidth(status: OrderStatusSummary): number {
    if (!this.analytics) {
      return 0;
    }

    const total = this.analytics.ordersByStatus.reduce(
      (sum, item) => sum + item.count,
      0
    );

    return total > 0 ? (status.count / total) * 100 : 0;
  }

  statusWidth(status: OrderStatusSummary): number {
    return (status.count / this.orderStatusMax) * 100;
  }

  formatMonth(month: string): string {
    const date = new Date(`${month}-01T00:00:00Z`);

    return date.toLocaleDateString('en-CA', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC'
    });
  }

  private getDateString(dayOffset: number): string {
    const date = new Date();

    date.setUTCDate(date.getUTCDate() + dayOffset);

    return date.toISOString().slice(0, 10);
  }
}
