
import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import {
  Subject,
  EMPTY,
  catchError,
  switchMap,
  finalize,
  timeout,
  TimeoutError
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  SellerProductService
} from '../../../../core/services/seller-product.service';

import {
  SellerProduct,
  SellerProductQuery
} from '../../../../core/models/seller-product.model';

import {
  ProductApprovalStatus
} from '../../../../core/models/product.model';

type ProductStatusFilter =
  ProductApprovalStatus | 'All';

@Component({
  selector: 'app-seller-products',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  styleUrl: './seller-products.scss',
  templateUrl: './seller-products.html'
})
export class SellerProducts implements OnInit {

  private readonly sellerProductService =
    inject(SellerProductService);

  private readonly router =
    inject(Router);

  private readonly route =
    inject(ActivatedRoute);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly requestTimeout = 30000;

  private readonly loadRequests =
    new Subject<SellerProductQuery>();

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly loading = signal(true);

  readonly withdrawing = signal(false);

  readonly errorMessage = signal('');

  readonly successMessage = signal('');

  readonly products = signal<SellerProduct[]>([]);

  readonly selectedProduct =
    signal<SellerProduct | null>(null);

  readonly showWithdrawDialog = signal(false);

  // ==========================================
  // SEARCH AND FILTERS
  // ==========================================

  readonly search = signal('');

  readonly selectedStatus =
    signal<ProductStatusFilter>('All');

  readonly approvalStatuses:
    ProductStatusFilter[] = [

      'All',
      'Pending',
      'Approved',
      'Rejected',
      'Suspended',
      'Withdrawn'

    ];

  // ==========================================
  // PAGINATION
  // ==========================================

  readonly page = signal(1);

  readonly pageSize = signal(10);

  readonly totalCount = signal(0);

  readonly totalPages = signal(0);

  readonly pageSizeOptions = [
    5,
    10,
    20,
    50
  ];

  // ==========================================
  // COMPUTED STATE
  // ==========================================

  readonly isBusy = computed(() =>
    this.loading() || this.withdrawing()
  );

  readonly hasProducts = computed(() =>
    this.products().length > 0
  );

  readonly canGoPrevious = computed(() =>
    this.page() > 1 && !this.isBusy()
  );

  readonly canGoNext = computed(() =>
    this.page() < this.totalPages() &&
    !this.isBusy()
  );

  readonly firstItem = computed(() => {

    if (this.totalCount() === 0) {
      return 0;
    }

    return (
      (this.page() - 1) *
      this.pageSize()
    ) + 1;

  });

  readonly lastItem = computed(() => {

    return Math.min(
      this.page() * this.pageSize(),
      this.totalCount()
    );

  });

  readonly visiblePages = computed(() => {

    const current = this.page();
    const total = this.totalPages();

    if (total === 0) {
      return [];
    }

    const start = Math.max(
      1,
      Math.min(current - 2, total - 4)
    );

    const end = Math.min(
      total,
      start + 4
    );

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index
    );

  });

  // ==========================================
  // INITIALIZE
  // ==========================================

  ngOnInit(): void {

    this.initializeProductLoader();

    this.route.queryParamMap
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(params => {

        const status = params.get(
          'approvalStatus'
        );

        this.selectedStatus.set(
          this.normalizeStatus(status)
        );

        this.page.set(1);

        this.loadProducts();

      });

  }

  // ==========================================
  // INITIALIZE PRODUCT LOADER
  // ==========================================

  private initializeProductLoader(): void {

    this.loadRequests
      .pipe(

        switchMap(query => {

          this.loading.set(true);

          this.errorMessage.set('');

          return this.sellerProductService
            .getProducts(query)
            .pipe(

              timeout(this.requestTimeout),

              catchError(error => {

                this.products.set([]);
                this.totalCount.set(0);
                this.totalPages.set(0);

                this.errorMessage.set(
                  this.getErrorMessage(
                    error,
                    'Unable to load your products.'
                  )
                );

                return EMPTY;

              }),

              finalize(() => {

                this.loading.set(false);

              })

            );

        }),

        takeUntilDestroyed(this.destroyRef)

      )
      .subscribe(response => {

        this.products.set(
          response.items ?? []
        );

        this.totalCount.set(
          response.totalCount ?? 0
        );

        this.totalPages.set(
          response.totalPages ?? 0
        );

        this.page.set(response.page);

        this.pageSize.set(response.pageSize);

      });

  }

  // ==========================================
  // LOAD PRODUCTS
  // ==========================================

  loadProducts(): void {

    if (this.withdrawing()) {
      return;
    }

    const query: SellerProductQuery = {

      search: this.search().trim(),

      approvalStatus:
        this.selectedStatus(),

      page: this.page(),

      pageSize: this.pageSize()

    };

    this.loadRequests.next(query);

  }

  // ==========================================
  // REFRESH PRODUCTS
  // ==========================================

  refreshProducts(): void {

    if (this.isBusy()) {
      return;
    }

    this.successMessage.set('');

    this.loadProducts();

  }

  // ==========================================
  // SEARCH PRODUCTS
  // ==========================================

  onSearchChange(value: string): void {

    this.search.set(value);

  }

  searchProducts(): void {

    if (this.withdrawing()) {
      return;
    }

    this.page.set(1);

    this.successMessage.set('');

    this.loadProducts();

  }

  clearSearch(): void {

    if (this.withdrawing()) {
      return;
    }

    this.search.set('');

    this.page.set(1);

    this.loadProducts();

  }

  // ==========================================
  // FILTER PRODUCTS
  // ==========================================

  onStatusChange(status: string): void {

    if (this.withdrawing()) {
      return;
    }

    const normalized =
      this.normalizeStatus(status);

    if (normalized === this.selectedStatus()) {
      return;
    }

    this.successMessage.set('');

    this.router.navigate([], {

      relativeTo: this.route,

      queryParams: {

        approvalStatus:
          normalized === 'All'
            ? null
            : normalized

      },

      queryParamsHandling: 'merge'

    });

  }

  // ==========================================
  // RESET FILTERS
  // ==========================================

  resetFilters(): void {

    if (this.withdrawing()) {
      return;
    }

    this.search.set('');

    this.page.set(1);

    this.successMessage.set('');

    if (this.selectedStatus() !== 'All') {

      this.onStatusChange('All');

      return;

    }

    this.loadProducts();

  }

  // ==========================================
  // PAGE SIZE
  // ==========================================

  onPageSizeChange(value: number | string): void {

    if (this.withdrawing()) {
      return;
    }

    const size = Number(value);

    if (!this.pageSizeOptions.includes(size)) {
      return;
    }

    this.pageSize.set(size);

    this.page.set(1);

    this.loadProducts();

  }

  // ==========================================
  // PAGINATION
  // ==========================================

  goToPage(page: number): void {

    if (
      this.isBusy() ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > this.totalPages() ||
      page === this.page()
    ) {
      return;
    }

    this.page.set(page);

    this.loadProducts();

  }

  previousPage(): void {

    if (this.canGoPrevious()) {

      this.goToPage(
        this.page() - 1
      );

    }

  }

  nextPage(): void {

    if (this.canGoNext()) {

      this.goToPage(
        this.page() + 1
      );

    }

  }

  // ==========================================
  // ADD PRODUCT
  // ==========================================

  addProduct(): void {

    if (this.withdrawing()) {
      return;
    }

    this.router.navigate([
      '/seller/products/new'
    ]);

  }

  // ==========================================
  // EDIT PRODUCT
  // ==========================================

  editProduct(product: SellerProduct): void {

    if (
      this.withdrawing() ||
      !this.canEditProduct(product)
    ) {
      return;
    }

    this.router.navigate([

      '/seller/products',
      product.id,
      'edit'

    ]);

  }

  // ==========================================
  // PRODUCT EDIT PERMISSION
  // ==========================================

  canEditProduct(product: SellerProduct): boolean {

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
  // PRODUCT WITHDRAW PERMISSION
  // ==========================================

  canWithdrawProduct(
    product: SellerProduct
  ): boolean {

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
  // OPEN WITHDRAW CONFIRMATION
  // ==========================================

  openWithdrawDialog(
    product: SellerProduct
  ): void {

    if (
      this.isBusy() ||
      !this.canWithdrawProduct(product)
    ) {
      return;
    }

    this.errorMessage.set('');

    this.successMessage.set('');

    this.selectedProduct.set(product);

    this.showWithdrawDialog.set(true);

  }

  // ==========================================
  // CLOSE WITHDRAW CONFIRMATION
  // ==========================================

  closeWithdrawDialog(): void {

    if (this.withdrawing()) {
      return;
    }

    this.showWithdrawDialog.set(false);

    this.selectedProduct.set(null);

  }

  // ==========================================
  // CONFIRM PRODUCT WITHDRAWAL
  // ==========================================

  confirmWithdraw(): void {

    const product = this.selectedProduct();

    if (
      !product ||
      this.isBusy() ||
      !this.canWithdrawProduct(product)
    ) {
      return;
    }

    this.withdrawing.set(true);

    this.errorMessage.set('');

    this.successMessage.set('');

    this.sellerProductService
      .deleteProduct(product.id)
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.withdrawing.set(false);

        })

      )
      .subscribe({

        next: response => {

          this.withdrawing.set(false);

          this.showWithdrawDialog.set(false);

          this.selectedProduct.set(null);

          this.successMessage.set(

            response.message ||
            'Product withdrawn successfully.'

          );

          // Move to the previous page if the
          // withdrawn product was the final
          // item in the current filtered page.

          const status = this.selectedStatus();

          if (
            status !== 'All' &&
            status !== 'Withdrawn' &&
            this.products().length === 1 &&
            this.page() > 1
          ) {

            this.page.update(
              current => current - 1
            );

          }

          this.loadProducts();

        },

        error: error => {

          this.withdrawing.set(false);

          this.showWithdrawDialog.set(false);

          this.selectedProduct.set(null);

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              'Unable to withdraw this product.'
            )

          );

        }

      });

  }

  // ==========================================
  // PRODUCT APPROVAL STATUS CLASS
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
  // PRODUCT ACTIVE STATE
  // ==========================================

  isProductActive(product: SellerProduct): boolean {

    return (

      product.isActive &&
      product.approvalStatus === 'Approved'

    );

  }

  // ==========================================
  // FEATURED PRODUCT
  // ==========================================

  isFeaturedProduct(
    product: SellerProduct
  ): boolean {

    if (
      !product.isFeatured ||
      !this.isProductActive(product)
    ) {
      return false;
    }

    if (!product.featuredUntilUtc) {
      return true;
    }

    const expiry = Date.parse(
      product.featuredUntilUtc
    );

    return (
      Number.isFinite(expiry) &&
      expiry > Date.now()
    );

  }

  // ==========================================
  // STOCK STATUS
  // ==========================================

  getStockClass(quantity: number): string {

    if (quantity <= 0) {
      return 'stock-out';
    }

    if (quantity <= 5) {
      return 'stock-low';
    }

    return 'stock-available';

  }

  getStockLabel(quantity: number): string {

    if (quantity <= 0) {
      return 'Out of Stock';
    }

    if (quantity <= 5) {
      return 'Low Stock';
    }

    return 'In Stock';

  }

  // ==========================================
  // NORMALIZE APPROVAL STATUS
  // ==========================================

  private normalizeStatus(
    status: string | null
  ): ProductStatusFilter {

    const normalized =
      status?.trim().toLowerCase();

    return this.approvalStatuses.find(

      item =>
        item.toLowerCase() === normalized

    ) ?? 'All';

  }

  // ==========================================
  // API ERROR HANDLING
  // ==========================================

  private getErrorMessage(
    error: any,
    fallback: string
  ): string {

    if (error instanceof TimeoutError) {

      return 'The server is taking too long to respond. Refresh your products before retrying.';

    }

    switch (error?.status) {

      case 0:

        return 'Unable to connect to the server. Please check your connection.';

      case 401:

        return 'Your session has expired. Please log in again.';

      case 403:

        return 'Your seller account is not authorized to perform this operation.';

      case 404:

        return 'The requested product or resource could not be found.';

      case 409:

        return error.error?.message ||
          'The product status has changed. Please refresh your products.';

      default:

        return error?.error?.message ||
          error?.error?.detail ||
          fallback;

    }

  }

  // ==========================================
  // DISMISS MESSAGES
  // ==========================================

  dismissError(): void {

    this.errorMessage.set('');

  }

  dismissSuccess(): void {

    this.successMessage.set('');

  }

  // ==========================================
  // BACK TO DASHBOARD
  // ==========================================

  backToDashboard(): void {

    if (this.withdrawing()) {
      return;
    }

    this.router.navigate([
      '/seller/dashboard'
    ]);

  }

}
