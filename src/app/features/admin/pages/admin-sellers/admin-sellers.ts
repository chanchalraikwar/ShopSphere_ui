import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  ChangeDetectorRef,
  DestroyRef,
  inject
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import {
  AdminSellersService,
  SellerApplication
} from '../../services/admin-sellers.service';

@Component({
  selector: 'app-admin-sellers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-sellers.html',
  styleUrl: './admin-sellers.css'
})
export class AdminSellers implements OnInit {

  private readonly sellerService =
    inject(AdminSellersService);

  private readonly cdr =
    inject(ChangeDetectorRef);

  private readonly destroyRef =
    inject(DestroyRef);

  applications: SellerApplication[] = [];

  loading = false;
  processing = false;

  errorMessage = '';
  successMessage = '';

  selectedStatus = 'Pending';

  page = 1;
  pageSize = 10;
  totalCount = 0;

  rejectingSellerId: string | null = null;
  rejectionReason = '';

  readonly statuses = [
    'All',
    'Pending',
    'Approved',
    'Rejected',
    'Suspended'
  ];

  ngOnInit(): void {
    console.log('AdminSellers component initialized');

    this.loadApplications();
  }

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.totalCount / this.pageSize)
    );
  }

  // LOAD SELLER APPLICATIONS

  loadApplications(): void {

    if (this.loading) return;

    this.loading = true;
    this.errorMessage = '';

    this.cdr.markForCheck();

    console.log('Loading seller applications', {
      status: this.selectedStatus,
      page: this.page,
      pageSize: this.pageSize
    });

    this.sellerService
      .getApplications(
        this.selectedStatus,
        this.page,
        this.pageSize
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: (response) => {

          console.log(
            'Seller applications response:',
            response
          );

          this.applications =
            Array.isArray(response?.items)
              ? response.items
              : [];

          this.totalCount =
            response?.totalCount ?? 0;

          this.page =
            response?.page ?? this.page;

          console.log(
            'Applications loaded:',
            this.applications.length
          );

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Failed to load seller applications:',
            error
          );

          this.applications = [];
          this.totalCount = 0;

          this.errorMessage =
            error?.error?.message ||
            'Unable to load seller applications. Please try again.';

          this.cdr.markForCheck();
        }
      });
  }

  // STATUS FILTER

  onStatusChange(status: string): void {

    if (this.loading || this.processing) return;

    this.selectedStatus = status;
    this.page = 1;

    this.loadApplications();
  }

  // PAGINATION

  previousPage(): void {

    if (
      this.page > 1 &&
      !this.loading &&
      !this.processing
    ) {
      this.page--;

      this.loadApplications();
    }
  }

  nextPage(): void {

    if (
      this.page < this.totalPages &&
      !this.loading &&
      !this.processing
    ) {
      this.page++;

      this.loadApplications();
    }
  }

  // APPROVE SELLER

  approveSeller(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    if (!seller?.id) {
      this.errorMessage = 'Invalid seller application.';
      this.cdr.markForCheck();
      return;
    }

    const confirmed = window.confirm(
      `Approve ${seller.businessName} as a ShopSphere seller?`
    );

    if (!confirmed) return;

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.sellerService
      .approve(seller.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.processing = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: () => {

          this.successMessage =
            `${seller.businessName} has been approved successfully.`;

          this.loadApplications();

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Seller approval failed:',
            error
          );

          this.errorMessage =
            error?.error?.message ||
            'Unable to approve this seller.';

          this.cdr.markForCheck();
        }
      });
  }

  // START REJECTION

  startReject(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    this.rejectingSellerId = seller.id;
    this.rejectionReason = '';
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();
  }

  // CANCEL REJECTION

  cancelReject(): void {

    this.rejectingSellerId = null;
    this.rejectionReason = '';

    this.cdr.markForCheck();
  }

  // CONFIRM REJECTION

  confirmReject(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    const reason = this.rejectionReason.trim();

    if (!seller?.id) {

      this.errorMessage =
        'Invalid seller application.';

      this.cdr.markForCheck();

      return;
    }

    if (reason.length < 5) {

      this.errorMessage =
        'Please enter a rejection reason of at least 5 characters.';

      this.cdr.markForCheck();

      return;
    }

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.sellerService
      .reject(seller.id, reason)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.processing = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: () => {

          this.successMessage =
            `${seller.businessName} application has been rejected successfully.`;

          this.rejectingSellerId = null;
          this.rejectionReason = '';

          this.loadApplications();

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Seller rejection failed:',
            error
          );

          this.errorMessage =
            error?.error?.message ||
            'Unable to reject this seller application.';

          this.cdr.markForCheck();
        }
      });
  }

  // STATUS CSS CLASS

  getStatusClass(status: string): string {

    switch (String(status ?? '').toLowerCase()) {

      case 'approved':
        return 'status-approved';

      case 'rejected':
        return 'status-rejected';

      case 'suspended':
        return 'status-suspended';

      default:
        return 'status-pending';
    }
  }
}