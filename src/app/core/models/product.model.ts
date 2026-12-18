export type ProductApprovalStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Withdrawn';

export interface Product {

  // Basic product information
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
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

  // Timestamps
  createdAt: string;
  updatedAt?: string | null;
}

export interface ProductResponse {
  items: Product[];
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductQuery {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}