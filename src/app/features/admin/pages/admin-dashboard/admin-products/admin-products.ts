import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

 
import { Product } from '../../../../../core/models/product.model';
import { ProductService } from '../../../../../core/services/product.service';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './admin-products.html',
  styleUrl: './admin-products.scss'
})
export class AdminProducts implements OnInit {
  private readonly productService = inject(ProductService);

  products: Product[] = [];
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading = true;
    this.errorMessage = '';

    this.productService.getProducts({
      page: 1,
      pageSize: 100,
      sortBy: 'newest'
    }).subscribe({
      next: response => {
        this.products = response.items;
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Unable to load products.';
        this.loading = false;
      }
    });
  }

  deleteProduct(product: Product): void {
    const confirmed = confirm(
      `Are you sure you want to remove "${product.name}"?`
    );

    if (!confirmed) return;

    this.productService.deleteProduct(product.id).subscribe({
      next: () => this.loadProducts(),
      error: () => {
        this.errorMessage = 'Unable to delete this product.';
      }
    });
  }

  onImageError(event: Event): void {
    (event.target as HTMLImageElement).src =
      'https://placehold.co/100x100?text=Product';
  }
}