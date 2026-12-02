import { Routes, Route } from 'react-router-dom';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminLoginPage from './pages/AdminLoginPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AdminDashboardPage />} />
      <Route path="/login" element={<AdminLoginPage />} />
    </Routes>
  );
}
