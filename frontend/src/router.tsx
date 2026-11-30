import { Outlet } from '@tanstack/react-router';
import { createRouter, createRoute, createRootRoute } from '@tanstack/react-router';
import { LandingPage } from './pages/LandingPage';
import { SignupPage } from './pages/SignupPage';
import { StoriesPage } from './pages/StoriesPage';
import { MemoryBooksPage } from './pages/MemoryBooksPage';

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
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

const routeTree = rootRoute.addChildren([indexRoute, signupRoute, storiesRoute, memoryBooksRoute]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
