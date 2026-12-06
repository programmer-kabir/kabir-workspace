import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './routes/ProtectedRoute';
import ReviewerLayout from './layouts/ReviewerLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import TeamList from './pages/TeamList';
import StaffReview from './pages/StaffReview';
import Leaderboard from './pages/Leaderboard';
import CompletedReviews from './pages/CompletedReviews';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Reports from './pages/Reports';
import Credits from './pages/Credits';
import BrandResources from './pages/BrandResources';
import VideoReviewQA from './pages/VideoReviewQA';
import TeamTasks from './pages/TeamTasks';
import TeamMarketplace from './pages/TeamMarketplace';
import TeamAttendanceReport from './pages/TeamAttendanceReport';
import NotFound from './pages/NotFound';

const TeamTaskRedirect = ({ status }) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('status', status);
  return <Navigate to={`/team-tasks?${params.toString()}`} replace />;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />

          <Route path="/" element={
            <ProtectedRoute>
              <ReviewerLayout><Dashboard /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/video-review" element={
            <ProtectedRoute>
              <ReviewerLayout><VideoReviewQA /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/brand-resources" element={
            <ProtectedRoute>
              <ReviewerLayout><BrandResources /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/pending" element={<TeamTaskRedirect status="In Review" />} />

          <Route path="/completed" element={
            <ProtectedRoute>
              <ReviewerLayout><CompletedReviews /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/rejected" element={<TeamTaskRedirect status="Rejected" />} />

          <Route path="/team" element={
            <ProtectedRoute>
              <ReviewerLayout><TeamList /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/review/:id" element={
            <ProtectedRoute>
              <ReviewerLayout><StaffReview /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/leaderboard" element={
            <ProtectedRoute>
              <ReviewerLayout><Leaderboard /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/profile" element={
            <ProtectedRoute>
              <ReviewerLayout><Profile /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/settings" element={
            <ProtectedRoute>
              <ReviewerLayout><Settings /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/reports" element={
            <ProtectedRoute>
              <ReviewerLayout><Reports /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/credits" element={
            <ProtectedRoute>
              <ReviewerLayout><Credits /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/team-tasks" element={
            <ProtectedRoute>
              <ReviewerLayout><TeamTasks /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/marketplace" element={
            <ProtectedRoute>
              <ReviewerLayout><TeamMarketplace /></ReviewerLayout>
            </ProtectedRoute>
          } />

          <Route path="/team-attendance" element={
            <ProtectedRoute>
              <ReviewerLayout><TeamAttendanceReport /></ReviewerLayout>
            </ProtectedRoute>
          } />

          {/* 404 Catch-All Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
