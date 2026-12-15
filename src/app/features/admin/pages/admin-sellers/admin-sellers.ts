
import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';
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

  private readonly sellerService = inject(AdminSellersService);
  private readonly cdr = inject(ChangeDetectorRef);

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
    this.loadApplications();
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  loadApplications(): void {
    this.loading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.sellerService.getApplications(
      this.selectedStatus,
      this.page,
      this.pageSize
    )
    .pipe(
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    )
    .subscribe({
      next: (response) => {
        console.log('Seller applications response:', response);

        this.applications = response?.items ?? [];
        this.totalCount = response?.totalCount ?? 0;
        this.page = response?.page ?? 1;

        console.log('Applications loaded:', this.applications.length);

        this.cdr.detectChanges();
      },

      error: (error) => {
        console.error('Failed to load seller applications:', error);

        this.applications = [];
        this.totalCount = 0;

        this.errorMessage =
          error.error?.message ||
          'Unable to load seller applications. Please try again.';

        this.cdr.detectChanges();
      }
    });
  }

  onStatusChange(status: string): void {
    this.selectedStatus = status;
    this.page = 1;
    this.loadApplications();
  }

  previousPage(): void {
    if (this.page > 1 && !this.loading) {
      this.page--;
      this.loadApplications();
    }
  }

  nextPage(): void {
    if (this.page < this.totalPages && !this.loading) {
      this.page++;
      this.loadApplications();
    }
  }

  approveSeller(seller: SellerApplication): void {
    if (this.processing) return;

    const confirmed = window.confirm(
      `Approve ${seller.businessName} as a ShopSphere seller?`
    );

    if (!confirmed) return;

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.sellerService.approve(seller.id)
      .pipe(finalize(() => {
        this.processing = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: () => {
          this.successMessage =
            `${seller.businessName} has been approved successfully.`;

          this.loadApplications();
        },
        error: (error) => {
          console.error('Seller approval failed:', error);

          this.errorMessage =
            error.error?.message || 'Unable to approve this seller.';

          this.cdr.detectChanges();
        }
      });
  }

  startReject(seller: SellerApplication): void {
    this.rejectingSellerId = seller.id;
    this.rejectionReason = '';
    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelReject(): void {
    this.rejectingSellerId = null;
    this.rejectionReason = '';
  }

  confirmReject(seller: SellerApplication): void {
    const reason = this.rejectionReason.trim();

    if (reason.length < 5) {
      this.errorMessage =
        'Please enter a rejection reason of at least 5 characters.';
      return;
    }

    if (this.processing) return;

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.sellerService.reject(seller.id, reason)
      .pipe(finalize(() => {
        this.processing = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: () => {
          this.successMessage =
            `${seller.businessName} application has been rejected successfully.`;

          this.rejectingSellerId = null;
          this.rejectionReason = '';

          this.loadApplications();
        },
        error: (error) => {
          console.error('Seller rejection failed:', error);

          this.errorMessage =
            error.error?.message ||
            'Unable to reject this seller application.';

          this.cdr.detectChanges();
        }
      });
  }

  getStatusClass(status: string): string {
    switch ((status || '').toLowerCase()) {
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
