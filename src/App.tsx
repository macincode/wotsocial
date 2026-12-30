/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';
import { CookieConsent, useAnalyticsConsent } from './components/CookieConsent';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ScrollToTop } from './components/ScrollToTop';
import { Home } from './pages/Home';
import { Privacy } from './pages/PrivacyPolicy';
import {TermsConditions} from './pages/TermsConditions';
import {Refund} from './pages/Refund';
import { DataDeletion } from './pages/DataDeletion';
import {Cookies} from './pages/Cookies';
import {AcceptableUse} from './pages/AcceptableUse';
import {Contact} from './pages/Contact';
import {Docs} from './pages/Docs';
import {Changelog} from './pages/Changelog';
import {NotFound} from './pages/NotFound';
import { Dashboard } from './pages/Dashboard';
import { Brands } from './pages/Brands';
import { BrandSetup } from './pages/BrandSetup';
import { Profile } from './pages/Profile';
import { ContentGenerator } from './pages/ContentGenerator';
import { Scheduler } from './pages/Scheduler';
import { Analytics } from './pages/Analytics';
import { Integrations } from './pages/Integrations';
import { AgentStudio } from './pages/AgentStudio';
import { BrandStrategy } from './pages/BrandStrategy';
import { TrendsVault } from './pages/TrendsVault';
import { VideoStudio } from './pages/VideoStudio';
import { MediaLibrary } from './pages/MediaLibrary';
import { MetaAdsStudio } from './pages/MetaAdsStudio';
import { PosterStudio } from './pages/PosterStudio';
import { BlogStudio } from './pages/BlogStudio';
import { InstagramStudio } from './pages/InstagramStudio';
import { WhatsAppStudio } from './pages/WhatsAppStudio';
import { MCPConnectorStudio } from './pages/MCPConnectorStudio';
import { LeadManagementStudio } from './pages/LeadManagementStudio';
import { GoogleAds } from './pages/GoogleAds';
import { Governance } from './pages/Governance';
import { Notifications } from './pages/Notifications';
import { PublishingHistory } from './pages/PublishingHistory';
import { Login } from './pages/Login';
import { Audit } from './pages/Audit';

function AnalyticsGate() {
  const analyticsAccepted = useAnalyticsConsent();
  return analyticsAccepted ? <VercelAnalytics /> : null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<TermsConditions />} />
          <Route path="/refund" element={<Refund />} />
          <Route path='/cookies' element={<Cookies />} />
          <Route path="/data-deletion" element={<DataDeletion />} />
          <Route path="/acceptable-use" element={<AcceptableUse />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/agents" element={<AgentStudio />} />
            <Route path="/brands" element={<Brands />} />
            <Route path="/brand-strategy" element={<BrandStrategy />} />
            <Route path="/brand-strategy/:brandId" element={<BrandStrategy />} />
            <Route path="/trends-vault" element={<TrendsVault />} />
            <Route path="/video-studio" element={<VideoStudio />} />
            <Route path="/media-library" element={<MediaLibrary />} />
            <Route path="/poster-studio" element={<PosterStudio />} />
            <Route path="/blog-studio" element={<BlogStudio />} />
            <Route path="/meta-ads" element={<MetaAdsStudio />} />
            <Route path="/leads" element={<LeadManagementStudio />} />
            <Route path="/instagram-marketing" element={<InstagramStudio />} />
            <Route path="/whatsapp-marketing" element={<WhatsAppStudio />} />
            <Route path="/google-ads" element={<GoogleAds />} />
            <Route path="/mcp-connector" element={<MCPConnectorStudio />} />
            <Route path="/brand-setup" element={<BrandSetup />} />
            <Route path="/brand-setup/:brandId" element={<BrandSetup />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/audit" element={<Audit />} />
            <Route path="/generate" element={<ContentGenerator />} />
            <Route path="/schedule" element={<Scheduler />} />
            <Route path="/publishing" element={<PublishingHistory />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/governance" element={<Governance />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/integrations" element={<Integrations />} />
          </Route>
        </Routes>
        <CookieConsent />
        <AnalyticsGate />
      </Router>
    </ErrorBoundary>
  );
}
