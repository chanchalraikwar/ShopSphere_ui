
import { ProductService } from '../../../../core/services/product.service';
import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors
} from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import {
  from, concatMap,
  finalize,
  timeout,
  TimeoutError
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  SellerProductService
} from '../../../../core/services/seller-product.service';

import {
  SellerProduct,
  CreateSellerProductRequest,
  UpdateSellerProductRequest
} from '../../../../core/models/seller-product.model';

@Component({
  selector: 'app-seller-product-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  styleUrl: './seller-product-form.scss',
  templateUrl: './seller-product-form.html'
})
export class SellerProductForm implements OnInit {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly fb = inject(FormBuilder);

  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  private readonly destroyRef = inject(DestroyRef);

  private readonly sellerProductService =
    inject(SellerProductService);

  private readonly requestTimeout = 30000;

  // ==========================================
  // COMPONENT STATE
  // ==========================================

  readonly loading = signal(false);

  private readonly imageService = inject(ProductService);
  readonly uploadingImage = signal(false);
  readonly uploadError = signal('');

  readonly gallery = signal<string[]>([]);
  readonly sizes = signal('');
  readonly colors = signal('');

  removeGalleryImage(url: string): void {
    if (this.isBusy() || !this.canEdit()) return;
    this.gallery.update(items => items.filter(item => item !== url));
    if (this.productForm.controls.imageUrl.value === url) {
      this.productForm.controls.imageUrl.setValue(this.gallery()[0] ?? '');
    }
    this.productForm.markAsDirty();
  }

  setPrimary(url: string): void {
    this.productForm.controls.imageUrl.setValue(url);
    this.productForm.markAsDirty();
  }

  browseImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length || this.isBusy() || !this.canEdit()) return;
    this.uploadError.set('');
    if (files.length + this.gallery().length > 8 || files.some(file =>
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size === 0 || file.size > 5 * 1024 * 1024)) {
      this.uploadError.set('Choose up to 8 JPG, PNG or WebP images, maximum 5 MB each.');
      return;
    }
    this.uploadingImage.set(true);
    from(files).pipe(
      concatMap(file => this.imageService.uploadProductImage(file).pipe(timeout(90000))),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.uploadingImage.set(false))
    ).subscribe({
      next: result => {
        this.gallery.update(items => [...items, result.imageUrl]);
        if (!this.productForm.controls.imageUrl.value) this.setPrimary(result.imageUrl);
        this.productForm.markAsDirty();
      },
      error: () => this.uploadError.set('Upload interrupted. Previously uploaded images are retained; retry remaining files.')
    });
  }

  readonly submitting = signal(false);

  readonly submitted = signal(false);

  readonly errorMessage = signal('');

  readonly successMessage = signal('');

  readonly productId = signal<string | null>(null);

  readonly existingProduct =
    signal<SellerProduct | null>(null);

  readonly imagePreview = signal('');

  readonly imageLoadError = signal(false);

  readonly loadFailed = signal(false);

  // ==========================================
  // PRODUCT CATEGORIES
  // ==========================================

  readonly categories: string[] = [
    'Electronics',
    'Fashion',
    'Home',
    'Sports',
    'Beauty',
    'Books',
    'Toys',
    'Health',
    'Automotive',
    'Office Supplies',
    'Jewelry',
    'Garden',
    'Pet Supplies',
    'Other'
  ];

  // ==========================================
  // COMPUTED STATE
  // ==========================================

  readonly isEditMode = computed(() =>
    this.productId() !== null
  );

  readonly isBusy = computed(() =>
    this.loading() || this.submitting() || this.uploadingImage()
  );

  readonly pageTitle = computed(() =>
    this.isEditMode()
      ? 'Edit Product'
      : 'Add New Product'
  );

  readonly submitButtonText = computed(() => {

    if (this.submitting()) {
      return this.isEditMode()
        ? 'Saving Changes...'
        : 'Submitting Product...';
    }

    return this.isEditMode()
      ? 'Save & Resubmit for Approval'
      : 'Submit for Approval';

  });

  readonly currentStatus = computed(() =>
    this.existingProduct()?.approvalStatus ?? 'Pending'
  );

  readonly rejectionReason = computed(() =>
    this.existingProduct()?.rejectionReason ?? ''
  );

  readonly isRejected = computed(() =>
    this.currentStatus() === 'Rejected'
  );

  readonly isApproved = computed(() =>
    this.currentStatus() === 'Approved'
  );

  readonly canEdit = computed(() => {

    if (!this.isEditMode()) {
      return true;
    }

    const product = this.existingProduct();

    if (!product) {
      return false;
    }

    return [
      'Pending',
      'Approved',
      'Rejected'
    ].includes(product.approvalStatus);

  });

  readonly availableCategories = computed(() => {

    const currentCategory =
      this.existingProduct()?.category;

    if (
      currentCategory &&
      !this.categories.includes(currentCategory)
    ) {
      return [
        ...this.categories,
        currentCategory
      ];
    }

    return this.categories;

  });

  // ==========================================
  // REACTIVE FORM
  // ==========================================

  readonly productForm = this.fb.nonNullable.group({

    name: [
      '',
      [
        Validators.required,
        Validators.maxLength(150),
        this.notBlankValidator
      ]
    ],

    description: [
      '',
      [
        Validators.required,
        Validators.maxLength(5000),
        this.notBlankValidator
      ]
    ],

    category: [
      '',
      [
        Validators.required,
        this.notBlankValidator
      ]
    ],

    price: [
      0,
      [
        Validators.required,
        Validators.min(0.01),
        Validators.max(999999.99),
        this.priceValidator
      ]
    ],

    stockQuantity: [
      0,
      [
        Validators.required,
        Validators.min(0),
        Validators.max(2147483647),
        this.integerValidator
      ]
    ],

    // FIXED: Use a callback to preserve the
    // correct this context.

    imageUrl: [
      '',
      [
        Validators.maxLength(2048),
        (control: AbstractControl) =>
          this.imageUrlValidator(control)
      ]
    ]

  });

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    this.initializeImagePreview();

    const id =
      this.route.snapshot.paramMap.get('id');

    if (id) {

      this.productId.set(id);

      this.loadProduct();

    }

  }

  // ==========================================
  // LOAD EXISTING PRODUCT
  // ==========================================

  loadProduct(): void {

    const id = this.productId();

    if (
      !id ||
      this.loading() ||
      this.submitting()
    ) {
      return;
    }

    this.loading.set(true);

    this.loadFailed.set(false);

    this.errorMessage.set('');

    this.successMessage.set('');

    this.existingProduct.set(null);

    this.productForm.disable({
      emitEvent: false
    });

    this.sellerProductService
      .getProductById(id)
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.loading.set(false);

          if (
            !this.loadFailed() &&
            this.canEdit()
          ) {

            this.productForm.enable({
              emitEvent: false
            });

          }

        })

      )
      .subscribe({

        next: product => {

          this.existingProduct.set(product);
          this.gallery.set(product.imageUrls ?? []);
          this.sizes.set(product.sizes ?? '');
          this.colors.set(product.colors ?? '');

          this.productForm.patchValue({

            name: product.name ?? '',

            description:
              product.description ?? '',

            category:
              product.category ?? '',

            price:
              product.price ?? 0,

            stockQuantity:
              product.stockQuantity ?? 0,

            imageUrl:
              product.imageUrl ?? ''

          });

          this.productForm.markAsPristine();

          this.productForm.markAsUntouched();

          this.submitted.set(false);

          this.updateImagePreview(
            product.imageUrl ?? ''
          );

          if (!this.canEdit()) {

            this.errorMessage.set(
              `Products with ${product.approvalStatus} status cannot be edited.`
            );

          }

        },

        error: error => {

          this.loadFailed.set(true);

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              'Unable to load the requested product.'
            )

          );

        }

      });

  }

  // ==========================================
  // IMAGE PREVIEW
  // ==========================================

  private initializeImagePreview(): void {

    this.productForm.controls.imageUrl
      .valueChanges
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(value => {

        this.updateImagePreview(value);

      });

  }

  private updateImagePreview(
    value: string
  ): void {

    const url = value?.trim() ?? '';

    this.imageLoadError.set(false);

    if (
      !url ||
      !this.isValidImageUrl(url)
    ) {

      this.imagePreview.set('');

      return;

    }

    this.imagePreview.set(url);

  }

  onImageError(): void {

    this.imageLoadError.set(true);

  }

  onImageLoaded(): void {

    this.imageLoadError.set(false);

  }

  removeImage(): void {

    if (
      this.isBusy() ||
      !this.canEdit()
    ) {
      return;
    }

    this.productForm.controls.imageUrl
      .setValue('');

    this.productForm.controls.imageUrl
      .markAsDirty();

    this.imagePreview.set('');

    this.imageLoadError.set(false);

  }

  // ==========================================
  // SUBMIT PRODUCT
  // ==========================================

  submitProduct(): void {

    if (
      this.isBusy() ||
      this.loadFailed() ||
      !this.canEdit() ||
      this.productForm.disabled
    ) {
      return;
    }

    this.submitted.set(true);

    this.errorMessage.set('');

    this.successMessage.set('');

    this.productForm.markAllAsTouched();

    if (this.productForm.invalid) {

      this.errorMessage.set(
        'Please correct the highlighted fields before submitting your product.'
      );

      return;

    }

    const formValue =
      this.productForm.getRawValue();

    const request: CreateSellerProductRequest = {

      name:
        formValue.name.trim(),

      description:
        formValue.description.trim(),

      category:
        formValue.category.trim(),

      price:
        Number(formValue.price),

      stockQuantity:
        Number(formValue.stockQuantity),

      imageUrl:
        formValue.imageUrl.trim(),
      imageUrls: this.gallery(),
      sizes: this.sizes().trim(),
      colors: this.colors().trim()

    };

    if (this.isEditMode()) {

      this.updateProduct(request);

    } else {

      this.createProduct(request);

    }

  }

  // ==========================================
  // CREATE PRODUCT
  // ==========================================

  private createProduct(
    request: CreateSellerProductRequest
  ): void {

    this.submitting.set(true);

    this.productForm.disable({
      emitEvent: false
    });

    this.sellerProductService
      .createProduct(request)
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.submitting.set(false);

          if (this.canEdit()) {

            this.productForm.enable({
              emitEvent: false
            });

          }

        })

      )
      .subscribe({

        next: response => {

          this.existingProduct.set(
            response.product
          );

          // Prevent duplicate creation after
          // a successful save.

          this.productId.set(
            response.product.id
          );

          this.productForm.markAsPristine();

          this.productForm.markAsUntouched();

          this.submitted.set(false);

          this.successMessage.set(

            response.message ||

            'Your product has been submitted for administrator approval.'

          );

          this.navigateAfterSave();

        },

        error: error => {

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              'Unable to create your product.'
            )

          );

        }

      });

  }

  // ==========================================
  // UPDATE PRODUCT
  // ==========================================

  private updateProduct(
    request: UpdateSellerProductRequest
  ): void {

    const id = this.productId();

    if (
      !id ||
      !this.canEdit()
    ) {
      return;
    }

    this.submitting.set(true);

    this.productForm.disable({
      emitEvent: false
    });

    this.sellerProductService
      .updateProduct(id, request)
      .pipe(

        timeout(this.requestTimeout),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.submitting.set(false);

          if (this.canEdit()) {

            this.productForm.enable({
              emitEvent: false
            });

          }

        })

      )
      .subscribe({

        next: response => {

          this.existingProduct.set(
            response.product
          );

          this.productForm.markAsPristine();

          this.productForm.markAsUntouched();

          this.submitted.set(false);

          this.successMessage.set(

            response.message ||

            'Your product has been updated and resubmitted for approval.'

          );

          this.navigateAfterSave();

        },

        error: error => {

          this.errorMessage.set(

            this.getErrorMessage(
              error,
              'Unable to update your product.'
            )

          );

        }

      });

  }

  // ==========================================
  // NAVIGATE AFTER SUCCESSFUL SAVE
  // ==========================================

  private navigateAfterSave(): void {

    void this.router.navigate(

      ['/seller/products'],

      {
        queryParams: {
          approvalStatus: 'Pending'
        }
      }

    ).then(navigated => {

      if (!navigated) {

        this.errorMessage.set(
          'Your product was saved, but automatic navigation was unsuccessful. Use Back to Products.'
        );

      }

    }).catch(() => {

      this.errorMessage.set(
        'Your product was saved, but automatic navigation was unsuccessful. Use Back to Products.'
      );

    });

  }

  // ==========================================
  // RESET FORM
  // ==========================================

  resetForm(): void {

    if (
      this.isBusy() ||
      this.loadFailed() ||
      !this.canEdit()
    ) {
      return;
    }

    this.errorMessage.set('');

    this.successMessage.set('');

    this.submitted.set(false);

    const product = this.existingProduct();
    this.gallery.set(product?.imageUrls ?? []);
    this.sizes.set(product?.sizes ?? '');
    this.colors.set(product?.colors ?? '');

    if (
      this.isEditMode() &&
      product
    ) {

      this.productForm.reset({

        name:
          product.name,

        description:
          product.description,

        category:
          product.category,

        price:
          product.price,

        stockQuantity:
          product.stockQuantity,

        imageUrl:
          product.imageUrl ?? ''

      });

    } else {

      this.productForm.reset({

        name: '',

        description: '',

        category: '',

        price: 0,

        stockQuantity: 0,

        imageUrl: ''

      });

    }

    this.productForm.markAsPristine();

    this.productForm.markAsUntouched();

    this.updateImagePreview(
      this.productForm.controls.imageUrl.value
    );

  }

  // ==========================================
  // FIELD VALIDATION
  // ==========================================

  isFieldInvalid(
    fieldName: string
  ): boolean {

    const control =
      this.productForm.get(fieldName);

    return !!(

      control &&

      control.invalid &&

      (
        control.touched ||
        this.submitted()
      )

    );

  }

  getFieldError(
    fieldName: string
  ): string {

    const control =
      this.productForm.get(fieldName);

    if (!control?.errors) {
      return '';
    }

    const errors = control.errors;

    if (
      errors['required'] ||
      errors['blank']
    ) {

      switch (fieldName) {

        case 'name':
          return 'Product name is required.';

        case 'description':
          return 'Product description is required.';

        case 'category':
          return 'Please select a product category.';

        case 'price':
          return 'Product price is required.';

        case 'stockQuantity':
          return 'Stock quantity is required.';

        default:
          return 'This field is required.';

      }

    }

    if (errors['maxlength']) {

      return `Maximum ${errors['maxlength'].requiredLength} characters allowed.`;

    }

    if (errors['min']) {

      if (fieldName === 'price') {
        return 'Price must be at least $0.01.';
      }

      if (fieldName === 'stockQuantity') {
        return 'Stock quantity cannot be negative.';
      }

      return `Minimum value is ${errors['min'].min}.`;

    }

    if (errors['max']) {

      return `Maximum allowed value is ${errors['max'].max}.`;

    }

    if (errors['integer']) {

      return 'Stock quantity must be a whole number.';

    }

    if (errors['invalidPrice']) {

      return 'Enter a valid price with no more than two decimal places.';

    }

    if (errors['invalidImageUrl']) {

      return 'Enter a valid HTTP or HTTPS image URL, or an existing /uploads/ image path.';

    }

    return 'Please enter a valid value.';

  }

  // ==========================================
  // CUSTOM VALIDATORS
  // ==========================================

  private notBlankValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const value = control.value;

    if (
      typeof value === 'string' &&
      value.length > 0 &&
      value.trim().length === 0
    ) {

      return {
        blank: true
      };

    }

    return null;

  }

  private integerValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const value = control.value;

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    return Number.isSafeInteger(Number(value))
      ? null
      : {
          integer: true
        };

  }

  private priceValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const value = control.value;

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    const price = Number(value);

    if (!Number.isFinite(price)) {

      return {
        invalidPrice: true
      };

    }

    const cents = price * 100;

    const hasValidPrecision =

      Math.abs(
        cents - Math.round(cents)
      ) < 0.000001;

    return hasValidPrecision
      ? null
      : {
          invalidPrice: true
        };

  }

  // ==========================================
  // IMAGE URL VALIDATOR — FIXED
  // ==========================================

  // Regular method instead of an arrow-function
  // class property. This resolves TS2729:
  // Property is used before its initialization.

  private imageUrlValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const value =
      String(control.value ?? '').trim();

    if (!value) {
      return null;
    }

    return this.isValidImageUrl(value)
      ? null
      : {
          invalidImageUrl: true
        };

  }

  private isValidImageUrl(
    value: string
  ): boolean {

    if (
      value.startsWith('/uploads/') &&
      !value.includes('\\') &&
      !value.includes('..')
    ) {
      return true;
    }

    try {

      const url = new URL(value);

      return (

        (
          url.protocol === 'https:' ||
          url.protocol === 'http:'
        ) &&

        !url.username &&

        !url.password

      );

    } catch {

      return false;

    }

  }

  // ==========================================
  // PRODUCT STATUS CLASS
  // ==========================================

  getStatusClass(
    status?: string
  ): string {

    switch (
      status?.trim().toLowerCase()
    ) {

      case 'approved':
        return 'status-approved';

      case 'pending':
        return 'status-pending';

      case 'rejected':
        return 'status-rejected';

      case 'suspended':
        return 'status-suspended';

      case 'withdrawn':
        return 'status-withdrawn';

      default:
        return 'status-unknown';

    }

  }

  // ==========================================
  // CHARACTER COUNTS
  // ==========================================

  get nameLength(): number {

    return this.productForm.controls.name
      .value.length;

  }

  get descriptionLength(): number {

    return this.productForm.controls.description
      .value.length;

  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  private getErrorMessage(
    error: any,
    fallback: string
  ): string {

    if (error instanceof TimeoutError) {

      return 'The server response timed out. If you submitted a product, check Manage Products before retrying to avoid duplicate submissions.';

    }

    switch (error?.status) {

      case 0:

        return 'Unable to connect to the server. Please check your connection.';

      case 400:

        return error.error?.message ||

          'Please verify your product information.';

      case 401:

        return 'Your session has expired. Please log in again.';

      case 403:

        return 'You are not authorized to manage this product.';

      case 404:

        return 'The requested product could not be found.';

      case 409:

        return error.error?.message ||

          'The product status has changed. Reload the product before continuing.';

      default:

        return error?.error?.message ||

          error?.error?.detail ||

          fallback;

    }

  }

  // ==========================================
  // DISMISS MESSAGES
  // ==========================================

  dismissError(): void {

    this.errorMessage.set('');

  }

  dismissSuccess(): void {

    this.successMessage.set('');

  }

  // ==========================================
  // CANCEL AND NAVIGATION
  // ==========================================

  backToProducts(): void {

    if (this.isBusy()) {
      return;
    }

    if (this.productForm.dirty) {

      const confirmed = window.confirm(
        'You have unsaved changes. Are you sure you want to leave this page?'
      );

      if (!confirmed) {
        return;
      }

    }

    void this.router.navigate([
      '/seller/products'
    ]);

  }

  cancel(): void {

    this.backToProducts();

  }

}
