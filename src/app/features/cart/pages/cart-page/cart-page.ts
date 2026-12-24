
import { Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.scss'
})
export class CartPage {
  readonly cartService = inject(CartService);

  increaseQuantity(
    productId: string,
    currentQuantity: number,
    stockQuantity: number
  ): void {
    if (currentQuantity < stockQuantity) {
      this.cartService.updateQuantity(productId, currentQuantity + 1);
    }
  }

  decreaseQuantity(productId: string, currentQuantity: number): void {
    if (currentQuantity > 1) {
      this.cartService.updateQuantity(productId, currentQuantity - 1);
    }
  }

  removeItem(productId: string): void {
    this.cartService.removeFromCart(productId);
  }

  clearCart(): void {
    this.cartService.clearCart();
  }

  canCheckout(): boolean {
    const items = this.cartService.items();

    return items.length > 0 && items.every(item =>
      item.product.isActive &&
      item.product.stockQuantity >= item.quantity
    );
  }

  hasUnavailableItems(): boolean {
    return this.cartService.items().some(item =>
      !item.product.isActive ||
      item.product.stockQuantity < item.quantity
    );
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    image.onerror = null;
    image.src = 'https://placehold.co/240x240/f3f4f6/6b7280?text=ShopSphere';
  }
}
