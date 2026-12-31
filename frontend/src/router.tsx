import { Outlet, redirect } from '@tanstack/react-router';
import { createRouter, createRoute, createRootRoute } from '@tanstack/react-router';
import { AdminLayout } from './admin/AdminLayout';
import { AdminLoginPage } from './admin/AdminLoginPage';
import { AdminOverviewPage } from './admin/AdminOverviewPage';
import { AdminResourcePage } from './admin/AdminResourcePage';
import { AdminPaymentsPage } from './admin/AdminPaymentsPage';
import { AdminBooksPage } from './admin/AdminBooksPage';
import { AdminStoragePage } from './admin/AdminStoragePage';
import { AdminAuditPage } from './admin/AdminAuditPage';
import { AdminAnalyticsPage } from './admin/AdminAnalyticsPage';
import { AdminModerationPage } from './admin/AdminModerationPage';
import { AdminBillingPage } from './admin/AdminBillingPage';
import { AdminOpsPage } from './admin/AdminOpsPage';
import { AdminFamilyDetailPage } from './admin/AdminFamilyDetailPage';
import { AdminMediaPage } from './admin/AdminMediaPage';
import { AdminCampaignsPage } from './admin/AdminCampaignsPage';
import { AdminSecurityPage } from './admin/AdminSecurityPage';
import { AdminPipelinePage } from './admin/AdminPipelinePage';
import { AdminCompliancePage } from './admin/AdminCompliancePage';
import { AdminOrdersPage } from './admin/AdminOrdersPage';
import { AdminLocalisationPage, AdminScheduledReportsPage } from './admin/AdminReportsPage';
import { ReportSnapshotPage } from './pages/ReportSnapshotPage';
import { getAdminToken } from './admin/adminApi';
import { LandingPage } from './pages/LandingPage';
import { SignupPage } from './pages/SignupPage';
import { StoriesPage } from './pages/StoriesPage';
import { MemoryBooksPage } from './pages/MemoryBooksPage';
import { LoginPage } from './pages/LoginPage';
import { FirstMemoryPage } from './pages/FirstMemoryPage';
import { DashboardLayout } from './dashboard/DashboardLayout';
import { OurFamilyPage } from './pages/dashboard/OurFamilyPage';
import { MemoriesPage } from './pages/dashboard/MemoriesPage';
import { PhotosPage } from './pages/dashboard/PhotosPage';
import { LibraryPage } from './pages/dashboard/LibraryPage';
import { LovedOnesPage } from './pages/dashboard/LovedOnesPage';
import { TimelinePage } from './pages/dashboard/TimelinePage';
import { CapsulesPage } from './pages/dashboard/CapsulesPage';
import { QuestionsPage } from './pages/dashboard/QuestionsPage';
import { InvitePage } from './pages/dashboard/InvitePage';
import { MemoryBookPage } from './pages/dashboard/MemoryBookPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';
import { WhatsAppPage } from './pages/dashboard/WhatsAppPage';
import { VoiceStudioPage } from './pages/dashboard/VoiceStudioPage';
import { ArchivePage } from './pages/dashboard/ArchivePage';
import { EventsPage } from './pages/dashboard/EventsPage';
import { PublicBookPage } from './pages/PublicBookPage';
import { GuestContributePage } from './pages/GuestContributePage';
import { EventWallPage } from './pages/EventWallPage';
import { ResetPasswordPage, VerifyEmailPage } from './pages/AuthTokenPages';
import { AboutPage } from './pages/static/AboutPage';
import { PricingPage } from './pages/static/PricingPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { InfoPage } from './pages/static/InfoPage';
import { INFO_PAGES } from './pages/static/infoContent';
import { ContactPage } from './pages/static/ContactPage';
import { PrivacyPage } from './pages/static/PrivacyPage';
import { TermsPage } from './pages/static/TermsPage';
import { NotFoundPage } from './pages/static/NotFoundPage';

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <LandingPage />,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/home',
  component: () => <LandingPage />,
});

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signup',
  component: () => <SignupPage />,
});

const storiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stories',
  component: () => <StoriesPage />,
});

const memoryBooksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/memory-books',
  component: () => <MemoryBooksPage />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: () => <LoginPage />,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  component: () => <ResetPasswordPage />,
});

const verifyEmailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verify-email',
  component: () => <VerifyEmailPage />,
});

const guestRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/guest/$token',
  component: () => <GuestContributePage />,
});

const wallRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/wall/$token',
  component: () => <EventWallPage />,
});

const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/about',
  component: () => <AboutPage />,
});

const pricingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pricing',
  component: () => <PricingPage />,
});

const checkoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/checkout',
  component: () => <CheckoutPage />,
});

const contactRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/contact',
  component: () => <ContactPage />,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy',
  component: () => <PrivacyPage />,
});

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/terms',
  component: () => <TermsPage />,
});

const privacyPolicyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy-policy',
  component: () => <PrivacyPage />,
});

const infoRoutes = Object.entries(INFO_PAGES).map(([path, content]) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path,
    component: () => <InfoPage content={content} />,
  }),
);

const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  component: () => <NotFoundPage />,
});

const firstMemoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/onboarding/first-memory',
  component: () => <FirstMemoryPage />,
});

const adminLoginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/login',
  component: AdminLoginPage,
});

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  beforeLoad: () => {
    if (typeof window !== 'undefined' && !getAdminToken()) {
      throw redirect({ to: '/admin/login' });
    }
  },
  component: AdminLayout,
});

const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/',
  component: AdminOverviewPage,
});

const adminPaymentsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'payments',
  component: AdminPaymentsPage,
});

const adminBooksRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'books',
  component: AdminBooksPage,
});

const adminStorageRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'storage',
  component: AdminStoragePage,
});

const adminAuditRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'audit-log',
  component: AdminAuditPage,
});

const adminAnalyticsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'analytics',
  component: AdminAnalyticsPage,
});

const adminModerationRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'moderation',
  component: AdminModerationPage,
});

const adminBillingRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'billing',
  component: AdminBillingPage,
});

const adminOperationsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'operations',
  component: AdminOpsPage,
});

const adminFamilyDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'families/$id',
  component: AdminFamilyDetailPage,
});

const adminMediaRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'media',
  component: AdminMediaPage,
});

const adminCampaignsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'campaigns',
  component: AdminCampaignsPage,
});

const adminSecurityRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'security',
  component: AdminSecurityPage,
});

const adminPipelineRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'pipeline',
  component: AdminPipelinePage,
});

const adminComplianceRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'compliance',
  component: AdminCompliancePage,
});

const adminOrdersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'print-orders',
  component: AdminOrdersPage,
});

const adminReportsSchedRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'reportsched',
  component: AdminScheduledReportsPage,
});

const adminLocalisationRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'localisation',
  component: AdminLocalisationPage,
});

const reportSnapshotRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/report/$token',
  component: () => <ReportSnapshotPage />,
});

const adminResourceRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '$resource',
  component: AdminResourcePage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: () => <DashboardLayout />,
});

const dashboardIndexRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/dashboard/our-family' });
  },
});

const ourFamilyRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'our-family',
  component: () => <OurFamilyPage />,
});

const memoriesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'memories',
  component: () => <MemoriesPage />,
});

const photosRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'photos',
  component: () => <PhotosPage />,
});

const libraryRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'library',
  component: () => <LibraryPage />,
});

const lovedOnesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'loved-ones',
  component: () => <LovedOnesPage />,
});

const timelineRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'timeline',
  component: () => <TimelinePage />,
});

const capsulesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'capsules',
  component: () => <CapsulesPage />,
});

const questionsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'questions',
  component: () => <QuestionsPage />,
});

const inviteRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'invite',
  component: () => <InvitePage />,
});

const memoryBookRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'memory-book',
  component: () => <MemoryBookPage />,
});

const publicBookRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/share/book/$token',
  component: () => <PublicBookPage />,
});

const settingsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'settings',
  component: () => <SettingsPage />,
});

const whatsAppRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'whatsapp',
  component: () => <WhatsAppPage />,
});

const voiceStudioRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'voice',
  component: () => <VoiceStudioPage />,
});

const archiveRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'archive',
  component: () => <ArchivePage />,
});

const eventsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: 'events',
  component: () => <EventsPage />,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  homeRoute,
  signupRoute,
  storiesRoute,
  memoryBooksRoute,
  loginRoute,
  resetPasswordRoute,
  verifyEmailRoute,
  guestRoute,
  wallRoute,
  aboutRoute,
  pricingRoute,
  checkoutRoute,
  contactRoute,
  privacyRoute,
  privacyPolicyRoute,
  termsRoute,
  ...infoRoutes,
  firstMemoryRoute,
  publicBookRoute,
  reportSnapshotRoute,
  adminLoginRoute,
  adminRoute.addChildren([
    adminIndexRoute,
    adminPaymentsRoute,
    adminBooksRoute,
    adminStorageRoute,
    adminAuditRoute,
    adminAnalyticsRoute,
    adminModerationRoute,
    adminBillingRoute,
    adminOperationsRoute,
    adminFamilyDetailRoute,
    adminMediaRoute,
    adminCampaignsRoute,
    adminSecurityRoute,
    adminPipelineRoute,
    adminComplianceRoute,
    adminOrdersRoute,
    adminReportsSchedRoute,
    adminLocalisationRoute,
    adminResourceRoute,
  ]),
  dashboardRoute.addChildren([
    dashboardIndexRoute,
    ourFamilyRoute,
    memoriesRoute,
    photosRoute,
    libraryRoute,
    lovedOnesRoute,
    timelineRoute,
    capsulesRoute,
    questionsRoute,
    memoryBookRoute,
    inviteRoute,
    settingsRoute,
    whatsAppRoute,
    voiceStudioRoute,
    archiveRoute,
    eventsRoute,
  ]),
  notFoundRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
