import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import AuthModal from '@/components/AuthModal';
import { fetchApi } from '@/lib/api';
import { Category } from '@/types';

import HomePage from '@/pages/HomePage';
import CategoriesPage from '@/pages/CategoriesPage';
import ProductsPage from '@/pages/ProductsPage';
import CategoryPage from '@/pages/CategoryPage';
import ProductDetailPage from '@/pages/ProductDetailPage';
import CartPage from '@/pages/CartPage';
import CheckoutPage from '@/pages/CheckoutPage';
import TrackSearchPage from '@/pages/TrackSearchPage';
import OrderTrackDetailPage from '@/pages/OrderTrackDetailPage';
import AccountPage from '@/pages/AccountPage';
import AccountLoginPage from '@/pages/AccountLoginPage';
import {
  AboutPage,
  ContactPage,
  DeliveryPolicyPage,
  ReturnPolicyPage,
  TermsPage,
  PrivacyPage,
  NotFoundPage,
} from '@/pages/InfoPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function StoreShell() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    fetchApi<Category[]>('/categories').then((res) => {
      if (Array.isArray(res.data)) {
        setCategories(res.data);
      }
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <Navbar categories={categories} />
      <main className="flex-1 w-full">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/category/:slug" element={<CategoryPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders/track" element={<TrackSearchPage />} />
          <Route path="/orders/:orderNumber/track" element={<OrderTrackDetailPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/login" element={<AccountLoginPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/delivery-policy" element={<DeliveryPolicyPage />} />
          <Route path="/return-policy" element={<ReturnPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <CartDrawer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <StoreShell />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
