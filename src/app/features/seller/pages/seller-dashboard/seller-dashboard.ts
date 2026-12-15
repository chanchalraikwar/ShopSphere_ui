
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  SellerService,
  SellerApplicationResponse
} from '../../services/seller.service';

import { AuthService } from '../../../auth/services/auth.service';

@Component({
  selector: 'app-seller-dashboard',
  standalone: true,
  imports: [CommonModule ],
  templateUrl: './seller-dashboard.html',
  styleUrl: './seller-dashboard.css'
})
export class SellerDashboard implements OnInit {

  private readonly sellerService = inject(SellerService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  loading = true;
  errorMessage = '';

  application: SellerApplicationResponse | null = null;

  get businessName(): string {
    return this.application?.businessName || 'My Business';
  }

  ngOnInit(): void {
    this.loadSellerDashboard();
  }

  loadSellerDashboard(): void {
    this.loading = true;
    this.errorMessage = '';

    this.sellerService.getMyApplication()
      .pipe(finalize(() => this.loading = false))
      .subscribe({
        next: response => {
          this.application = response;

          if (!response) {
            this.router.navigate(['/seller/apply']);
            return;
          }

          if (response.status !== 'Approved') {
            this.router.navigate(['/seller/apply']);
          }
        },
        error: error => {
          this.errorMessage =
            error.error?.detail ||
            'Unable to load your seller dashboard.';
        }
      });
  }

  logout(): void {
    this.authService.logout();
  }
}
