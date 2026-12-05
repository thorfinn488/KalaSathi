import React, { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { OrderDashboardPage } from './pages/OrderDashboardPage';
import { AddProductPage } from './pages/AddProductPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { AdminPage } from './pages/AdminPage';
import { PublicMarketplacePage } from './pages/PublicMarketplacePage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { HeritageMapPage } from './pages/HeritageMapPage';
import { MobileRuntime } from './components/MobileRuntime';
import { resolveMobileRoute } from './utils/mobileLinks';

const showOrderDashboard = import.meta.env.VITE_SHOW_ORDER_DASHBOARD === 'true';

interface NavigationEntry {
  tab: string;
  productId: string | null;
}

function MainApp() {
  const { user, loading, sessionError } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [navigation, setNavigation] = useState<NavigationEntry[]>([
    { tab: 'marketplace', productId: null },
  ]);
  const currentEntry = navigation[navigation.length - 1];
  const currentTab = currentEntry.tab;
  const selectedProductId = currentEntry.productId;
  const initialWebLinkHandled = useRef(false);

  const setCurrentTab = useCallback((tab: string, productId: string | null = null) => {
    setNavigation((previous) => {
      const current = previous[previous.length - 1];
      if (current.tab === tab && current.productId === productId) return previous;
      return [...previous, { tab, productId }];
    });
  }, []);

  const navigateBack = useCallback(() => {
    setNavigation((previous) => {
      if (previous.length > 1) return previous.slice(0, -1);
      return previous;
    });
    if (navigation.length === 1 && Capacitor.getPlatform() === 'android') {
      void CapacitorApp.exitApp().catch((error: unknown) => {
        console.error('Unable to close the mobile app.', error);
      });
    }
  }, [navigation.length]);

  const openMobileUrl = useCallback((url: string) => {
    const route = resolveMobileRoute(url, import.meta.env.VITE_APP_LINK_HOST || '');
    if (!route) return;

    if (route.tab === 'product-detail' && route.productId) {
      setNavigation([
        { tab: 'marketplace', productId: null },
        { tab: 'product-detail', productId: route.productId },
      ]);
      return;
    }

    const protectedTabs = ['dashboard', 'add-product', 'opportunities', 'ai-assistant', 'admin'];
    const destination = !loading && !user && protectedTabs.includes(route.tab)
      ? 'login'
      : route.tab;
    setNavigation([{ tab: destination, productId: null }]);
  }, [loading, user]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let active = true;
    let removeBackButton: (() => Promise<void>) | undefined;
    let removeUrlOpen: (() => Promise<void>) | undefined;

    const addListeners = async () => {
      try {
        const backListener = await CapacitorApp.addListener('backButton', navigateBack);
        const urlListener = await CapacitorApp.addListener('appUrlOpen', ({ url }) => {
          if (active) openMobileUrl(url);
        });
        if (!active) {
          await backListener.remove();
          await urlListener.remove();
          return;
        }

        removeBackButton = () => backListener.remove();
        removeUrlOpen = () => urlListener.remove();
        const launchUrl = await CapacitorApp.getLaunchUrl();
        if (active && launchUrl?.url) openMobileUrl(launchUrl.url);
      } catch (error) {
        console.error('Unable to initialize mobile navigation listeners.', error);
      }
    };

    void addListeners();
    return () => {
      active = false;
      if (removeBackButton) void removeBackButton();
      if (removeUrlOpen) void removeUrlOpen();
    };
  }, [navigateBack, openMobileUrl]);

  useEffect(() => {
    if (Capacitor.isNativePlatform() || loading || initialWebLinkHandled.current) return;
    initialWebLinkHandled.current = true;
    openMobileUrl(window.location.href);
  }, [loading, openMobileUrl]);

  useEffect(() => {
    if (loading || user) return;
    const protectedTabs = ['dashboard', 'add-product', 'opportunities', 'ai-assistant', 'admin'];
    if (protectedTabs.includes(currentTab)) {
      setNavigation([{ tab: 'login', productId: null }]);
    }
  }, [currentTab, loading, user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF5EA] flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 rounded-2xl bg-[#1B2352] text-[#E4C27A] flex items-center justify-center shadow-xl shadow-[#1B2352]/20 mb-4 animate-pulse border border-[#E4C27A]/40">
          <span className="font-serif font-black text-3xl text-[#F59E0B]">क</span>
        </div>
        <p className="text-[#1F1A2E] font-serif font-bold text-lg">Loading KalaSathi Heritage Platform...</p>
        <p className="text-[#5E576B] text-xs mt-1">Connecting to rural master artisan clusters</p>
      </div>
    );
  }

  // Handle explicit Login / Register navigation
  if (!user) {
    if (currentTab === 'register') {
      return (
        <RegisterPage
          onSuccess={() => setCurrentTab('dashboard')}
          onNavigateLogin={() => setCurrentTab('login')}
        />
      );
    }
    if (currentTab === 'login') {
      return (
        <LoginPage
          onSuccess={() => setCurrentTab('dashboard')}
          onNavigateRegister={() => setCurrentTab('register')}
        />
      );
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5EA] text-[#1F1A2E]">
      <Navbar currentTab={currentTab} setCurrentTab={setCurrentTab} />
      {sessionError && (
        <p className="bg-rose-50 px-4 py-3 text-center text-sm text-rose-800" role="alert">
          {sessionError}
        </p>
      )}

      <main className="flex-1 pb-16">
        {currentTab === 'marketplace' && (
          <PublicMarketplacePage
            onSelectProduct={(id) => {
              setCurrentTab('product-detail', id);
            }}
            onEnterStudio={() => setCurrentTab('login')}
          />
        )}

        {currentTab === 'heritage-map' && (
          <HeritageMapPage
            onExploreMarketplace={() => setCurrentTab('marketplace')}
          />
        )}

        {currentTab === 'dashboard' && user && (
          <DashboardPage
            onAddProduct={() => setCurrentTab('add-product')}
            onSelectProduct={(id) => {
              setCurrentTab('product-detail', id);
            }}
          />
        )}

        {showOrderDashboard && currentTab === 'order-dashboard' && user?.role === 'ADMIN' && (
          <OrderDashboardPage onAddProduct={() => setCurrentTab('add-product')} />
        )}

        {currentTab === 'add-product' && (user?.role === 'ARTISAN' || user?.role === 'ADMIN') && (
          <AddProductPage
            onComplete={(id) => {
              setCurrentTab('product-detail', id);
            }}
            onCancel={() => setCurrentTab('dashboard')}
          />
        )}

        {currentTab === 'product-detail' && selectedProductId && (
          <ProductDetailPage
            productId={selectedProductId}
            onBack={navigateBack}
          />
        )}

        {currentTab === 'opportunities' && (user?.role === 'BUYER' || user?.role === 'ADMIN') && <OpportunitiesPage />}

        {currentTab === 'ai-assistant' && user && (
          <AiAssistantPage />
        )}
        {currentTab === 'admin' && user?.role === 'ADMIN' && <AdminPage />}
      </main>

      {/* Heritage Footer matching Reference Design */}
      <footer className="bg-[#1B2352] text-[#F3EBDA] border-t border-[#E4C27A]/20 pt-14 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            {/* Brand column */}
            <div className="space-y-4 lg:col-span-2 max-w-md">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/10 text-[#E4C27A] flex items-center justify-center border border-[#E4C27A]/30">
                  <span className="font-serif font-black text-lg text-[#F59E0B]">क</span>
                </div>
                <span className="font-serif font-bold text-2xl text-white">KalaSathi</span>
              </div>
              <p className="text-sm text-[#F3EBDA]/85 leading-relaxed">
                Our mission: bring India's GI-tagged artisans directly to the world, with fairness and verifiable proof at every step.
              </p>
              <p className="text-xs text-[#F3EBDA]/60">
                Empowering rural master artisans with AI cataloging, transparent fair pricing, and direct B2B market linkage.
              </p>
            </div>

            {/* Platform links */}
            <div>
              <h4 className="font-serif font-bold text-base text-[#E4C27A] mb-3">Explore & Connect</h4>
              <ul className="space-y-2 text-sm text-[#F3EBDA]/80">
                <li>
                  <button onClick={() => setCurrentTab('marketplace')} className="hover:text-white hover:underline transition-colors text-left">
                    Explore Certified Crafts
                  </button>
                </li>
                <li>
                  <button onClick={() => setCurrentTab('heritage-map')} className="hover:text-white hover:underline transition-colors text-left">
                    Heritage Cluster Map
                  </button>
                </li>
                <li>
                  <button onClick={() => setCurrentTab(user ? 'dashboard' : 'login')} className="hover:text-white hover:underline transition-colors text-left">
                    Artisan Studio
                  </button>
                </li>
                <li>
                  <button onClick={() => setCurrentTab('opportunities')} className="hover:text-white hover:underline transition-colors text-left">
                    B2B Corporate Procurement
                  </button>
                </li>
              </ul>
            </div>

            {/* Assurance & Governance */}
            <div>
              <h4 className="font-serif font-bold text-base text-[#E4C27A] mb-3">Cluster Commitments</h4>
              <ul className="space-y-2 text-xs text-[#F3EBDA]/75">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4C27A]" /> 100% GI Origin Authenticated
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4C27A]" /> 40% Raw-Material Advance
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4C27A]" /> Zero Intermediary Commissions
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4C27A]" /> Verifiable ESG Impact Certificates
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F3EBDA]/60">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white/90">Language:</span>
              <div className="inline-flex rounded-full border border-white/20 p-0.5 bg-white/5">
                <button
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    language === 'en' ? 'bg-[#F3EBDA] text-[#1B2352]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  onClick={() => setLanguage('hi')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    language === 'hi' ? 'bg-[#F3EBDA] text-[#1B2352]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>

            <p>© {new Date().getFullYear()} KalaSathi Heritage Foundation. Living Heritage Meets Global Commerce.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <LanguageProvider>
          <MobileRuntime>
            <MainApp />
          </MobileRuntime>
          {import.meta.env.PROD && !Capacitor.isNativePlatform() && <SpeedInsights />}
        </LanguageProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
