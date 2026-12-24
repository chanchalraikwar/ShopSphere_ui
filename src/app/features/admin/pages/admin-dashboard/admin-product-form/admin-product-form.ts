
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Product } from '../../../../../core/models/product.model';
import { ProductService } from '../../../../../core/services/product.service';

@Component({
  selector: 'app-admin-product-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-product-form.html',
  styleUrl: './admin-product-form.scss'
})
export class AdminProductForm implements OnInit, OnDestroy {

  private readonly productService = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  productId: string | null = null;

  loading = false;
  saving = false;

  errorMessage = '';
  successMessage = '';

  selectedFile: File | null = null;
  previewUrl = '';

  private objectUrl = '';

  categories = [
    'Electronics',
    'Fashion',
    'Home & Kitchen',
    'Sports & Fitness',
    'Beauty',
    'Books',
    'Other'
  ];

  product = {
    name: '',
    description: '',
    price: 0,
    category: '',
    imageUrl: '',
    stockQuantity: 0,
    isActive: true
  };

  ngOnInit(): void {

    console.log('AdminProductForm initialized');

    this.productId = this.route.snapshot.paramMap.get('id');

    console.log('Product ID from route:', this.productId);

    if (this.productId) {
      this.loadProduct(this.productId);
    } else {
      console.log('Add Product mode');
    }

  }

  ngOnDestroy(): void {
    this.clearObjectUrl();
  }

  private clearObjectUrl(): void {

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = '';
    }

  }

  loadProduct(id: string): void {

    console.log('Calling getProductById:', id);

    this.loading = true;
    this.errorMessage = '';

    this.productService.getProductById(id).subscribe({

      next: (data: Product) => {

        console.log('Product API response received:', data);

        this.product = {
          name: data.name,
          description: data.description ?? '',
          price: data.price,
          category: data.category,
          imageUrl: data.imageUrl ?? '',
          stockQuantity: data.stockQuantity,
          isActive: data.isActive
        };

        this.previewUrl = data.imageUrl ?? '';

        this.loading = false;

        console.log('Loading state after API response:', this.loading);

        this.cdr.detectChanges();

        console.log('Product loaded successfully');

      },

      error: (error) => {

        console.error('Product API error:', error);

        this.errorMessage =
          error?.error?.message ||
          error?.message ||
          'Unable to load this product.';

        this.loading = false;

        this.cdr.detectChanges();

      }

    });

  }

  onFileSelected(event: Event): void {

    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {

      this.errorMessage = 'Please select a JPG, PNG or WebP image.';
      input.value = '';
      return;

    }

    if (file.size > 5 * 1024 * 1024) {

      this.errorMessage = 'Image size cannot exceed 5 MB.';
      input.value = '';
      return;

    }

    this.errorMessage = '';
    this.selectedFile = file;

    this.clearObjectUrl();

    this.objectUrl = URL.createObjectURL(file);
    this.previewUrl = this.objectUrl;

  }

  saveProduct(): void {

    if (this.saving) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    if (
      !this.product.name ||
      this.product.name.trim().length < 2
    ) {

      this.errorMessage =
        'Product name must contain at least 2 characters.';
      return;

    }

    if (!this.product.category) {

      this.errorMessage = 'Please select a product category.';
      return;

    }

    if (
      !Number.isFinite(Number(this.product.price)) ||
      Number(this.product.price) <= 0 ||
      Number(this.product.price) > 1000000
    ) {

      this.errorMessage = 'Please enter a valid product price.';
      return;

    }

    if (
      !Number.isInteger(Number(this.product.stockQuantity)) ||
      Number(this.product.stockQuantity) < 0 ||
      Number(this.product.stockQuantity) > 1000000
    ) {

      this.errorMessage = 'Please enter a valid stock quantity.';
      return;

    }

    this.saving = true;

    if (this.selectedFile) {

      console.log('Uploading new product image');

      this.productService
        .uploadProductImage(this.selectedFile)
        .subscribe({

          next: response => {

            console.log('Image upload successful:', response);

            this.product.imageUrl = response.imageUrl;

            this.persistProduct();

          },

          error: error => {

            console.error('Image upload failed:', error);

            this.saving = false;

            this.errorMessage =
              error?.error?.message ||
              'Image upload failed. Please try again.';

            this.cdr.detectChanges();

          }

        });

      return;

    }

    this.persistProduct();

  }

  private persistProduct(): void {

    const payload = {

      name: this.product.name.trim(),

      description: this.product.description.trim(),

      price: Number(this.product.price),

      category: this.product.category,

      imageUrl: this.product.imageUrl,

      stockQuantity: Number(this.product.stockQuantity),

      isActive: this.product.isActive

    };

    console.log('Saving product payload:', payload);

    const request = this.productId

      ? this.productService.updateProduct(this.productId, payload)

      : this.productService.createProduct(payload);

    request.subscribe({

      next: response => {

        console.log('Product saved successfully:', response);

        this.saving = false;

        this.successMessage = this.productId
          ? 'Product updated successfully!'
          : 'Product created successfully!';

        this.cdr.detectChanges();

        this.router.navigate(['/admin/products']);

      },

      error: error => {

        console.error('Product save failed:', error);

        this.saving = false;

        this.errorMessage =
          error?.error?.message ||
          error?.message ||
          'Unable to save the product.';

        this.cdr.detectChanges();

      }

    });

  }

}
