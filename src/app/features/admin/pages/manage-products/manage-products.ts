
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { API_ORIGIN } from '../../../../core/config/api.config';
import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductService } from '../../../../core/services/product.service';

@Component({
  selector: 'app-manage-products',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CurrencyPipe
  ],
  templateUrl: './manage-products.html',
  styleUrl: './manage-products.scss'
})
export class ManageProducts implements OnInit {

  private readonly productService = inject(ProductService);
  private readonly router = inject(Router);

  private readonly apiBaseUrl = API_ORIGIN;

  private readonly fallbackImage =
    'https://placehold.co/120x120/png?text=Product';

  products: Product[] = [];

  loading = false;
  errorMessage = '';
  successMessage = '';

  searchTerm = '';
  selectedCategory = '';

  categories = [
    'Electronics',
    'Fashion',
    'Home',
    'Sports'
  ];

  currentPage = 1;
  pageSize = 12;
  totalItems = 0;
  totalPages = 0;

  deletingProductId: string | null = null;

  ngOnInit(): void {
    this.loadProducts();
    
  }

  // Load products
  loadProducts(page: number = 1): void {

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.currentPage = page;

    this.productService.getProducts({
      search: this.searchTerm.trim(),
      category: this.selectedCategory,
      page: this.currentPage,
      pageSize: this.pageSize
    }).subscribe({

      next: (response: ProductResponse) => {

        this.products = response.items ?? [];

        this.totalItems = response.totalItems ?? 0;
        this.totalPages = response.totalPages ?? 0;

        this.currentPage = response.page ?? page;
       
        this.loading = false;
      },

      error: (error) => {

        console.error('Error loading products:', error);

        this.errorMessage =
          error.error?.message ||
          'Unable to load products. Please try again.';

        this.loading = false;
      }
    });
  }

  // Search products
  applySearch(): void {
    this.loadProducts(1);
  }

  // Filter by category
  onCategoryChange(): void {
    this.loadProducts(1);
  }

  // Clear filters
  clearFilters(): void {

    this.searchTerm = '';
    this.selectedCategory = '';

    this.loadProducts(1);
  }

  // Add new product
  addProduct(): void {
    this.router.navigate(['/admin/products/new']);
  }

  // Edit product
  editProduct(product: Product): void {

    this.router.navigate([
      '/admin/products',
      product.id,
      'edit'
    ]);
  }

  // Delete product
  deleteProduct(product: Product): void {

    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) {
      return;
    }

    this.deletingProductId = product.id;

    this.errorMessage = '';
    this.successMessage = '';

    this.productService.deleteProduct(product.id).subscribe({

      next: () => {

        this.deletingProductId = null;

        this.successMessage =
          `"${product.name}" was deleted successfully.`;

        const nextPage =
          this.products.length === 1 && this.currentPage > 1
            ? this.currentPage - 1
            : this.currentPage;

        this.loadProducts(nextPage);
      },

      error: (error) => {

        console.error('Error deleting product:', error);

        this.deletingProductId = null;

        this.errorMessage =
          error.error?.message ||
          'Unable to delete product. Please try again.';
      }
    });
  }

  // Previous page
  previousPage(): void {

    if (this.currentPage > 1 && !this.loading) {
      this.loadProducts(this.currentPage - 1);
    }
  }

  // Next page
  nextPage(): void {

    if (this.currentPage < this.totalPages && !this.loading) {
      this.loadProducts(this.currentPage + 1);
    }
  }

  // Optimize Angular table rendering
  trackByProductId(index: number, product: Product): string {
    return product.id;
  }

  // Resolve product image URL
  getImageUrl(imageUrl: string | null | undefined): string {

    if (!imageUrl) {
      return this.fallbackImage;
    }

    if (/^https?:\/\//i.test(imageUrl)) {
      return imageUrl;
    }

    const normalizedPath = imageUrl.startsWith('/')
      ? imageUrl
      : `/${imageUrl}`;

    return `${this.apiBaseUrl}${normalizedPath}`;
  }

  // Handle broken images
  onImageError(event: Event): void {

    const image = event.target as HTMLImageElement;

    image.src = this.fallbackImage;
  }

  // Product stock status
  getStockStatus(quantity: number): string {

    if (quantity <= 0) {
      return 'Out of Stock';
    }

    if (quantity <= 5) {
      return 'Low Stock';
    }

    return 'In Stock';
  }

  // Product stock CSS class
  getStockClass(quantity: number): string {

    if (quantity <= 0) {
      return 'out-of-stock';
    }

    if (quantity <= 5) {
      return 'low-stock';
    }

    return 'in-stock';
  }

  // Pagination display
  get displayedPageCount(): number {
    return Math.max(this.totalPages, 1);
  }
}
