
import { Routes } from '@angular/router';

// HOME

import { Home } from './features/home/pages/home/home';

// PRODUCTS

import { ProductList } from './features/products/pages/product-list/product-list';
import { ProductDetail } from './features/products/pages/product-detail/product-detail';

// CART

import { CartPage } from './features/cart/pages/cart-page/cart-page';

// AUTHENTICATION

import { Login } from './features/auth/pages/login/login';
import { Register } from './features/auth/pages/register/register';

// GUARDS

import { authGuard } from './features/auth/guards/auth.guard';
import { adminGuard } from './features/auth/guards/admin.guard';
import { sellerGuard } from './features/auth/guards/seller.guard';
import { guestGuard } from './features/auth/guards/guest-guard';
import { checkoutGuard } from './features/auth/guards/checkout-guard';

// CUSTOMER ACCOUNT

import { Profile } from './features/account/pages/profile/profile';
import { Checkout } from './features/checkout/pages/checkout/checkout';

// CONTACT AND SUPPORT

import { ContactUsComponent } from './features/contact-us/contact-us';
import { HelpSupportComponent } from './features/help-support/help-support';

// CUSTOMER ORDERS

import { OrderHistory } from './features/orders/pages/order-history/order-history';
import { OrderDetail } from './features/orders/pages/order-detail/order-detail';
import { OrderConfirmation } from './features/orders/pages/order-confirmation/order-confirmation';

// GUEST ORDERS

import { GuestOrderHistory } from './features/guest/pages/guest-order-history/guest-order-history';
import { GuestOrderTracking } from './features/guest/pages/guest-order-tracking/guest-order-tracking';

// ADMIN COMPONENTS

import { AdminDashboard } from './features/admin/pages/admin-dashboard/admin-dashboard/admin-dashboard';
import { AdminProductForm } from './features/admin/pages/admin-dashboard/admin-product-form/admin-product-form';
import { ManageProducts } from './features/admin/pages/manage-products/manage-products';
import { AdminOrders } from './features/admin/pages/admin-orders/admin-orders';
import { AdminOrderDetail } from './features/admin/pages/admin-order-detail/admin-order-detail';
import { AdminSellers } from './features/admin/pages/admin-sellers/admin-sellers';
import { ManageUsers } from './features/admin/pages/manage-users/manage-users';

// ADMIN PRODUCT APPROVALS

import { AdminProductApprovals } from './features/admin/pages/admin-product-approvals/admin-product-approvals';

// SELLER COMPONENTS

import { SellerApplication } from './features/seller/pages/seller-application/seller-application';
import { SellerDashboard } from './features/seller/pages/seller-dashboard/seller-dashboard';
import { SellerProducts } from './features/seller/pages/seller-products/seller-products';
import { SellerProductForm } from './features/seller/pages/seller-product-form/seller-product-form';

export const routes: Routes = [

  // ==========================================
  // HOME
  // ==========================================

  {
    path: '',
    component: Home,
    pathMatch: 'full'
  },

  // ==========================================
  // PUBLIC PRODUCTS
  // ==========================================

  {
    path: 'products',
    component: ProductList
  },
  {
    path: 'products/:id',
    component: ProductDetail
  },

  // ==========================================
  // CONTACT AND SUPPORT
  // ==========================================

  {
    path: 'contact-us',
    component: ContactUsComponent
  },
  {
    path: 'help-support',
    component: HelpSupportComponent
  },

  // ==========================================
  // CART
  // Public access
  // ==========================================

  {
    path: 'cart',
    component: CartPage
  },

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  {
    path: 'login',
    component: Login
  },
  {
    path: 'register',
    component: Register
  },

  // ==========================================
  // REGISTERED CUSTOMER ACCOUNT
  // Guests cannot access profile
  // ==========================================

  {
    path: 'profile',
    component: Profile,
    canActivate: [authGuard]
  },

  // ==========================================
  // CHECKOUT
  // Customer, Seller and Guest
  // ==========================================

  {
    path: 'checkout',
    component: Checkout,
    canActivate: [checkoutGuard]
  },

  // ==========================================
  // REGISTERED CUSTOMER ORDERS
  // ==========================================

  {
    path: 'orders',
    component: OrderHistory,
    canActivate: [authGuard]
  },
  {
    path: 'orders/:id',
    component: OrderDetail,
    canActivate: [authGuard]
  },

  // ==========================================
  // ORDER CONFIRMATION
  // Customer, Seller and Guest
  //
  // Supports Stripe success and cancel URLs.
  // ==========================================

  {
    path: 'order-confirmation/:id',
    component: OrderConfirmation,
    canActivate: [checkoutGuard]
  },

  // ==========================================
  // PUBLIC GUEST ORDER TRACKING
  //
  // No authentication required.
  // Order number and private tracking token
  // are validated by the backend.
  // ==========================================

  {
    path: 'guest/track-order',
    component: GuestOrderTracking
  },

  // ==========================================
  // GUEST ORDER HISTORY
  //
  // Requires an active guest session.
  // ==========================================

  {
    path: 'guest/orders',
    component: GuestOrderHistory,
    canActivate: [guestGuard]
  },

  // ==========================================
  // GUEST DEFAULT ROUTE
  // ==========================================

  {
    path: 'guest',
    redirectTo: 'guest/track-order',
    pathMatch: 'full'
  },

  // ==========================================
  // ADMIN DASHBOARD
  // ==========================================

  {
    path: 'admin',
    component: AdminDashboard,
    canActivate: [adminGuard]
  },

  // ==========================================
  // ADMIN PRODUCTS
  // ==========================================

  {
    path: 'admin/products/new',
    component: AdminProductForm,
    canActivate: [adminGuard]
  },
  {
    path: 'admin/products/:id/edit',
    component: AdminProductForm,
    canActivate: [adminGuard]
  },
  {
    path: 'admin/products',
    component: ManageProducts,
    canActivate: [adminGuard]
  },

  // ==========================================
  // ADMIN PRODUCT APPROVALS
  // ==========================================

  {
    path: 'admin/product-approvals',
    component: AdminProductApprovals,
    canActivate: [adminGuard]
  },

  // ==========================================
  // ADMIN SELLERS
  // ==========================================

  {
    path: 'admin/sellers',
    component: AdminSellers,
    canActivate: [adminGuard]
  },

  // ==========================================
  // ADMIN ORDERS
  // ==========================================

  {
    path: 'admin/orders/:id',
    component: AdminOrderDetail,
    canActivate: [adminGuard]
  },
  {
    path: 'admin/orders',
    component: AdminOrders,
    canActivate: [adminGuard]
  },

  // ==========================================
  // ADMIN USERS
  // ==========================================

  {
    path: 'admin/users',
    component: ManageUsers,
    canActivate: [adminGuard]
  },

  // ==========================================
  // SELLER APPLICATION
  // ==========================================

  {
    path: 'seller/apply',
    component: SellerApplication,
    canActivate: [authGuard]
  },

  // ==========================================
  // SELLER DASHBOARD
  // ==========================================

  {
    path: 'seller/dashboard',
    component: SellerDashboard,
    canActivate: [sellerGuard]
  },

  // ==========================================
  // SELLER PRODUCT MANAGEMENT
  // ==========================================

  {
    path: 'seller/products/new',
    component: SellerProductForm,
    canActivate: [sellerGuard]
  },
  {
    path: 'seller/products/:id/edit',
    component: SellerProductForm,
    canActivate: [sellerGuard]
  },
  {
    path: 'seller/products',
    component: SellerProducts,
    canActivate: [sellerGuard]
  },

  // ==========================================
  // FALLBACK
  // ==========================================

  {
    path: '**',
    redirectTo: ''
  }

];
