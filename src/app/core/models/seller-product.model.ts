import {
  Product,
  ProductApprovalStatus
} from './product.model';

// ==========================================
// SELLER PRODUCT
// ==========================================

export interface SellerProduct extends Product {

  sellerId: string;
  approvalStatus: ProductApprovalStatus;
  isFeatured: boolean;

}

// ==========================================
// SELLER PRODUCT LIST RESPONSE
// ==========================================

export interface SellerProductResponse {

  items: SellerProduct[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;

}

// ==========================================
// SELLER PRODUCT FILTER
// ==========================================

export interface SellerProductQuery {

  search?: string;
  approvalStatus?: ProductApprovalStatus | 'All';
  page?: number;
  pageSize?: number;

}

// ==========================================
// CREATE SELLER PRODUCT
// ==========================================

export interface CreateSellerProductRequest {

  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  imageUrls?: string[];
  sizes?: string;
  colors?: string;
  stockQuantity: number;

}

// ==========================================
// UPDATE SELLER PRODUCT
// ==========================================

export interface UpdateSellerProductRequest
  extends CreateSellerProductRequest {
}

// ==========================================
// PRODUCT MUTATION RESPONSE
// ==========================================

export interface SellerProductMutationResponse {

  message: string;
  product: SellerProduct;

}

// ==========================================
// DELETE PRODUCT RESPONSE
// ==========================================

export interface DeleteSellerProductResponse {

  message: string;

}

// ==========================================
// SELLER PRODUCT STATISTICS
// ==========================================

export interface SellerProductStatistics {

  totalProducts: number;
  approvedProducts: number;
  pendingProducts: number;
  rejectedProducts: number;
  suspendedProducts?: number;
  withdrawnProducts: number;

}

// ==========================================
// ADMIN PRODUCT FILTER
// ==========================================

export interface AdminProductQuery {

  search?: string;
  approvalStatus?: ProductApprovalStatus | 'All';
  page?: number;
  pageSize?: number;

}

// ==========================================
// ADMIN PRODUCT REVIEW
// ==========================================

export interface ReviewProductRequest {

  approve: boolean;
  rejectionReason?: string | null;
  expectedUpdatedAt: string | null;

}

// ==========================================
// ADMIN PRODUCT LIST RESPONSE
// ==========================================

export interface AdminProductResponse {

  items: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;

}

// ==========================================
// ADMIN PRODUCT REVIEW RESPONSE
// ==========================================

export interface AdminProductReviewResponse {

  message: string;
  product: Product;

}