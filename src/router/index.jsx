import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import PageLoader from '../components/common/PageLoader/PageLoader';
import SellerLayout from '../components/layout/SellerLayout/SellerLayout';
import MaintenanceGuard from '../components/common/MaintenanceGuard';
const Support = lazy(() => import('../pages/Support/Support'));
// For Inventory
const Inventory = lazy(() => import("../pages/Inventory/Inventory"));
//settings
const Maintenance = lazy(() => import('../pages/Maintenance/Maintenance'));
const Settings = lazy(() => import('../pages/Settings/Setting'));


import Login from '../pages/Auth/Login';
const ForgotPassword = lazy(() => import('../pages/Auth/ForgotPassword'));
const OnboardingEntry = lazy(() => import('../pages/Onboarding/OnboardingEntry'));
const SellerOnboarding = lazy(() => import('../pages/Onboarding/SellerOnboarding'));
const RegistrationSuccess = lazy(() => import('../pages/Onboarding/RegistrationSuccess'));
const OnboardingRedirect = lazy(() => import('../pages/Onboarding/OnboardingRedirect'));
const Dashboard = lazy(() => import('../pages/Dashboard/Dashboard'));
const Products = lazy(() => import('../pages/Products/Products'));
const ProductForm = lazy(() => import('../pages/ProductForm/ProductForm'));
const SellerReviews = lazy(()=> import('../pages/SellerReviews/SellerReviews'));
const Orders = lazy(() => import('../pages/Orders/Orders'));
const Analytics = lazy(() => import('../pages/Analytics/Analytics'));
const Profile = lazy(() => import('../pages/Profile/Profile'));
const Wallet       = lazy(() => import('../pages/Wallet/Wallet'));
const Coupons = lazy(() => import('../pages/Coupons/Coupons'));
const Notifications = lazy(() => import('../pages/Notifications/Notifications'));
const Returns = lazy(() => import('../pages/Returns/SellerReturns'));
const SellerCMS = lazy(() => import('../pages/CMS/SellerCMS'));
const DeleteAccount = lazy(() => import('../pages/DeleteAccount/DeleteAccount'));
const TermsAndConditions = lazy(() => import('../pages/TermsAndConditions/TermsAndConditions'));
const SellerPolicies = lazy(() => import('../pages/SellerPolicies/SellerPolicies'));
// QUICK / Minutes
const QuickOverview = lazy(() => import('../pages/Quick/QuickOverview'));
const QuickOrders = lazy(() => import('../pages/Quick/QuickOrders'));
const QuickProducts = lazy(() => import('../pages/Quick/QuickProducts'));
const QuickInventory = lazy(() => import('../pages/Quick/QuickInventory'));
const QuickReturns = lazy(() => import('../pages/Quick/QuickReturns'));
const QuickCMS = lazy(() => import('../pages/Quick/QuickCMS'));
const ShippingConfig = lazy(() => import('../pages/Quick/ShippingConfig')); // Platform / Self shipping switch
import QuickGate from '../components/QuickGate/QuickGate'; // locks QUICK pages while QUICK is OFF

export const PrivateRoute = ({ children }) => {
  const { isAuthenticated, user, authChecked } = useSelector((s) => s.auth);
  if (!authChecked) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user && user.role !== 'seller') return <Navigate to="/login" replace />;

  if (user?.seller_status !== 'approved') {
    if (user?.seller_status === 'pending' || user?.seller_status === 'rejected') {
      return <Navigate to="/onboarding/success" replace />;
    }
    return <Navigate to="/onboarding" replace />;
  }

  return children;
};

export const GuestRoute = ({ children }) => {
  const { isAuthenticated, user, authChecked } = useSelector((s) => s.auth || {});
  const location = useLocation();

  const isAuthPath = location.pathname === '/login' || location.pathname === '/register';

  if (isAuthenticated && isAuthPath) {
    if (!authChecked) return <PageLoader />;
    if (user?.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    if (user?.seller_status === 'approved') return <Navigate to="/dashboard" replace />;
    if (user?.seller_status === 'pending' || user?.seller_status === 'rejected') {
      return <Navigate to="/onboarding/success" replace />;
    }
    return <Navigate to="/onboarding" replace />;
  }

  return children || null;
};

const AppRouter = () => (
  <BrowserRouter>
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
        <Route 
          path="/register" 
          element={
            <GuestRoute>
                <OnboardingEntry />
            </GuestRoute>
          } 
          />

          <Route
          path="/onboarding/success"
          element={<RegistrationSuccess />}
          />
   

          {/* 🌟 ADDED: Handle the base /onboarding URL by redirecting to Step 1 */}
          <Route 
            path="/onboarding" 
             element={<OnboardingRedirect />}
          />

          <Route
          path="/onboarding/:step"
          element={
              <SellerOnboarding />
          }
          />

          <Route path="/maintenance" element={<MaintenanceGuard><Maintenance /></MaintenanceGuard>} />
          <Route element={<MaintenanceGuard><PrivateRoute><SellerLayout /></PrivateRoute></MaintenanceGuard>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductForm />} />
          <Route path="/products/:id/edit" element={<ProductForm />} />
          <Route path="/sellerreviews" element={<SellerReviews />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/support" element={<Support />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/inventory" element={<Inventory />} />
           <Route path="/wallet" element={<Wallet />} />
          <Route path="/coupons" element={<Coupons />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/cms" element={<SellerCMS />} />
          {/* QUICK / Minutes */}
          <Route path="/quick" element={<QuickGate><QuickOverview /></QuickGate>} />
          <Route path="/quick/orders" element={<QuickGate><QuickOrders /></QuickGate>} />
          <Route path="/quick/products" element={<QuickProducts />} />
          <Route path="/quick/inventory" element={<QuickInventory />} />
          <Route path="/quick/returns" element={<QuickGate><QuickReturns /></QuickGate>} />
          <Route path="/quick/cms" element={<QuickGate><QuickCMS /></QuickGate>} />
          <Route path="/quick/shipping-config" element={<ShippingConfig />} />
        </Route>

        {/* ✅ Public routes - no auth needed */}
        <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="/seller-policies" element={<SellerPolicies />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
);

export default AppRouter;