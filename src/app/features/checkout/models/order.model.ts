
// ==========================================
// ACCOUNT TYPES
// ==========================================

export type OrderAccountType =
  | 'Registered'
  | 'Guest';

// ==========================================
// ORDER STATUS
// ==========================================

export type OrderStatus =
  | 'PendingPayment'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'CancellationPending'
  | 'Cancelled';

// ==========================================
// PAYMENT STATUS
// ==========================================

export type PaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Cancelled'
  | 'Refunded'
  | 'Expired'
  | 'Failed';

// ==========================================
// CREATE ORDER REQUEST
// ==========================================

export interface CreateOrderRequest {

  shippingAddress: ShippingAddress;

  items: CreateOrderItem[];
}

// ==========================================
// CREATE ORDER ITEM
// ==========================================

export interface CreateOrderItem {

  productId: string;

  quantity: number;
}

// ==========================================
// SHIPPING ADDRESS REQUEST
// ==========================================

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

// ==========================================
// SHIPPING ADDRESS RESPONSE
// ==========================================

export interface ShippingAddressResponse {

  fullName: string;

  phone: string;

  address: string;

  city: string;

  province: string;

  postalCode: string;

  country: string;

  email?: string;
}

// ==========================================
// ORDER ITEM RESPONSE
// ==========================================

export interface OrderItemResponse {

  productId: string;

  productName: string;

  unitPrice: number;

  quantity: number;

  lineTotal: number;
}

// ==========================================
// ORDER RESPONSE
//
// Supports both registered and guest orders.
// ==========================================

export interface OrderResponse {

  // Order identification

  id: string;

  orderNumber: string;

  // Account information

  accountType: OrderAccountType;

  isGuestOrder: boolean;

  // Customer information

  customerName: string;

  email: string;

  shippingAddress: ShippingAddressResponse;

  // Order items

  items: OrderItemResponse[];

  // Pricing

  subtotal: number;

  shippingCost: number;

  tax: number;

  total: number;

  // Order status

  status: string;

  paymentStatus: string;

  // Payment information

  paidAtUtc?: string | null;

  stripeRefundId?: string | null;

  refundedAtUtc?: string | null;

  // Cancellation information

  cancellationReason?: string | null;

  cancellationStartedAtUtc?: string | null;

  // Guest account conversion

  claimedAtUtc?: string | null;

  // Guest tracking information
  //
  // Returned only when a guest order
  // is successfully created.

  trackingToken?: string;

  trackingTokenExpiresAtUtc?: string | null;

  // Audit information

  createdAtUtc: string;

  updatedAtUtc?: string | null;
}

// ==========================================
// GUEST ORDER RESPONSE
// ==========================================

export interface GuestOrderResponse
  extends OrderResponse {

  accountType: 'Guest';

  isGuestOrder: true;

  trackingToken: string;

  trackingTokenExpiresAtUtc: string;
}

// ==========================================
// ORDER HISTORY RESPONSE
//
// Used for registered and guest order history.
// ==========================================

export interface OrderHistoryResponse {

  items: OrderResponse[];

  page: number;

  pageSize: number;

  totalCount: number;

  totalPages: number;
}

// ==========================================
// GUEST ORDER HISTORY RESPONSE
// ==========================================

export interface GuestOrderHistoryResponse
  extends OrderHistoryResponse {

  items: (
    OrderResponse & {
      accountType: 'Guest';
      isGuestOrder: true;
    }
  )[];
}

// ==========================================
// GUEST ORDER TRACKING REQUEST
//
// No JWT required.
// Both values must be provided.
// ==========================================

export interface GuestOrderTrackingRequest {

  orderNumber: string;

  trackingToken: string;
}

// ==========================================
// PUBLIC GUEST ORDER TRACKING RESPONSE
//
// Does not expose customer name, email,
// phone number or shipping address.
// ==========================================

export interface GuestOrderTrackingResponse {

  orderNumber: string;

  accountType: 'Guest';

  isGuestOrder: true;

  status: string;

  paymentStatus: string;

  items: OrderItemResponse[];

  subtotal: number;

  shippingCost: number;

  tax: number;

  total: number;

  createdAtUtc: string;

  updatedAtUtc?: string | null;

  paidAtUtc?: string | null;

  refundedAtUtc?: string | null;
}

// ==========================================
// LOCALLY STORED GUEST TRACKING INFORMATION
// ==========================================

export interface GuestOrderTrackingInfo {

  orderId: string;

  orderNumber: string;

  trackingToken: string;

  trackingTokenExpiresAtUtc: string | null;
}

// ==========================================
// STRIPE CHECKOUT SESSION RESPONSE
// ==========================================

export interface CheckoutSessionResponse {

  sessionId: string;

  url: string;

  orderId: string;

  accountType: OrderAccountType;

  isGuest: boolean;
}
