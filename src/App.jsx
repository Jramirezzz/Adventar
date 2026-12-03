import GuestPage from './pages/GuestPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  if (path === '/admin' || path.startsWith('/admin/')) {
    return <AdminPage />;
  }

  return <GuestPage />;
}
