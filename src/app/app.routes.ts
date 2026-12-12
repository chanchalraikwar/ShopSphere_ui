
import { Routes } from '@angular/router';

import { Home } from './features/home/pages/home/home';

import { ProductList } from './features/products/pages/product-list/product-list';
import { ProductDetail } from './features/products/pages/product-detail/product-detail';

import { CartPage } from './features/cart/pages/cart-page/cart-page';

import { Login } from './features/auth/pages/login/login';
import { Register } from './features/auth/pages/register/register';

import { Profile } from './features/account/pages/profile/profile';

import { authGuard } from './features/auth/guards/auth.guard';
import { adminGuard } from './features/auth/guards/admin.guard';

import { Checkout } from './features/checkout/pages/checkout/checkout';
import { ContactUsComponent } from './features/contact-us/contact-us';
import { OrderHistory } from './features/orders/pages/order-history/order-history';
import { OrderDetail } from './features/orders/pages/order-detail/order-detail';
import { OrderConfirmation } from './features/orders/pages/order-confirmation/order-confirmation';

import { AdminDashboard } from './features/admin/pages/admin-dashboard/admin-dashboard/admin-dashboard';
import { AdminProductForm } from './features/admin/pages/admin-dashboard/admin-product-form/admin-product-form';

import { ManageProducts } from './features/admin/pages/manage-products/manage-products';
import { HelpSupportComponent } from './features/help-support/help-support';
import { AdminOrders } from './features/admin/pages/admin-orders/admin-orders';
import { AdminOrderDetail } from './features/admin/pages/admin-order-detail/admin-order-detail';
export const routes: Routes = [

  // HOME
  {
    path: '',
    component: Home
  },

  // PRODUCTS
  {
    path: 'products',
    component: ProductList
  },
  {
    path: 'products/:id',
    component: ProductDetail
  },
{
  path: 'contact-us',
  component: ContactUsComponent
},
  // CART
  {
    path: 'cart',
    component: CartPage
  },

  // AUTHENTICATION
  {
    path: 'login',
    component: Login
  },
  
  {
    path: 'register',
    component: Register
  },

  // CUSTOMER ACCOUNT
  {
    path: 'profile',
    component: Profile,
    canActivate: [authGuard]
  },

  // CHECKOUT
  {
    path: 'checkout',
    component: Checkout,
    canActivate: [authGuard]
  },

  // CUSTOMER ORDERS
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
  {
    path: 'order-confirmation/:id',
    component: OrderConfirmation,
    canActivate: [authGuard]
  },
{
  path: 'admin/orders',
  component: AdminOrders,
  canActivate: [adminGuard]
},
  // ADMIN DASHBOARD
  {
    path: 'admin',
    component: AdminDashboard,
    canActivate: [adminGuard]
  },

  // ADMIN PRODUCT MANAGEMENT
  {
    path: 'admin/products',
    component: ManageProducts,
    canActivate: [adminGuard]
  },

  // ADD NEW PRODUCT
  {
    path: 'admin/products/new',
    component: AdminProductForm,
    canActivate: [adminGuard]
  },
  {
  path: 'admin/orders',
  component: AdminOrders,
  canActivate: [adminGuard]
},
{
  path: 'admin/orders/:id',
  component: AdminOrderDetail,
  canActivate: [adminGuard]
},
{
  path: 'help-support',
  component: HelpSupportComponent
},
  // EDIT PRODUCT
  {
    path: 'admin/products/:id/edit',
    component: AdminProductForm,
    canActivate: [adminGuard]
  },

  // FALLBACK
  {
    path: '**',
    redirectTo: ''
  }

];
