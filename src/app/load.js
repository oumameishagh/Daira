/* The app chunk. The landing calls this on hover, focus or press of "Open Daira", so the app is
   already downloading when the visitor lands on /start, and never downloaded by those who don't. */
export const loadApp = () => import('./AppRoot.jsx');
