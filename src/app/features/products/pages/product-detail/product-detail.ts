
import {
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { CommonModule, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductService } from '../../../../core/services/product.service';
import { CartService } from '../../../cart/services/cart.service';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    RouterLink
  ],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss'
})
export class ProductDetail implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly productService = inject(ProductService);
  private readonly cartService = inject(CartService);

  readonly selectedImage = signal('');
  galleryImages(product: Product): string[] {
    return [...new Set([product.imageUrl, ...(product.imageUrls ?? [])].filter(Boolean))];
  }
  readonly product = signal<Product | null>(null);
  readonly relatedProducts = signal<Product[]>([]);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly quantity = signal(1);
  readonly notification = signal('');

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');

      if (id) {
        this.loadProduct(id);
      } else {
        this.loading.set(false);
        this.errorMessage.set('Product not found.');
      }
    });
  }

  loadProduct(id: string): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.product.set(null);
    this.selectedImage.set('');
    this.quantity.set(1);

    this.productService.getProductById(id).subscribe({
      next: product => {
        this.product.set(product);
        this.loading.set(false);

        this.loadRelatedProducts(product);
      },

      error: error => {
        console.error('Product detail API error:', error);

        this.errorMessage.set(
          'We could not find this product. It may have been removed or is temporarily unavailable.'
        );

        this.loading.set(false);
      }
    });
  }

  loadRelatedProducts(currentProduct: Product): void {
    this.productService.getProducts({
      page: 1,
      pageSize: 12
    }).subscribe({
      next: (response: ProductResponse) => {
        const related = (response.items ?? [])
          .filter(product =>
            product.isActive &&
            product.id !== currentProduct.id &&
            product.category === currentProduct.category
          )
          .slice(0, 4);

        this.relatedProducts.set(related);
      },

      error: error => {
        console.error('Related products API error:', error);
        this.relatedProducts.set([]);
      }
    });
  }

  increaseQuantity(): void {
    const product = this.product();

    if (!product) return;

    this.quantity.update(current =>
      Math.min(current + 1, product.stockQuantity)
    );
  }

  decreaseQuantity(): void {
    this.quantity.update(current =>
      Math.max(1, current - 1)
    );
  }

  addToCart(): void {
    const product = this.product();

    if (!product || !product.isActive || product.stockQuantity <= 0) {
      this.notification.set('This product is currently unavailable.');
      return;
    }

    if (this.quantity() > product.stockQuantity) {
      this.notification.set('Requested quantity exceeds available stock.');
      return;
    }

    for (let i = 0; i < this.quantity(); i++) {
      this.cartService.addToCart(product);
    }

    this.notification.set(
      `${this.quantity()} × ${product.name} added to your cart!`
    );
  }

  buyNow(): void {
    const product = this.product();

    if (!product || !product.isActive || product.stockQuantity <= 0) {
      this.notification.set('This product is currently unavailable.');
      return;
    }

    if (this.quantity() > product.stockQuantity) {
      this.notification.set('Requested quantity exceeds available stock.');
      return;
    }

    this.addToCart();

    if (this.cartService.items().some(
      item => item.product.id === product.id
    )) {
      this.router.navigate(['/cart']);
    }
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;

    if (!image.src.endsWith('/images/horizon-placeholder.svg')) image.src = 'images/horizon-placeholder.svg';
  }

  dismissNotification(): void {
    this.notification.set('');
  }
}
