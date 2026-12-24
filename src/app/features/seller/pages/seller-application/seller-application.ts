import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  ChangeDetectorRef,
  DestroyRef,
  computed,
  inject
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import {
  finalize,
  timeout,
  TimeoutError
} from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../../auth/services/auth.service';

import {
  SellerService,
  SellerApplicationRequest,
  SellerApplicationResponse,
  EligibleCustomer
} from '../../services/seller.service';

@Component({
  selector: 'app-seller-application',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './seller-application.html',
  styleUrl: './seller-application.css'
})
export class SellerApplication implements OnInit {

  private readonly sellerService = inject(SellerService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  // AUTHENTICATION AND ROLES

  readonly currentUser = this.authService.currentUser;

  readonly isAdmin = computed(() =>
    this.currentUser()?.role?.toLowerCase() === 'admin'
  );

  readonly isCustomer = computed(() =>
    this.currentUser()?.role?.toLowerCase() === 'customer'
  );

  readonly isSeller = computed(() =>
    this.currentUser()?.role?.toLowerCase() === 'seller'
  );

  // PAGE STATE

  loading = true;
  submitting = false;
  loadFailed = false;

  errorMessage = '';
  successMessage = '';

  application: SellerApplicationResponse | null = null;

  // CUSTOMER DROPDOWN

  customers: EligibleCustomer[] = [];

  selectedCustomerId = '';

  get selectedCustomer(): EligibleCustomer | undefined {
    return this.customers.find(
      customer => customer.id === this.selectedCustomerId
    );
  }

  // APPLICATION FORM

  form: SellerApplicationRequest = this.createEmptyForm();

  private createEmptyForm(): SellerApplicationRequest {
    return {
      businessName: '',
      businessEmail: '',
      phoneNumber: '',
      address: '',
      city: '',
      province: '',
      postalCode: '',
      country: 'Canada'
    };
  }

  // INITIALIZATION

  ngOnInit(): void {
    this.initializePage();
  }

  initializePage(): void {

    if (this.isAdmin()) {
      this.loadEligibleCustomers();
    } else {
      this.loadApplication();
    }
  }

  // ADMIN: LOAD ELIGIBLE CUSTOMERS

  loadEligibleCustomers(): void {

    this.loading = true;
    this.loadFailed = false;
    this.errorMessage = '';

    this.customers = [];
    this.selectedCustomerId = '';

    this.cdr.markForCheck();

    this.sellerService
      .getEligibleCustomers()
      .pipe(
        timeout(60000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: response => {

          this.customers = Array.isArray(response)
            ? response
            : [];

          console.log(
            'Eligible customer count:',
            this.customers.length
          );

          this.cdr.markForCheck();
        },

        error: (error: unknown) => {

          this.loadFailed = true;

          this.errorMessage = this.getErrorMessage(
            error,
            'Unable to load eligible customers.'
          );

          this.cdr.markForCheck();
        }
      });
  }

  // ADMIN: CUSTOMER SELECTION

  onCustomerChange(customerId: string): void {

    this.selectedCustomerId = customerId;

    this.errorMessage = '';
    this.successMessage = '';

    const customer = this.customers.find(
      item => item.id === customerId
    );

    // Reset details when switching customers.

    this.form = this.createEmptyForm();

    if (customer) {
      this.form.businessEmail = customer.email;
    }

    this.cdr.markForCheck();
  }

  // CUSTOMER: LOAD EXISTING APPLICATION

  loadApplication(): void {

    this.loading = true;
    this.loadFailed = false;
    this.errorMessage = '';

    this.cdr.markForCheck();

    this.sellerService
      .getMyApplication()
      .pipe(
        timeout(60000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: response => {

          this.application = response;

          this.cdr.markForCheck();
        },

        error: (error: unknown) => {

          // No existing seller application.

          if (
            error instanceof HttpErrorResponse &&
            error.status === 404
          ) {

            this.application = null;
            this.errorMessage = '';

          } else {

            this.loadFailed = true;

            this.errorMessage = this.getErrorMessage(
              error,
              'Unable to load your seller application.'
            );
          }

          this.cdr.markForCheck();
        }
      });
  }

  // SUBMIT APPLICATION

  submitApplication(): void {

    if (
      this.submitting ||
      this.loading ||
      this.loadFailed ||
      this.application
    ) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    // VALIDATE USER ROLE

    if (!this.isAdmin() && !this.isCustomer()) {

      this.errorMessage =
        'Only customer and administrator accounts can submit applications.';

      return;
    }

    // VALIDATE SELECTED CUSTOMER

    if (this.isAdmin() && !this.selectedCustomer) {

      this.errorMessage =
        'Please select an existing customer.';

      return;
    }

    // VALIDATE REQUIRED FIELDS

    if (
      !this.form.businessName.trim() ||
      !this.form.businessEmail.trim() ||
      !this.form.phoneNumber.trim() ||
      !this.form.address.trim() ||
      !this.form.city.trim() ||
      !this.form.province.trim() ||
      !this.form.postalCode.trim() ||
      !this.form.country.trim()
    ) {

      this.errorMessage =
        'Please complete all required fields.';

      return;
    }

    // VALIDATE EMAIL

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(this.form.businessEmail.trim())) {

      this.errorMessage =
        'Please enter a valid business email address.';

      return;
    }

    // PREPARE REQUEST

    const request: SellerApplicationRequest = {

      businessName: this.form.businessName.trim(),
      businessEmail: this.form.businessEmail.trim(),
      phoneNumber: this.form.phoneNumber.trim(),
      address: this.form.address.trim(),
      city: this.form.city.trim(),
      province: this.form.province.trim(),
      postalCode: this.form.postalCode.trim(),
      country: this.form.country.trim()
    };

    const adminRegistration = this.isAdmin();

    const customerName =
      this.selectedCustomer?.displayName ?? '';

    // SELECT CORRECT API

    const request$ = adminRegistration

      ? this.sellerService.registerCustomerAsSeller({
          userId: this.selectedCustomerId,
          application: request
        })

      : this.sellerService.registerApplication(request);

    this.submitting = true;

    this.cdr.markForCheck();

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.submitting = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: response => {

          this.application = response;

          this.successMessage = adminRegistration

            ? `Seller application created successfully for ${customerName}.`

            : 'Your seller application has been submitted successfully.';

          this.errorMessage = '';

          this.cdr.markForCheck();
        },

        error: (error: unknown) => {

          this.errorMessage = this.getErrorMessage(
            error,
            'Unable to submit the seller application.'
          );

          this.cdr.markForCheck();
        }
      });
  }

  // ADMIN: CREATE ANOTHER APPLICATION

  createAnotherApplication(): void {

    if (!this.isAdmin() || this.submitting) {
      return;
    }

    this.application = null;
    this.selectedCustomerId = '';

    this.form = this.createEmptyForm();

    this.errorMessage = '';
    this.successMessage = '';

    this.loadEligibleCustomers();
  }

  // CENTRALIZED ERROR HANDLING

  private getErrorMessage(
    error: unknown,
    defaultMessage: string
  ): string {

    if (error instanceof TimeoutError) {

      return 'The server is taking too long to respond. Please try again.';
    }

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:
          return 'Unable to connect to the server.';

        case 400:
          return error.error?.message ||
            'Please check the application details.';

        case 401:
          return 'Please log in again to continue.';

        case 403:
          return 'You do not have permission to perform this operation.';

        case 404:
          return 'The requested resource could not be found.';

        case 409:
          return error.error?.message ||
            'This customer already has a seller application.';

        default:
          return error.error?.message || defaultMessage;
      }
    }

    return defaultMessage;
  }

  // APPLICATION STATUS CSS CLASS

  get statusClass(): string {

    return String(
      this.application?.status ?? ''
    ).toLowerCase();
  }
}