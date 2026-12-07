import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../../../core/services/product.service';
import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductCard } from '../../components/product-card/product-card';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ProductCard],
  templateUrl: './product-list.html',
  styleUrl: './product-list.scss'
})
export class ProductList implements OnInit {

  private readonly productService = inject(ProductService);
  private readonly cdr = inject(ChangeDetectorRef);
 private readonly route = inject(ActivatedRoute);
  products: Product[] = [];

  search = '';
  category = '';
  sortBy = 'newest';

  minPrice: number | null = null;
  maxPrice: number | null = null;
  availableOnly = false;

  page = 1;
  pageSize = 12;

  totalItems = 0;
  totalPages = 0;

  loading = false;
  error = '';

  readonly categories = [
    'Electronics',
    'Fashion',
    'Home',
    'Sports'
  ];

  get filteredProducts(): Product[] {
    return this.products.filter(product => {
      const matchesMinPrice =
        this.minPrice === null ||
        product.price >= this.minPrice;

      const matchesMaxPrice =
        this.maxPrice === null ||
        product.price <= this.maxPrice;

      const matchesAvailability =
        !this.availableOnly ||
        product.stockQuantity > 0;

      return (
        matchesMinPrice &&
        matchesMaxPrice &&
        matchesAvailability
      );
    });
  }

  get hasActiveFilters(): boolean {
    return Boolean(
      this.category ||
      this.search.trim() ||
      this.minPrice !== null ||
      this.maxPrice !== null ||
      this.availableOnly
    );
  }

ngOnInit(): void {
  this.route.queryParamMap.subscribe(params => {
    this.search = params.get('search') ?? '';

    const requestedCategory = params.get('category') ?? '';

    this.category = this.categories.includes(requestedCategory)
      ? requestedCategory
      : '';

    this.page = 1;
    this.loadProducts();
  });
}

  loadProducts(): void {
    this.loading = true;
    this.error = '';

    this.productService.getProducts({
      search: this.search,
      category: this.category,
      sortBy: this.sortBy,
      page: this.page,
      pageSize: this.pageSize
    }).subscribe({

      next: (response: ProductResponse) => {
        this.products = response.items ?? [];
        this.totalItems = response.totalItems ?? 0;
        this.totalPages = response.totalPages ?? 0;

        this.loading = false;
        this.cdr.detectChanges();
      },

      error: (err) => {
        console.error('Product loading failed:', err);

        this.products = [];
        this.totalItems = 0;
        this.totalPages = 0;
        this.error = 'Unable to load products. Please try again.';
        this.loading = false;

        this.cdr.detectChanges();
      }
    });
  }

  searchProducts(): void {
    this.page = 1;
    this.loadProducts();
  }

  changeCategory(category: string): void {
    this.category = category;
    this.page = 1;
    this.loadProducts();
  }

  changeSort(sort: string): void {
    this.sortBy = sort;
    this.page = 1;
    this.loadProducts();
  }

  applyLocalFilters(): void {
    this.cdr.detectChanges();
  }

  clearFilters(): void {
    this.search = '';
    this.category = '';
    this.minPrice = null;
    this.maxPrice = null;
    this.availableOnly = false;
    this.page = 1;

    this.loadProducts();
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.page = page;
      this.loadProducts();

      const productsSection = document.getElementById('products');
      productsSection?.scrollIntoView({ behavior: 'smooth' });
    }
  }
}