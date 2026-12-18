import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal
} from '@angular/core';

import { Router } from '@angular/router';

import {
  forkJoin,
  finalize,
  timeout
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  SellerService,
  SellerApplicationResponse
} from '../../services/seller.service';

import {
  AuthService
} from '../../../auth/services/auth.service';

import {
  SellerProductService
} from '../../../../core/services/seller-product.service';

import {
  SellerProduct,
  SellerProductStatistics
} from '../../../../core/models/seller-product.model';

@Component({
  selector: 'app-seller-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './seller-dashboard.html',
  styleUrl: './seller-dashboard.css'
})
export class SellerDashboard implements OnInit {

  private readonly sellerService =
    inject(SellerService);

  private readonly sellerProductService =
    inject(SellerProductService);

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // DASHBOARD STATE
  // ==========================================

  readonly loading = signal(true);

  readonly productsLoading = signal(false);

  readonly errorMessage = signal('');

  readonly productErrorMessage = signal('');

  readonly application =
    signal<SellerApplicationResponse | null>(null);

  readonly recentProducts =
    signal<SellerProduct[]>([]);

  readonly statistics =
    signal<SellerProductStatistics | null>(null);

  // ==========================================
  // BUSINESS INFORMATION
  // ==========================================

  get businessName(): string {

    return this.application()?.businessName ||
      'My Business';
  }

  // ==========================================
  // INITIALIZE
  // ==========================================

  ngOnInit(): void {

    this.loadSellerDashboard();
  }

  // ==========================================
  // LOAD SELLER DASHBOARD
  // ==========================================

  loadSellerDashboard(): void {

    this.loading.set(true);

    this.errorMessage.set('');
    this.productErrorMessage.set('');

    this.application.set(null);
    this.statistics.set(null);
    this.recentProducts.set([]);

    this.sellerService.getMyApplication()
      .pipe(

        timeout(30000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.loading.set(false);
        })

      )
      .subscribe({

        next: response => {

          if (!response) {

            this.router.navigate(['/seller/apply']);

            return;
          }

          if (response.status !== 'Approved') {

            this.router.navigate(['/seller/apply']);

            return;
          }

          this.application.set(response);

          this.loadProductOverview();
        },

        error: error => {

          if (error.status === 404) {

            this.router.navigate(['/seller/apply']);

            return;
          }

          this.errorMessage.set(
            error.error?.message ||
            error.error?.detail ||
            'Unable to load your seller dashboard.'
          );
        }
      });
  }

  // ==========================================
  // LOAD PRODUCT OVERVIEW
  // ==========================================

  loadProductOverview(): void {

    if (this.productsLoading()) {
      return;
    }

    this.productsLoading.set(true);

    this.productErrorMessage.set('');

    forkJoin({

      statistics:
        this.sellerProductService.getStatistics(),

      recentProducts:
        this.sellerProductService.getRecentProducts(5)

    })
      .pipe(

        timeout(30000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.productsLoading.set(false);
        })

      )
      .subscribe({

        next: response => {

          this.statistics.set(
            response.statistics
          );

          this.recentProducts.set(
            response.recentProducts
          );
        },

        error: error => {

          if (error.status === 403) {

            this.productErrorMessage.set(
              'Your seller account is not authorized. Please verify your account status or log in again.'
            );

            return;
          }

          this.productErrorMessage.set(
            error.error?.message ||
            error.error?.detail ||
            'Unable to load your product information.'
          );
        }
      });
  }

  // ==========================================
  // REFRESH DASHBOARD
  // ==========================================

  refreshDashboard(): void {

    if (
      this.loading() ||
      this.productsLoading()
    ) {
      return;
    }

    this.loadSellerDashboard();
  }

  // ==========================================
  // PRODUCT STATUS CLASS
  // ==========================================

  getStatusClass(status?: string): string {

    switch (status?.toLowerCase()) {

      case 'approved':
        return 'status-approved';

      case 'pending':
        return 'status-pending';

      case 'rejected':
        return 'status-rejected';

      case 'withdrawn':
        return 'status-withdrawn';

      default:
        return 'status-unknown';
    }
  }

  // ==========================================
  // MANAGE PRODUCTS
  // ==========================================

  manageProducts(): void {

    this.router.navigate([
      '/seller/products'
    ]);
  }

  // ==========================================
  // ADD PRODUCT
  // ==========================================

  addProduct(): void {

    this.router.navigate([
      '/seller/products/new'
    ]);
  }

  // ==========================================
  // EDIT PRODUCT
  // ==========================================

  editProduct(id: string): void {

    this.router.navigate([
      '/seller/products',
      id,
      'edit'
    ]);
  }

  // ==========================================
  // VIEW PRODUCTS BY STATUS
  // ==========================================

  viewProductsByStatus(status: string): void {

    this.router.navigate(
      ['/seller/products'],
      {
        queryParams: {
          approvalStatus: status
        }
      }
    );
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {

    this.authService.logout();
  }
}