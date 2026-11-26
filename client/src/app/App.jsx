import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../features/auth/auth';
import { CartProvider } from '../features/cart/cart';
import { CatalogProvider } from '../features/catalog/catalogContext';
import { StoreProvider } from '../features/stores/store';
import { Layout } from '../layout/Layout';
import { HomePage } from '../features/catalog/HomePage';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ProductPage } from '../features/product/ProductPage';
import { CartPage } from '../features/cart/CartPage';
import { CheckoutPage } from '../features/checkout/CheckoutPage';
import { ConfirmPage } from '../features/checkout/ConfirmPage';
import { AuthPage } from '../features/auth/AuthPage';
import { AccountPage } from '../features/account/AccountPage';
import { AdminPage } from '../features/admin/AdminPage';
import { ShowcasePage } from '../features/showcase/ShowcasePage';
import { NotFoundPage } from '../features/notfound/NotFoundPage';
import { CreditsPage } from '../features/credits/CreditsPage';
import { PublicOfferPage } from '../features/legal/PublicOfferPage';
import { InfoPage, StoreInfoPage } from '../features/legal/InfoPages';

export function App() {
  return (
    <AuthProvider>
      <CatalogProvider>
        <StoreProvider>
          <CartProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/store/:id" element={<ShowcasePage />} />
                <Route path="/p/:slug" element={<ProductPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/confirm/:code" element={<ConfirmPage />} />
                <Route path="/login" element={<AuthPage mode="login" />} />
                <Route path="/register" element={<AuthPage mode="register" />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/credits" element={<CreditsPage />} />
                <Route path="/public-offer" element={<PublicOfferPage />} />
                <Route path="/about" element={<InfoPage route="/about" />} />
                <Route path="/stores" element={<StoreInfoPage />} />
                <Route path="/payment" element={<InfoPage route="/payment" />} />
                <Route path="/privacy" element={<InfoPage route="/privacy" />} />
                <Route path="/delete-account" element={<InfoPage route="/delete-account" />} />
                <Route path="/how-to-order" element={<InfoPage route="/how-to-order" />} />
                <Route path="/payment/erip" element={<InfoPage route="/payment/erip" />} />
                <Route path="/payment/card" element={<InfoPage route="/payment/card" />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </CartProvider>
        </StoreProvider>
      </CatalogProvider>
    </AuthProvider>
  );
}
