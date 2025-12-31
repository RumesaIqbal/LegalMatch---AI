import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import Lawyers from './pages/Lawyers';
import LawyerDetail from './pages/LawyerDetail';
import Invoices from './pages/Invoices';
import Login from './components/Login';
import Register from './components/Register';
import LawyerRecommender from './components/LawyerRecommender';
import LawyerProfile from './components/LawyerProfile';
import BookingPage from './components/BookingPage';
import LawyerDashboard from './components/LawyerDashboard';
import { adminApiFunctions } from './api/adminapi';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [currentForm, setCurrentForm] = useState('login');

  const handleLogin = (userData) => {
    setUser(userData);
    setCurrentForm('login');
  };

  const handleLogout = async () => {
    try {
      // Call API logout for admin users
      if (user && user.user_type === 'admin') {
        await adminApiFunctions.logout();
      }
    } catch (error) {
      console.error('Logout error:', error);
      // Continue with logout even if API call fails
    } finally {
      // Clear user state regardless of API result
      setUser(null);
      setCurrentForm('login');
    }
  };

  const handleRegisterSuccess = () => {
    setCurrentForm('login');
  };

  const switchToRegister = () => {
    setCurrentForm('register');
  };

  const switchToLogin = () => {
    setCurrentForm('login');
  };

  // Render the appropriate form based on currentForm state
  const renderAuthForm = () => {
    if (currentForm === 'login') {
      return (
        <Login 
          onLogin={handleLogin} 
          onSwitchToRegister={switchToRegister}
        />
      );
    } else {
      return (
        <Register 
          onRegisterSuccess={handleRegisterSuccess}
          onSwitchToLogin={switchToLogin}
        />
      );
    }
  };
const AdminDashboard = () => (
  <div style={{ display: "flex", margin: 0, padding: 0 }}>
    <Sidebar onLogout={handleLogout} />
    <div
      style={{
        marginLeft: "290px",
        padding: "20px",
        background: "#111827",
        minHeight: "100vh",
        color: "#fff",
        width: "100%",
        marginTop: 0,
      }}
    >
      <Routes>
        <Route path="/" element={<Dashboard user={user} onLogout={handleLogout} />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/clients/:id" element={<ClientDetail />} />
        <Route path="/lawyers" element={<Lawyers />} />
        <Route path="/lawyers/:id" element={<LawyerDetail />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="*" element={<div>Page Not Found</div>} />
      </Routes>
    </div>
  </div>
);

  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Auth Routes */}
          <Route 
            path="/login" 
            element={
              user ? (
                <Navigate to={
                  user.user_type === 'client' ? '/recommender' : 
                  user.user_type === 'lawyer' ? '/lawyer-dashboard' : 
                  '/admin-dashboard'
                } />
              ) : (
                renderAuthForm()
              )
            } 
          />
          <Route 
            path="/register" 
            element={
              user ? (
                <Navigate to={
                  user.user_type === 'client' ? '/recommender' : 
                  user.user_type === 'lawyer' ? '/lawyer-dashboard' : 
                  '/admin-dashboard'
                } />
              ) : (
                renderAuthForm()
              )
            } 
          />

          {/* Client Routes */}
          <Route 
            path="/recommender" 
            element={
              user && user.user_type === 'client' ? (
                <LawyerRecommender user={user} onLogout={handleLogout} />
              ) : (
                <Navigate to="/login" />
              )
            } 
          />

          {/* Lawyer Routes */}
          <Route 
            path="/lawyer-dashboard" 
            element={
              user && user.user_type === 'lawyer' ? (
                <LawyerDashboard user={user} onLogout={handleLogout} />
              ) : (
                <Navigate to="/login" />
              )
            } 
          />

          {/* Admin Routes */}
          <Route 
            path="/admin-dashboard/*" 
            element={
              user && user.user_type === 'admin' ? (
                <AdminDashboard />
              ) : (
                <Navigate to="/login" />
              )
            } 
          />

          {/* Public Routes */}
          <Route path="/lawyer/:id" element={<LawyerProfile />} />
          <Route path="/book/:lawyerId" element={<BookingPage />} />

          {/* Default Route */}
          <Route 
            path="/" 
            element={<Navigate to={user ? "/recommender" : "/login"} />} 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;