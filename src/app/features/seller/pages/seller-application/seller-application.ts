
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import {
  SellerService,
  SellerApplicationRequest,
  SellerApplicationResponse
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

  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';
  application: SellerApplicationResponse | null = null;

  form: SellerApplicationRequest = {
    businessName: '',
    businessEmail: '',
    phoneNumber: '',
    address: '',
    city: '',
    province: '',
    postalCode: '',
    country: 'Canada'
  };

  ngOnInit(): void {
    this.loadApplication();
  }

  loadApplication(): void {
    this.loading = true;
    this.errorMessage = '';

    this.sellerService.getMyApplication().subscribe({
      next: response => {
        this.application = response;
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;

        // A 404 means the customer has not applied yet.
        if (error.status === 404) {
          this.application = null;
          return;
        }

        this.errorMessage =
          error.status === 401
            ? 'Please log in again to continue.'
            : 'Unable to load your seller application.';
      }
    });
  }

  submitApplication(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (
      !this.form.businessName.trim() ||
      !this.form.businessEmail.trim() ||
      !this.form.phoneNumber.trim() ||
      !this.form.address.trim() ||
      !this.form.city.trim() ||
      !this.form.province.trim() ||
      !this.form.postalCode.trim()
    ) {
      this.errorMessage = 'Please complete all required fields.';
      return;
    }

    this.submitting = true;

    this.sellerService.registerApplication(this.form).subscribe({
      next: response => {
        this.application = response;
        this.submitting = false;
        this.successMessage =
          'Your seller application has been submitted successfully.';
      },
      error: (error: HttpErrorResponse) => {
        this.submitting = false;

        this.errorMessage =
          error.error?.message ||
          (error.status === 409
            ? 'You already have a seller application.'
            : error.status === 403
              ? 'Only customer accounts can apply to become sellers.'
              : 'Unable to submit your application. Please try again.');
      }
    });
  }

  get statusClass(): string {
    return (this.application?.status || '').toLowerCase();
  }
}
