// ==========================================
// PRODUCT APPROVAL STATUS
// ==========================================

export type ProductApprovalStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | 'Withdrawn';

// ==========================================
// PRODUCT MODEL
// ==========================================

export interface Product {

  // Basic product information

  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  imageUrls?: string[];
  sizes?: string;
  colors?: string;
  stockQuantity: number;
  isActive: boolean;

  // Marketplace seller information

  sellerId?: string | null;

  // Product approval

  approvalStatus?: ProductApprovalStatus;
  rejectionReason?: string | null;
  approvedByUserId?: string | null;
  approvedAtUtc?: string | null;

  // Featured product

  isFeatured?: boolean;
  featuredUntilUtc?: string | null;

  // Audit information

  createdAt: string;
  updatedAt?: string | null;
}

// ==========================================
// PUBLIC PRODUCT RESPONSE
// ==========================================

export interface ProductResponse {

  items: Product[];
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;

}

// ==========================================
// PUBLIC PRODUCT QUERY
// ==========================================

export interface ProductQuery {

  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  page?: number;
  pageSize?: number;

}

// ==========================================
// SELLER AND ADMIN PRODUCT RESPONSE
// ==========================================

export interface MarketplaceProductResponse {

  items: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;

}

// ==========================================
// SELLER AND ADMIN PRODUCT QUERY
// ==========================================

export interface MarketplaceProductQuery {

  search?: string;
  approvalStatus?: ProductApprovalStatus | 'All';
  page?: number;
  pageSize?: number;

}

// ==========================================
// CREATE PRODUCT REQUEST
// ==========================================

export interface CreateProductRequest {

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
// UPDATE PRODUCT REQUEST
// ==========================================

export interface UpdateProductRequest
  extends CreateProductRequest {

  isActive: boolean;

}

// ==========================================
// PRODUCT MUTATION RESPONSE
// ==========================================

export interface ProductMutationResponse {

  message: string;
  product: Product;

}

// ==========================================
// PRODUCT REVIEW REQUEST
// ==========================================

export interface ReviewProductRequest {

  approve: boolean;
  rejectionReason?: string | null;
  expectedUpdatedAt: string | null;

}

// ==========================================
// PRODUCT MESSAGE RESPONSE
// ==========================================

export interface ProductMessageResponse {

  message: string;

}