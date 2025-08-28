// API Configuration for RecTransport
// Update these URLs based on your server setup

export const API_CONFIG = {
  // Production - Railway Deployment
  PRODUCTION: {
    BASE_URL: 'https://web-production-bc162.up.railway.app',
    TIMEOUT: 15000,
  },
  
  // Development - Local PC Server
  DEVELOPMENT: {
    BASE_URL: 'http://192.168.0.89:8000', // Your PC's actual IP address
    TIMEOUT: 10000,
  },
  
  // Local development (your computer's IP)
  LOCAL: {
    BASE_URL: 'http://192.168.0.89:8000',
    TIMEOUT: 5000,
  }
};

// Get the current environment
const getEnvironment = (): 'PRODUCTION' | 'DEVELOPMENT' | 'LOCAL' => {
  // Change this to 'PRODUCTION' to use Railway deployment
  return 'PRODUCTION'; // Use Railway production server
};

// Export the current API configuration
export const API_BASE_URL = API_CONFIG[getEnvironment()].BASE_URL;
export const API_TIMEOUT = API_CONFIG[getEnvironment()].TIMEOUT;

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  LOGIN: '/auth/login',
  ME: '/auth/me',
  
  // Users
  USERS: '/users',
  DRIVERS: '/drivers',
  PASSENGERS: '/passengers',
  VEHICLES: '/vehicles',
  
  // Rides
  RIDES: '/rides',
  RIDES_PENDING: '/rides/pending',
  RIDES_ASSIGNED: '/rides/assigned',
  RIDES_MANUAL: '/rides/manual',
  
  // Driver Management
  DRIVER_STATUS: '/drivers/me/status',
  KM_ENTRIES: '/km-entries',
  FUEL_ENTRIES: '/fuel-entries',
  
  // Leave Requests
  LEAVE_REQUESTS: '/leave-requests',
  
  // Attendance
  ATTENDANCE: '/attendance',
  ATTENDANCE_EXPORT: '/attendance/export',
  
  // Dashboard
  DASHBOARD_STATS: '/dashboard/stats',
  LEAVE_REQUEST_STATS: '/leave-requests/stats',
  
  // Test
  TEST: '/test',
};

// Helper function to build full API URLs
export const buildApiUrl = (endpoint: string): string => {
  return `${API_BASE_URL}${endpoint}`;
};

// Helper function to get headers with authentication
export const getAuthHeaders = (token?: string) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
}; 