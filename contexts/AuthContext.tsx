import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, UserRole, Driver, Passenger, Admin } from '@/types/auth';
import ApiService from '@/utils/apiService';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isLoading: boolean;
  switchRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper function to convert date strings back to Date objects
const rehydrateDates = (user: any): User => {
  const rehydratedUser = { ...user };
  
  // Convert createdAt string back to Date object
  if (rehydratedUser.createdAt && typeof rehydratedUser.createdAt === 'string') {
    rehydratedUser.createdAt = new Date(rehydratedUser.createdAt);
  }
  
  // Convert license.expiryDate for drivers
  if (rehydratedUser.role === 'driver' && rehydratedUser.license?.expiryDate && typeof rehydratedUser.license.expiryDate === 'string') {
    rehydratedUser.license.expiryDate = new Date(rehydratedUser.license.expiryDate);
  }
  
  return rehydratedUser;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const [storedUser, storedToken] = await Promise.all([
        AsyncStorage.getItem('user'),
        AsyncStorage.getItem('token')
      ]);
      
      if (storedUser && storedToken) {
        const parsedUser = JSON.parse(storedUser);
        const rehydratedUser = rehydrateDates(parsedUser);
        setUser(rehydratedUser);
        setToken(storedToken);
      }
    } catch (error) {
      console.error('Error loading auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      console.log('🔐 Frontend: Attempting login for:', email);
      
      const data = await ApiService.login(email, password);
      console.log('✅ Frontend: Login successful, user:', data.user.name);
      console.log('✅ Frontend: Token received:', data.access_token ? 'Yes' : 'No');
      
      let userWithProfile = data.user;
      
      // Fetch driver profile if user is a driver
      if (data.user.role === 'driver') {
        try {
          const driverRes = await ApiService.getCurrentDriverProfile(data.access_token);
          if (driverRes.status === 'success') {
            userWithProfile = { ...data.user, ...driverRes.driver };
            console.log('👤 Frontend: Driver profile fetched:', driverRes.driver);
          }
        } catch (e) {
          console.error('Error fetching driver profile:', e);
        }
      }
      
      // Fetch passenger profile if user is a passenger
      if (data.user.role === 'passenger') {
        try {
          const passengerRes = await ApiService.getCurrentUser(data.access_token);
          if (passengerRes) {
            userWithProfile = { ...data.user, ...passengerRes };
            console.log('👤 Frontend: Passenger profile fetched:', passengerRes);
          }
        } catch (e) {
          console.error('❌ Frontend: Error fetching passenger profile:', e);
        }
      }
      
      setUser(userWithProfile);
      setToken(data.access_token);
      
      // Store in AsyncStorage
      await Promise.all([
        AsyncStorage.setItem('user', JSON.stringify(userWithProfile)),
        AsyncStorage.setItem('token', data.access_token)
      ]);
      
      console.log('💾 Frontend: User data stored in AsyncStorage');
      return true;
    } catch (error) {
      console.error('❌ Frontend: Login network error:', error);
      return false;
    }
  };

  const logout = async () => {
    setUser(null);
    setToken(null);
    await Promise.all([
      AsyncStorage.removeItem('user'),
      AsyncStorage.removeItem('token')
    ]);
  };

  const switchRole = (role: UserRole) => {
    // For now, keep the mock role switching for demo purposes
    // In a real app, you might want to handle role switching differently
    console.log('Role switching not implemented for real auth');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading, switchRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}