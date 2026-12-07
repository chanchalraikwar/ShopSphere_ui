
import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { Router, RouterLink } from '@angular/router';

import { CartService } from '../../../cart/services/cart.service';
import { OrderService } from '../../services/order.service';

import { CreateOrderRequest } from '../../models/order.model';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe
  ],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class Checkout {

  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly cartService = inject(CartService);

  private readonly orderService = inject(OrderService);

  readonly errorMessage = signal('');
  readonly loading = signal(false);

  readonly checkoutForm = this.fb.nonNullable.group({

    fullName: ['', Validators.required],

    email: [
      '',
      [
        Validators.required,
        Validators.email
      ]
    ],

    phone: ['', Validators.required],

    address: ['', Validators.required],

    city: ['', Validators.required],

    province: ['', Validators.required],

    postalCode: ['', Validators.required],

    country: ['Canada', Validators.required]

  });

  placeOrder(): void {

    this.errorMessage.set('');

    if (this.loading()) {
      return;
    }

    if (this.cartService.items().length === 0) {

      this.errorMessage.set('Your cart is empty.');

      return;
    }

    if (this.checkoutForm.invalid) {

      this.checkoutForm.markAllAsTouched();

      return;
    }

    const cartItems = this.cartService.items();

    const request: CreateOrderRequest = {

      shippingAddress: this.checkoutForm.getRawValue(),

      items: cartItems.map(item => ({
        productId: item.product.id,
        quantity: item.quantity
      }))

    };

    console.log('Order request:', request);

    this.loading.set(true);

    this.orderService.createOrder(request).subscribe({

      next: order => {

        console.log('Order created:', order);

        sessionStorage.setItem(
          'shopsphere-pending-order',
          order.id
        );

        this.cartService.clearCart();

        this.loading.set(false);

        this.router.navigate([
          '/order-confirmation',
          order.id
        ]);

      },

      error: error => {

        console.error('Order creation error:', error);

        this.errorMessage.set(
          error.error?.message ??
          'Unable to create your order. Please try again.'
        );

        this.loading.set(false);

      }

    });

  }

}
