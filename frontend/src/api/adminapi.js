// src/api/adminapi.js
import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000';

// Create axios instance with default config
const adminApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Add request interceptor to include auth token
adminApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
adminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('Admin API Error:', error);
    
    // Auto logout if token is invalid or expired
    if (error.response?.status === 401) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
      window.location.href = '/admin/login';
    }
    
    throw error;
  }
);

// Admin API functions
export const adminApiFunctions = {
  // Authentication
  login: async (email, password) => {
    try {
      const response = await adminApi.post('/api/admin/login', {
        email,
        password
      });
      return response.data;
    } catch (error) {
      console.error('Admin login error:', error);
      throw error;
    }
  },

  register: async (adminData) => {
    try {
      const response = await adminApi.post('/api/admin/register', adminData);
      return response.data;
    } catch (error) {
      console.error('Admin registration error:', error);
      throw error;
    }
  },

  checkEmail: async (email) => {
    try {
      const response = await adminApi.get(`/api/admin/check-email/${email}`);
      return response.data;
    } catch (error) {
      console.error('Email check error:', error);
      throw error;
    }
  },

  logout: () => {
    // Clear local storage
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    
    // Make API call to logout if backend supports it
    // return adminApi.post('/logout');
    
    // For now, just return a resolved promise
    return Promise.resolve({ message: 'Logged out successfully' });
  },
  
  // Dashboard Data
  getDashboardStats: async () => {
    try {
      const response = await adminApi.get('/api/admin/dashboard-stats');
      return response.data;
    } catch (error) {
      console.error('Dashboard stats error:', error);
      throw error;
    }
  },

  getAdminProfile: async (adminId) => {
    try {
      const response = await adminApi.get(`/api/admin/profile/${adminId}`);
      return response.data;
    } catch (error) {
      console.error('Admin profile error:', error);
      throw error;
    }
  },

  updateAdminProfile: async (adminId, profileData) => {
    try {
      const response = await adminApi.put(`/api/admin/profile/${adminId}`, profileData);
      return response.data;
    } catch (error) {
      console.error('Update admin profile error:', error);
      throw error;
    }
  },

  // Clients
  getClients: async (search = '') => {
    try {
      const response = await adminApi.get(`/api/admin/clients?search=${search}`);
      return response;
    } catch (error) {
      console.error('Get clients error:', error);
      throw error;
    }
  },

  getClient: async (clientId) => {
    try {
      const response = await adminApi.get(`/api/admin/clients/${clientId}`);
      return response;
    } catch (error) {
      console.error('Get client error:', error);
      throw error;
    }
  },

  deleteClient: async (clientId) => {
    try {
      const response = await adminApi.delete(`/api/admin/clients/${clientId}`);
      return response;
    } catch (error) {
      console.error('Delete client error:', error);
      throw error;
    }
  },

  createClient: async (clientData) => {
    try {
      const response = await adminApi.post('/api/admin/clients', clientData);
      return response;
    } catch (error) {
      console.error('Create client error:', error);
      throw error;
    }
  },

  updateClient: async (clientId, clientData) => {
    try {
      const response = await adminApi.put(`/api/admin/clients/${clientId}`, clientData);
      return response;
    } catch (error) {
      console.error('Update client error:', error);
      throw error;
    }
  },

  getLawyers: async (search = '') => {
    try {
      const response = await adminApi.get(`/api/admin/lawyers?search=${search}`);
      return { data: response.data, status: response.status };
    } catch (error) {
      console.error('Get lawyers error:', error);
      throw error;
    }
  },

  getCases: async () => {
    try {
      const response = await adminApi.get('/api/admin/cases');
      return { data: response.data, status: response.status };
    } catch (error) {
      console.error('Get cases error:', error);
      throw error;
    }
  },
  

  getLawyer: async (lawyerId) => {
    try {
      const response = await adminApi.get(`/api/admin/lawyers/${lawyerId}`);
      return response;
    } catch (error) {
      console.error('Get lawyer error:', error);
      throw error;
    }
  },

  deleteLawyer: async (lawyerId) => {
    try {
      const response = await adminApi.delete(`/api/admin/lawyers/${lawyerId}`);
      return response;
    } catch (error) {
      console.error('Delete lawyer error:', error);
      throw error;
    }
  },

  createLawyer: async (lawyerData) => {
    try {
      const response = await adminApi.post('/api/admin/lawyers', lawyerData);
      return response;
    } catch (error) {
      console.error('Create lawyer error:', error);
      throw error;
    }
  },

  updateLawyer: async (lawyerId, lawyerData) => {
    try {
      const response = await adminApi.put(`/api/admin/lawyers/${lawyerId}`, lawyerData);
      return response;
    } catch (error) {
      console.error('Update lawyer error:', error);
      throw error;
    }
  },



  getCase: async (caseId) => {
    try {
      const response = await adminApi.get(`/api/admin/cases/${caseId}`);
      return response;
    } catch (error) {
      console.error('Get case error:', error);
      throw error;
    }
  },

  createCase: async (caseData) => {
    try {
      const response = await adminApi.post('/api/admin/cases', caseData);
      return response;
    } catch (error) {
      console.error('Create case error:', error);
      throw error;
    }
  },

  updateCase: async (caseId, caseData) => {
    try {
      const response = await adminApi.put(`/api/admin/cases/${caseId}`, caseData);
      return response;
    } catch (error) {
      console.error('Update case error:', error);
      throw error;
    }
  },

  deleteCase: async (caseId) => {
    try {
      const response = await adminApi.delete(`/api/admin/cases/${caseId}`);
      return response;
    } catch (error) {
      console.error('Delete case error:', error);
      throw error;
    }
  },

  // Invoices
  getInvoices: async () => {
    try {
      const response = await adminApi.get('/api/admin/invoices');
      return response;
    } catch (error) {
      console.error('Get invoices error:', error);
      throw error;
    }
  },

  getInvoice: async (invoiceId) => {
    try {
      const response = await adminApi.get(`/api/admin/invoices/${invoiceId}`);
      return response;
    } catch (error) {
      console.error('Get invoice error:', error);
      throw error;
    }
  },

  createInvoice: async (invoiceData) => {
    try {
      const response = await adminApi.post('/api/admin/invoices', invoiceData);
      return response;
    } catch (error) {
      console.error('Create invoice error:', error);
      throw error;
    }
  },

  updateInvoice: async (invoiceId, invoiceData) => {
    try {
      const response = await adminApi.put(`/api/admin/invoices/${invoiceId}`, invoiceData);
      return response;
    } catch (error) {
      console.error('Update invoice error:', error);
      throw error;
    }
  },

  deleteInvoice: async (invoiceId) => {
    try {
      const response = await adminApi.delete(`/api/admin/invoices/${invoiceId}`);
      return response;
    } catch (error) {
      console.error('Delete invoice error:', error);
      throw error;
    }
  },

  // Admin
  getAdmin: async () => {
    try {
      const response = await adminApi.get('/api/admin');
      return response;
    } catch (error) {
      console.error('Get admin error:', error);
      throw error;
    }
  },

  // Debug endpoints
  debugClient: async (clientId) => {
    try {
      const response = await adminApi.get(`/api/admin/debug/client/${clientId}`);
      return response;
    } catch (error) {
      console.error('Debug client error:', error);
      throw error;
    }
  },

  debugLawyer: async (lawyerId) => {
    try {
      const response = await adminApi.get(`/api/admin/debug/lawyer/${lawyerId}`);
      return response;
    } catch (error) {
      console.error('Debug lawyer error:', error);
      throw error;
    }
  },

  // Health check
  healthCheck: async () => {
    try {
      const response = await adminApi.get('/api/admin/health');
      return response;
    } catch (error) {
      console.error('Health check error:', error);
      throw error;
    }
  }
};

// Helper function to check if user is authenticated
export const isAuthenticated = () => {
  return !!localStorage.getItem('adminToken');
};

// Helper function to get current admin user
export const getCurrentAdmin = () => {
  const adminData = localStorage.getItem('adminUser');
  return adminData ? JSON.parse(adminData) : null;
};

// Helper function to set authentication data
export const setAuthData = (token, user) => {
  localStorage.setItem('adminToken', token);
  localStorage.setItem('adminUser', JSON.stringify(user));
};

// Helper function to clear authentication data
export const clearAuthData = () => {
  localStorage.removeItem('adminToken');
  localStorage.removeItem('adminUser');
};

export default adminApiFunctions;