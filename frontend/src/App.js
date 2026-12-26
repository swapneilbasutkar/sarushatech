import "@/App.css";
import { BrowserRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { SiteProvider } from "@/context/SiteContext";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileBar } from "@/components/site/MobileBar";
import { QuoteDialog } from "@/components/site/QuoteDialog";
import { SmoothScroll } from "@/components/site/SmoothScroll";
import { ChatWidget } from "@/components/chat/ChatWidget";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import Home from "@/pages/Home";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Contact from "@/pages/Contact";
import Admin from "@/pages/Admin";
import { SignInPage, SignUpPage } from "@/pages/AuthPages";

const Shell = () => {
  const { pathname } = useLocation();
  const isTeam = /^\/(admin|sign-in|sign-up)/.test(pathname);
  return (
    <>
      <SmoothScroll />
      <Header />
      <main className="pt-[72px]"><Outlet /></main>
      <Footer />
      {!isTeam && <MobileBar />}
      {!isTeam && <ChatWidget />}
      <QuoteDialog />
    </>
  );
};

const Team = () => (
  <ClerkAuthProvider><Outlet /></ClerkAuthProvider>
);

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <SiteProvider>
          <Routes>
            <Route element={<Shell />}>
              <Route path="/" element={<Home />} />
              <Route path="/products" element={<Products />} />
              <Route path="/products/:catId/:slug" element={<ProductDetail />} />
              <Route path="/contact" element={<Contact />} />
              <Route element={<Team />}>
                <Route path="/admin" element={<Admin />} />
                <Route path="/sign-in/*" element={<SignInPage />} />
                <Route path="/sign-up/*" element={<SignUpPage />} />
              </Route>
              <Route path="*" element={<Home />} />
            </Route>
          </Routes>
          <Toaster position="top-center" />
        </SiteProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
