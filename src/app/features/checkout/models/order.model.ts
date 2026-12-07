
export interface CreateOrderRequest {
  shippingAddress: ShippingAddress;
  items: CreateOrderItem[];
}

export interface CreateOrderItem {
  productId: string;
  quantity: number;
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
}

export interface OrderItemResponse {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderResponse {
  id: string;
  customerName: string;
  email: string;
  shippingAddress: ShippingAddress;
  items: OrderItemResponse[];
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  status: string;
  paymentStatus: string;
  createdAtUtc: string;
}

export interface OrderHistoryResponse {
  items: OrderResponse[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

