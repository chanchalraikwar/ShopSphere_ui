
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

import { Router } from '@angular/router';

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
  AdminProductService
} from '../../../../core/services/admin-product.service';

import {
  Product,
  ProductApprovalStatus
} from '../../../../core/models/product.model';

import {
  AdminProductQuery
} from '../../../../core/models/seller-product.model';

type ProductStatusFilter =
  ProductApprovalStatus | 'All';

type ReviewAction =
  'Approve' | 'Reject';

@Component({
  selector: 'app-admin-product-approvals',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  styleUrl: './admin-product-approvals.scss',
  templateUrl: './admin-product-approvals.html'
})
export class AdminProductApprovals implements OnInit {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly adminProductService =
    inject(AdminProductService);

  private readonly router = inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly requestTimeout = 30000;

  private readonly loadRequests =
    new Subject<AdminProductQuery>();

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly loading = signal(true);

  readonly reviewing = signal(false);

  readonly detailsLoading = signal(false);

  readonly errorMessage = signal('');

  readonly successMessage = signal('');

  readonly dialogError = signal('');

  readonly products = signal<Product[]>([]);

  readonly selectedProduct =
    signal<Product | null>(null);

  readonly showReviewDialog = signal(false);

  readonly showDetailsDialog = signal(false);

  readonly reviewAction =
    signal<ReviewAction>('Approve');

  readonly rejectionReason = signal('');

  // ==========================================
  // FILTERS
  // ==========================================

  readonly search = signal('');

  readonly selectedStatus =
    signal<ProductStatusFilter>('Pending');

  readonly approvalStatuses: ProductStatusFilter[] = [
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
    this.loading() ||
    this.reviewing() ||
    this.detailsLoading()
  );

  readonly hasProducts = computed(() =>
    this.products().length > 0
  );

  readonly canGoPrevious = computed(() =>
    this.page() > 1 &&
    !this.isBusy()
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

  readonly lastItem = computed(() =>
    Math.min(
      this.page() * this.pageSize(),
      this.totalCount()
    )
  );

  readonly visiblePages = computed(() => {

    const currentPage = this.page();

    const totalPages = this.totalPages();

    if (totalPages <= 0) {
      return [];
    }

    const start = Math.max(
      1,
      Math.min(
        currentPage - 2,
        totalPages - 4
      )
    );

    const end = Math.min(
      totalPages,
      start + 4
    );

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index
    );

  });

  readonly isApproveAction = computed(() =>
    this.reviewAction() === 'Approve'
  );

  readonly isRejectAction = computed(() =>
    this.reviewAction() === 'Reject'
  );

  readonly rejectionReasonLength = computed(() =>
    this.rejectionReason().length
  );

  readonly canSubmitReview = computed(() => {

    const product = this.selectedProduct();

    if (
      !product ||
      this.isBusy() ||
      !this.canReviewProduct(product)
    ) {
      return false;
    }

    if (this.isRejectAction()) {

      const reason =
        this.rejectionReason().trim();

      return (
        reason.length > 0 &&
        reason.length <= 1000
      );

    }

    return true;

  });

  readonly reviewDialogTitle = computed(() =>
    this.isApproveAction()
      ? 'Approve Product'
      : 'Reject Product'
  );

  readonly reviewButtonText = computed(() => {

    if (this.reviewing()) {

      return this.isApproveAction()
        ? 'Approving Product...'
        : 'Rejecting Product...';

    }

    return this.isApproveAction()
      ? 'Approve Product'
      : 'Reject Product';

  });

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    this.initializeProductLoader();

    this.loadProducts();

  }

  // ==========================================
  // PRODUCT LOADER
  // ==========================================

  private initializeProductLoader(): void {

    this.loadRequests
      .pipe(

        switchMap(query => {

          this.loading.set(true);

          this.errorMessage.set('');

          return this.adminProductService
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
                    'Unable to load marketplace products.'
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

        this.page.set(
          response.page ?? 1
        );

        this.pageSize.set(
          response.pageSize ?? 10
        );

      });

  }

  // ==========================================
  // LOAD PRODUCTS
  // ==========================================

  loadProducts(): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    const query: AdminProductQuery = {

      search:
        this.search().trim(),

      approvalStatus:
        this.selectedStatus(),

      page:
        this.page(),

      pageSize:
        this.pageSize()

    };

    this.loadRequests.next(query);

  }

  refreshProducts(): void {

    if (this.isBusy()) {
      return;
    }

    this.successMessage.set('');

    this.loadProducts();

  }

  // ==========================================
  // SEARCH
  // ==========================================

  onSearchChange(value: string): void {

    this.search.set(value);

  }

  searchProducts(): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    this.page.set(1);

    this.successMessage.set('');

    this.loadProducts();

  }

  clearSearch(): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    this.search.set('');

    this.page.set(1);

    this.loadProducts();

  }

  // ==========================================
  // STATUS FILTER
  // ==========================================

  onStatusChange(status: string): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    const normalizedStatus =
      this.normalizeStatus(status);

    if (
      normalizedStatus ===
      this.selectedStatus()
    ) {
      return;
    }

    this.selectedStatus.set(
      normalizedStatus
    );

    this.page.set(1);

    this.successMessage.set('');

    this.loadProducts();

  }

  resetFilters(): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    this.search.set('');

    this.selectedStatus.set('Pending');

    this.page.set(1);

    this.pageSize.set(10);

    this.successMessage.set('');

    this.loadProducts();

  }

  private normalizeStatus(
    status: string
  ): ProductStatusFilter {

    return this.approvalStatuses.find(
      item =>
        item.toLowerCase() ===
        status.trim().toLowerCase()
    ) ?? 'Pending';

  }

  // ==========================================
  // PAGINATION
  // ==========================================

  onPageSizeChange(
    value: number | string
  ): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    const size = Number(value);

    if (
      !this.pageSizeOptions.includes(size)
    ) {
      return;
    }

    this.pageSize.set(size);

    this.page.set(1);

    this.loadProducts();

  }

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
  // PRODUCT REVIEW PERMISSIONS
  // ==========================================

  isSellerProduct(
    product: Product
  ): boolean {

    return !!product.sellerId?.trim();

  }

  isPlatformProduct(
    product: Product
  ): boolean {

    return !this.isSellerProduct(product);

  }

  canReviewProduct(
    product: Product
  ): boolean {

    return (

      this.isSellerProduct(product) &&

      product.approvalStatus === 'Pending'

    );

  }

  // ==========================================
  // VIEW PRODUCT DETAILS
  // ==========================================

  openProductDetails(
    product: Product
  ): void {

    if (this.isBusy()) {
      return;
    }

    this.errorMessage.set('');

    this.selectedProduct.set(product);

    this.showReviewDialog.set(false);

    this.showDetailsDialog.set(true);

    this.detailsLoading.set(true);

    this.dialogError.set('');

    this.adminProductService
      .getProductById(product.id)
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.detailsLoading.set(false);

        })

      )
      .subscribe({

        next: response => {

          this.selectedProduct.set(
            response
          );

        },

        error: error => {

          this.dialogError.set(

            this.getErrorMessage(
              error,
              'Unable to load the latest product details.'
            )

          );

        }

      });

  }

  closeProductDetails(): void {

    if (
      this.reviewing() ||
      this.detailsLoading()
    ) {
      return;
    }

    this.showDetailsDialog.set(false);

    this.selectedProduct.set(null);

    this.dialogError.set('');

  }

  // ==========================================
  // APPROVE PRODUCT DIALOG
  // ==========================================

  openApproveDialog(
    product: Product
  ): void {

    this.openReviewDialog(
      product,
      'Approve'
    );

  }

  // ==========================================
  // REJECT PRODUCT DIALOG
  // ==========================================

  openRejectDialog(
    product: Product
  ): void {

    this.openReviewDialog(
      product,
      'Reject'
    );

  }

  // ==========================================
  // OPEN REVIEW DIALOG
  // ==========================================

  private openReviewDialog(
    product: Product,
    action: ReviewAction
  ): void {

    if (this.isBusy()) {
      return;
    }

    if (!this.canReviewProduct(product)) {

      this.errorMessage.set(
        'Only pending seller products can be reviewed.'
      );

      return;

    }

    this.errorMessage.set('');

    this.successMessage.set('');

    this.dialogError.set('');

    this.showDetailsDialog.set(false);

    this.selectedProduct.set(product);

    this.reviewAction.set(action);

    this.rejectionReason.set('');

    this.showReviewDialog.set(true);

  }

  // ==========================================
  // REJECTION REASON
  // ==========================================

  onRejectionReasonChange(
    value: string
  ): void {

    if (this.reviewing()) {
      return;
    }

    this.rejectionReason.set(value);

    this.dialogError.set('');

  }

  // ==========================================
  // CLOSE REVIEW DIALOG
  // ==========================================

  closeReviewDialog(): void {

    if (this.reviewing()) {
      return;
    }

    this.showReviewDialog.set(false);

    this.selectedProduct.set(null);

    this.rejectionReason.set('');

    this.dialogError.set('');

  }

  // ==========================================
  // CONFIRM REVIEW
  // ==========================================

  confirmReview(): void {

    const product =
      this.selectedProduct();

    if (
      !product ||
      this.isBusy()
    ) {
      return;
    }

    this.dialogError.set('');

    if (!this.canReviewProduct(product)) {

      this.dialogError.set(
        'This product is no longer eligible for review.'
      );

      return;

    }

    const approve =
      this.isApproveAction();

    const reason =
      this.rejectionReason().trim();

    if (!approve && !reason) {

      this.dialogError.set(
        'Please provide a rejection reason.'
      );

      return;

    }

    if (!approve && reason.length > 1000) {

      this.dialogError.set(
        'Rejection reason cannot exceed 1000 characters.'
      );

      return;

    }

    this.reviewing.set(true);

    this.errorMessage.set('');

    this.successMessage.set('');

    // Preserve the original update timestamp.
    // The backend uses it to detect stale reviews.

    const expectedUpdatedAt =
      product.updatedAt ?? null;

    const request$ = approve

      ? this.adminProductService
          .approveProduct(
            product.id,
            expectedUpdatedAt
          )

      : this.adminProductService
          .rejectProduct(
            product.id,
            reason,
            expectedUpdatedAt
          );

    request$
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.reviewing.set(false);

        })

      )
      .subscribe({

        next: response => {

          this.reviewing.set(false);

          this.showReviewDialog.set(false);

          this.selectedProduct.set(null);

          this.rejectionReason.set('');

          this.dialogError.set('');

          this.successMessage.set(

            response.message ||

            (
              approve

                ? 'Product approved successfully.'

                : 'Product rejected successfully.'
            )

          );

          // If the reviewed product was the
          // last matching item on this page,
          // move back one page when necessary.

          if (

            this.selectedStatus() === 'Pending' &&

            this.products().length === 1 &&

            this.page() > 1

          ) {

            this.page.update(
              value => value - 1
            );

          }

          this.loadProducts();

        },

        error: error => {

          this.reviewing.set(false);

          // A timeout or conflict can indicate
          // that the product state has changed.
          // Close the dialog and reload before
          // allowing another review.

          if (

            error instanceof TimeoutError ||

            error?.status === 409 ||

            error?.status === 404 ||

            error?.status === 0

          ) {

            this.closeReviewDialog();

            const message =
              this.getErrorMessage(
                error,
                'Unable to confirm the product review.'
              );

            this.loadProducts();

            this.errorMessage.set(message);

            return;

          }

          this.dialogError.set(

            this.getErrorMessage(
              error,
              'Unable to review this product.'
            )

          );

        }

      });

  }

  // ==========================================
  // PRODUCT STATUS
  // ==========================================

  getProductStatus(
    product: Product
  ): string {

    if (product.approvalStatus) {

      return product.approvalStatus;

    }

    // Legacy platform products may not have
    // an explicit approval status.

    if (this.isPlatformProduct(product)) {

      return 'Approved';

    }

    return 'Unknown';

  }

  getStatusClass(
    status?: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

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

  getStatusDescription(
    product: Product
  ): string {

    switch (
      this.getProductStatus(product)
    ) {

      case 'Pending':

        return 'Waiting for administrator review.';

      case 'Approved':

        return 'Product has been approved.';

      case 'Rejected':

        return 'Seller must correct and resubmit the product.';

      case 'Suspended':

        return 'Product is suspended.';

      case 'Withdrawn':

        return 'Product has been withdrawn by the seller.';

      default:

        return 'Product approval status is unavailable.';

    }

  }

  // ==========================================
  // PRODUCT VISIBILITY
  // ==========================================

  isProductActive(
    product: Product
  ): boolean {

    return (

      product.isActive &&

      this.getProductStatus(product) ===
        'Approved'

    );

  }

  isFeaturedProduct(
    product: Product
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
  // INVENTORY
  // ==========================================

  getStockClass(
    quantity: number
  ): string {

    if (quantity <= 0) {
      return 'stock-out';
    }

    if (quantity <= 5) {
      return 'stock-low';
    }

    return 'stock-available';

  }

  getStockLabel(
    quantity: number
  ): string {

    if (quantity <= 0) {
      return 'Out of Stock';
    }

    if (quantity <= 5) {
      return 'Low Stock';
    }

    return 'In Stock';

  }

  // ==========================================
  // PRODUCT SOURCE
  // ==========================================

  getProductSource(
    product: Product
  ): string {

    return this.isSellerProduct(product)

      ? 'Marketplace Seller'

      : 'ShopSphere';

  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  private getErrorMessage(
    error: any,
    fallback: string
  ): string {

    if (error instanceof TimeoutError) {

      return 'The server response timed out. Refresh the product list and verify the current status before retrying.';

    }

    switch (error?.status) {

      case 0:

        return 'Unable to connect to the server. Verify the current product status before retrying a review.';

      case 400:

        return error.error?.message ||

          'The submitted product review is invalid.';

      case 401:

        return 'Your session has expired. Please log in again.';

      case 403:

        return 'You are not authorized to review marketplace products.';

      case 404:

        return 'The requested product could not be found.';

      case 409:

        return error.error?.message ||

          'The product has changed since it was loaded. Review the latest product information before continuing.';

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

  dismissDialogError(): void {

    this.dialogError.set('');

  }

  // ==========================================
  // NAVIGATION
  // ==========================================

  backToDashboard(): void {

    if (this.isBusy()) {
      return;
    }

    void this.router.navigate([
      '/admin'
    ]);

  }

}
