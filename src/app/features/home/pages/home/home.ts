
import {
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductService } from '../../../../core/services/product.service';
import { CartService } from '../../../cart/services/cart.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    FormsModule,
    RouterLink
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit {

  private readonly productService = inject(ProductService);
  private readonly cartService = inject(CartService);

  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal('All');
  readonly notification = signal('');

  readonly categories = computed(() => [
    ...new Set(
      this.products()
        .map(product => product.category)
        .filter(Boolean)
    )
  ]);

  readonly visibleProducts = computed(() => {
    const category = this.selectedCategory();

    return category === 'All'
      ? this.products()
      : this.products().filter(
          product => product.category === category
        );
  });

  readonly featuredProducts = computed(() =>
    this.products().slice(0, 5)
  );

  readonly heroProducts = computed(() =>
    this.products().slice(0, 3)
  );

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(search = ''): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.productService.getProducts({
      search,
      page: 1,
      pageSize: 12
    }).subscribe({
      next: (response: ProductResponse) => {
        this.products.set(
          (response.items ?? []).filter(
            product => product.isActive
          )
        );

        this.selectedCategory.set('All');
        this.loading.set(false);
      },

      error: error => {
        console.error('Homepage products API error:', error);

        this.errorMessage.set(
          'Unable to load products. Please try again.'
        );

        this.loading.set(false);
      }
    });
  }

  searchProducts(event?: Event): void {
    event?.preventDefault();

    this.loadProducts(this.searchTerm().trim());
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  resetProducts(): void {
    this.searchTerm.set('');
    this.selectedCategory.set('All');
    this.loadProducts();
  }

  addToCart(product: Product): void {
    if (!product.isActive || product.stockQuantity <= 0) {
      this.notification.set(
        'This product is currently out of stock.'
      );
      return;
    }

    this.cartService.addToCart(product);

    this.notification.set(
      `${product.name} added to your cart!`
    );
  }

  dismissNotification(): void {
    this.notification.set('');
  }

  categoryImage(category: string): string {
    const value = category.toLowerCase();
    if (value.includes('electronic')) return 'images/headphones.jpg';
    if (value.includes('fashion') || value.includes('cloth')) return 'images/running-shoes.jpg';
    if (value.includes('home')) return 'images/desk-lamp.jpg';
    if (value.includes('sport') || value.includes('fitness')) return 'images/yoga-mat.jpg';
    return 'images/horizon-placeholder.svg';
  }

  getCategoryIcon(category: string): string {
    const value = category.toLowerCase();

    if (value.includes('electronic')) return '⌘';
    if (value.includes('fashion')) return '◈';
    if (value.includes('cloth')) return '◈';
    if (value.includes('home')) return '⌂';
    if (value.includes('sport')) return '⚡';
    if (value.includes('beauty')) return '✦';
    if (value.includes('accessor')) return '◇';

    return '✧';
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;

    if (!image.src.endsWith('/images/horizon-placeholder.svg')) image.src = 'images/horizon-placeholder.svg';
  }
}
