import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApiFunctions, setAuthData } from '../api/adminapi';
import './Login.css';

const Login = ({ onLogin, onSwitchToRegister }) => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    user_type: 'client'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    // Clear error when user starts typing
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (formData.user_type === 'admin') {
        await handleAdminLogin();
      } else {
        await handleClientLawyerLogin();
      }
    } catch (error) {
      setError('Login failed. Please check your connection and try again.');
      console.error('Login error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClientLawyerLogin = async () => {
    const response = await fetch('http://127.0.0.1:8000/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData)
    });

    const data = await response.json();

    if (data.success) {
      onLogin({
        ...data,
        email: formData.email,
        user_type: formData.user_type
      });
      
      // Redirect based on user type
      if (formData.user_type === 'client') {
        navigate('/recommender');
      } else if (formData.user_type === 'lawyer') {
        navigate('/lawyer-dashboard');
      }
    } else {
      setError(data.message);
    }
  };

  const handleAdminLogin = async () => {
    try {
      console.log("Admin login attempt:", formData.email);
      
      const result = await adminApiFunctions.login(formData.email, formData.password);
      console.log("Admin login response:", result);

      if (result.success) {
        // Store admin data in localStorage
        setAuthData('admin-token', {
          id: result.admin_id,
          name: result.name,
          email: result.email,
          role: result.role,
          user_type: 'admin'
        });

        const adminData = {
          success: true,
          user_id: result.admin_id,
          name: result.name,
          email: result.email,
          user_type: 'admin',
          role: result.role
        };
        
        onLogin(adminData);
        navigate('/admin-dashboard');
      } else {
        setError(result.message || 'Invalid admin credentials');
      }
    } catch (error) {
      console.error('Admin login error:', error);
      setError(error.response?.data?.message || error.message || 'Admin login failed');
    }
  };

  // Demo accounts data - Updated to use actual database accounts
  const demoAccounts = {
    client: [
      { email: 'client@example.com', password: 'password', name: 'Demo Client' },
      { email: 'john.doe@example.com', password: 'password', name: 'John Doe' }
    ],
    lawyer: [
      { email: 'sarah.johnson@example.com', password: 'password', name: 'Sarah Johnson' },
      { email: 'm.ahmed@example.com', password: 'password', name: 'Mohammed Ahmed' },
      { email: 'a.khan@example.com', password: 'password', name: 'Ayesha Khan' }
    ],
    admin: [
      // These will be populated with actual admin accounts from your database
      // You can add more from your ADMIN table
      { email: 'admin@example.com', password: 'admin123', name: 'System Admin' },
      { email: 'admin@legalmatch.com', password: 'admin123', name: 'LegalMatch Admin' }
    ]
  };

  // Function to fetch actual admin accounts from database
  const fetchAdminAccounts = async () => {
    try {
      // This would be a new endpoint to get admin accounts for demo purposes
      // For now, we'll use the static ones and you can add your actual admin emails
      console.log("Fetching admin accounts from database...");
      
      // You can add your actual admin emails here from your ADMIN table
      const actualAdminAccounts = [
        { email: 'admin@example.com', password: 'admin123', name: 'System Admin' },
        { email: 'admin@legalmatch.com', password: 'admin123', name: 'LegalMatch Admin' },
        // Add more admin accounts from your database here:
        // { email: 'youradmin@email.com', password: 'yourpassword', name: 'Your Admin Name' },
      ];
      
      return actualAdminAccounts;
    } catch (error) {
      console.error('Error fetching admin accounts:', error);
      return demoAccounts.admin; // Fallback to static accounts
    }
  };

  const fillDemoAccount = async (type, accountIndex = 0) => {
    let account;
    
    if (type === 'admin') {
      // For admin, use the actual demo accounts
      account = demoAccounts.admin[accountIndex];
    } else {
      account = demoAccounts[type][accountIndex];
    }
    
    setFormData({
      email: account.email,
      password: account.password,
      user_type: type
    });
    setError('');
  };

  // Quick login handler for testing any admin account
  const handleQuickAdminLogin = async (email, password) => {
    setFormData({
      email: email,
      password: password,
      user_type: 'admin'
    });
    
    // Auto-submit after a short delay
    setTimeout(() => {
      document.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }, 100);
  };

  return (
    <div className="login-container">
      <div className="login-background"></div>
      
      {/* Floating elements */}
      <div className="floating-element" style={{
        top: '20%', left: '10%', width: '120px', height: '120px',
        background: 'radial-gradient(circle, #4f46e5 0%, transparent 70%)',
        animationDelay: '0s'
      }}></div>
      <div className="floating-element" style={{
        top: '70%', left: '80%', width: '80px', height: '80px',
        background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)',
        animationDelay: '2s'
      }}></div>
      <div className="floating-element" style={{
        top: '40%', left: '90%', width: '60px', height: '60px',
        background: 'radial-gradient(circle, #10b981 0%, transparent 70%)',
        animationDelay: '4s'
      }}></div>
      
      <form onSubmit={handleSubmit} className="login-form">
        <div className="login-logo">
          <div className="login-logo-icon">⚖️</div>
          <span>LegalMatch AI</span>
        </div>
        
        <h2 className="login-title">Welcome Back</h2>
        <p className="login-subtitle">Sign in to your account</p>
        
        {error && <div className="login-error">{error}</div>}
        
        <div className="login-form-group">
          <label className="login-label">User Type</label>
          <select 
            name="user_type" 
            value={formData.user_type} 
            onChange={handleChange}
            className="login-select"
            required
          >
            <option value="client">Client</option>
            <option value="lawyer">Lawyer</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="login-form-group">
          <label className="login-label">Email Address</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Enter your email"
            className="login-input"
            required
          />
        </div>

        <div className="login-form-group">
          <label className="login-label">Password</label>
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Enter your password"
            className="login-input"
            required
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="login-button"
        >
          {loading ? (
            <>
              <span className="button-icon">🔄</span>
              Signing In...
            </>
          ) : (
            <>
              <span className="button-icon">🔑</span>
              Sign In
            </>
          )}
        </button>

        <div className="login-divider">
          <span>or</span>
        </div>

        <button 
          type="button"
          onClick={onSwitchToRegister}
          className="register-button"
        >
          <span className="button-icon">📝</span>
          Create New Account
        </button>

        <div className="login-demo-accounts">
          <div className="login-demo-title">Quick Login (Demo Accounts):</div>
          
          <div className="login-demo-section">
            <div className="login-demo-section-title">👥 Client Accounts:</div>
            {demoAccounts.client.map((account, index) => (
              <button
                key={index}
                type="button"
                onClick={() => fillDemoAccount('client', index)}
                className="login-demo-account-btn"
              >
                {account.email}
              </button>
            ))}
          </div>

          <div className="login-demo-section">
            <div className="login-demo-section-title">⚖️ Lawyer Accounts:</div>
            {demoAccounts.lawyer.map((account, index) => (
              <button
                key={index}
                type="button"
                onClick={() => fillDemoAccount('lawyer', index)}
                className="login-demo-account-btn"
              >
                {account.email}
              </button>
            ))}
          </div>

          <div className="login-demo-section">
            <div className="login-demo-section-title">👨‍💼 Admin Accounts:</div>
            {demoAccounts.admin.map((account, index) => (
              <button
                key={index}
                type="button"
                onClick={() => fillDemoAccount('admin', index)}
                className="login-demo-account-btn admin"
              >
                {account.email}
              </button>
            ))}
            
           
          </div>
        </div>

       
      </form>
    </div>
  );
};

export default Login;