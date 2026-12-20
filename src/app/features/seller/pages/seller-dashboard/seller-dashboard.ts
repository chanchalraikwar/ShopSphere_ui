import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import { Router } from '@angular/router';

import {
  forkJoin,
  finalize,
  timeout,
  TimeoutError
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

  private readonly authService =
    inject(AuthService);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly requestTimeout = 30000;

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

  private dashboardRequestInProgress = false;

  // ==========================================
  // COMPUTED PRODUCT STATISTICS
  // ==========================================

  readonly totalProducts = computed(() =>
    this.statistics()?.totalProducts ?? 0
  );

  readonly approvedProducts = computed(() =>
    this.statistics()?.approvedProducts ?? 0
  );

  readonly pendingProducts = computed(() =>
    this.statistics()?.pendingProducts ?? 0
  );

  readonly rejectedProducts = computed(() =>
    this.statistics()?.rejectedProducts ?? 0
  );

  readonly suspendedProducts = computed(() =>
    this.statistics()?.suspendedProducts ?? 0
  );

  readonly withdrawnProducts = computed(() =>
    this.statistics()?.withdrawnProducts ?? 0
  );

  readonly isBusy = computed(() =>
    this.loading() || this.productsLoading()
  );

  readonly isApprovedSeller = computed(() =>
    this.application()?.status === 'Approved'
  );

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

    if (
      this.dashboardRequestInProgress ||
      this.productsLoading()
    ) {
      return;
    }

    this.dashboardRequestInProgress = true;

    this.loading.set(true);

    this.errorMessage.set('');
    this.productErrorMessage.set('');

    this.application.set(null);
    this.statistics.set(null);
    this.recentProducts.set([]);

    this.sellerService.getMyApplication()
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.dashboardRequestInProgress = false;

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

          if (error instanceof TimeoutError) {

            this.errorMessage.set(
              'The server is taking too long to respond. Please try again.'
            );

            return;

          }

          if (error.status === 401) {

            this.redirectToLogin();

            return;

          }

          if (error.status === 403) {

            this.errorMessage.set(
              'Your account is not authorized to access the seller dashboard.'
            );

            return;

          }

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

    if (
      this.productsLoading() ||
      !this.isApprovedSeller()
    ) {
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

        timeout(this.requestTimeout),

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

          if (error instanceof TimeoutError) {

            this.productErrorMessage.set(
              'Product information is taking too long to load. Please refresh and try again.'
            );

            return;

          }

          if (error.status === 401) {

            this.redirectToLogin();

            return;

          }

          if (error.status === 403) {

            this.statistics.set(null);
            this.recentProducts.set([]);
            this.application.set(null);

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

    if (this.isBusy()) {
      return;
    }

    this.loadSellerDashboard();

  }

  // ==========================================
  // PRODUCT STATUS CLASS
  // ==========================================

  getStatusClass(status?: string): string {

    switch (status?.trim().toLowerCase()) {

      case 'approved':
        return 'status-approved';

      case 'pending':
        return 'status-pending';

      case 'rejected':
        return 'status-rejected';

      case 'suspended':
        return 'status-suspended';

      case 'withdrawn':
        return 'status-withdrawn';

      default:
        return 'status-unknown';

    }

  }

  // ==========================================
  // PRODUCT EDIT PERMISSION
  // ==========================================

  canEditProduct(product: SellerProduct): boolean {

    if (!this.isApprovedSeller()) {
      return false;
    }

    switch (product.approvalStatus) {

      case 'Pending':
      case 'Approved':
      case 'Rejected':
        return true;

      default:
        return false;

    }

  }

  // ==========================================
  // MANAGE PRODUCTS
  // ==========================================

  manageProducts(): void {

    if (!this.isApprovedSeller()) {
      return;
    }

    this.router.navigate([
      '/seller/products'
    ]);

  }

  // ==========================================
  // ADD PRODUCT
  // ==========================================

  addProduct(): void {

    if (!this.isApprovedSeller()) {
      return;
    }

    this.router.navigate([
      '/seller/products/new'
    ]);

  }

  // ==========================================
  // EDIT PRODUCT
  // ==========================================

  editProduct(id: string): void {

    if (!this.isApprovedSeller()) {
      return;
    }

    const product = this.recentProducts()
      .find(item => item.id === id);

    if (!product || !this.canEditProduct(product)) {

      this.productErrorMessage.set(
        'This product is unavailable for editing.'
      );

      return;

    }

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

    if (!this.isApprovedSeller()) {
      return;
    }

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
  // REDIRECT TO LOGIN
  // ==========================================

  private redirectToLogin(): void {

    this.authService.logout();

    this.router.navigate(
      ['/login'],
      {
        queryParams: {
          returnUrl: '/seller/dashboard'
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