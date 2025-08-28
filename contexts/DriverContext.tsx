import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { KilometerEntry, FuelEntry, LeaveRequest, DriverStatus } from '@/types/driver';
import { useAuth } from './AuthContext';
import { buildApiUrl, getAuthHeaders } from '@/config/api';

interface DriverContextType {
  driverStatus: DriverStatus | null;
  kmEntries: KilometerEntry[];
  fuelEntries: FuelEntry[];
  leaveRequests: LeaveRequest[];
  toggleOnlineStatus: () => Promise<void>;
  addKmEntry: (startKm: number, rideId?: string) => Promise<void>;
  completeKmEntry: (entryId: string, endKm: number) => Promise<void>;
  addFuelEntry: (amount: number, cost: number, location: string) => Promise<void>;
  submitLeaveRequest: (startDate: Date, endDate: Date, reason: string) => Promise<void>;
  // Admin functions
  addFuelEntryAsAdmin: (driverId: string, amount: number, cost: number, location: string) => Promise<void>;
  reviewLeaveRequest: (requestId: string, status: 'approved' | 'rejected', comments?: string) => Promise<void>;
  getAllDriverStatuses: () => DriverStatus[];
  getAllKmEntries: () => KilometerEntry[];
  getAllFuelEntries: () => FuelEntry[];
  getAllLeaveRequests: () => LeaveRequest[];
  fetchDriverData: () => Promise<void>;
  setFuelEntries: React.Dispatch<React.SetStateAction<FuelEntry[]>>; // <-- add this
}

const DriverContext = createContext<DriverContextType | undefined>(undefined);

export function DriverProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [driverStatus, setDriverStatus] = useState<DriverStatus | null>(null);
  const [kmEntries, setKmEntries] = useState<KilometerEntry[]>([]);
  const [fuelEntries, setFuelEntries] = useState<FuelEntry[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  // Fetch latest driver data (fuel, km, etc)
  const fetchDriverData = async () => {
    if (!user || !token) return;
    try {
      const res = await fetch(buildApiUrl('/fuel-entries'), {
        headers: getAuthHeaders(token)
      });
      if (res.ok) {
        const data = await res.json();
        setFuelEntries(Array.isArray(data) ? data : []);
      }
    } catch (e) { /* ignore */ }
  };

  // Initialize with empty data
  useEffect(() => {
    if (user?.role === 'driver') {
      setDriverStatus({
        isOnline: false,
        lastStatusChange: new Date(),
        currentKmReading: 0
      });
      setKmEntries([]);
      setFuelEntries([]);
      setLeaveRequests([]);
    }
  }, [user]);

  const toggleOnlineStatus = async () => {
    if (!user || !token || !driverStatus) return;
    const newStatus = !(driverStatus.isOnline ?? false);
    console.log('Toggling online status to:', newStatus);
    try {
      const response = await fetch(buildApiUrl(`/drivers/me/status?is_online=${newStatus}`), {
        method: 'PUT',
        headers: getAuthHeaders(token)
      });
      console.log('Backend response status:', response.status);
      const responseText = await response.text();
      console.log('Backend response text:', responseText);
      if (response.ok) {
        setDriverStatus(prev => prev ? {
          ...prev,
          isOnline: newStatus,
          lastStatusChange: new Date()
        } : null);
      } else {
        console.error('Failed to update online status:', responseText);
      }
    } catch (error) {
      console.error('Error updating online status:', error);
    }
  };

  const addKmEntry = async (startKm: number, rideId?: string) => {
    if (!user) return;

    const newEntry: KilometerEntry = {
      id: `km-${Date.now()}`,
      driverId: user.id,
      startKm,
      date: new Date(),
      rideId,
      status: 'started'
    };

    setKmEntries(prev => [...prev, newEntry]);
    setDriverStatus(prev => prev ? { ...prev, currentKmReading: startKm } : null);
  };

  const completeKmEntry = async (entryId: string, endKm: number) => {
    setKmEntries(prev => prev.map(entry => 
      entry.id === entryId 
        ? { ...entry, endKm, status: 'completed' as const }
        : entry
    ));
    setDriverStatus(prev => prev ? { ...prev, currentKmReading: endKm } : null);
  };

  const addFuelEntry = async (amount: number, cost: number, location: string) => {
    if (!user || !token) return;
    try {
      console.log('🔧 Adding fuel entry:', { amount, cost, location });
      const res = await fetch(buildApiUrl('/fuel-entries/me'), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify({ amount, cost, location })
      });
      console.log('🔧 Fuel entry response status:', res.status);
      if (res.ok) {
        const result = await res.json();
        console.log('✅ Fuel entry added successfully:', result);
        await fetchDriverData(); // Refresh after adding
      } else {
        const errorText = await res.text();
        console.error('❌ Failed to add fuel entry:', res.status, errorText);
        throw new Error(`Failed to add fuel entry: ${res.status} - ${errorText}`);
      }
    } catch (e) { 
      console.error('❌ Error adding fuel entry:', e);
      throw e;
    }
  };

  const submitLeaveRequest = async (startDate: Date, endDate: Date, reason: string) => {
    if (!user) return;

    const newRequest: LeaveRequest = {
      id: `leave-${Date.now()}`,
      driverId: user.id,
      startDate,
      endDate,
      reason,
      status: 'pending',
      requestedAt: new Date()
    };

    setLeaveRequests(prev => [...prev, newRequest]);
  };

  // Admin functions
  const addFuelEntryAsAdmin = async (driverId: string, amount: number, cost: number, location: string) => {
    if (!user || user.role !== 'admin') return;

    const newEntry: FuelEntry = {
      id: `fuel-${Date.now()}`,
      driverId,
      amount,
      cost,
      date: new Date(),
      location,
      addedBy: 'admin',
      adminId: user.id
    };

    setFuelEntries(prev => [...prev, newEntry]);
  };

  const reviewLeaveRequest = async (requestId: string, status: 'approved' | 'rejected', comments?: string) => {
    if (!user || user.role !== 'admin') return;

    setLeaveRequests(prev => prev.map(request =>
      request.id === requestId
        ? {
            ...request,
            status,
            reviewedAt: new Date(),
            reviewedBy: user.id,
            comments
          }
        : request
    ));
  };

  const getAllDriverStatuses = () => {
    // Return empty array - should be populated from API
    return [];
  };

  const getAllKmEntries = () => kmEntries;
  const getAllFuelEntries = () => fuelEntries;
  const getAllLeaveRequests = () => leaveRequests;

  return (
    <DriverContext.Provider value={{
      driverStatus,
      kmEntries,
      fuelEntries,
      leaveRequests,
      toggleOnlineStatus,
      addKmEntry,
      completeKmEntry,
      addFuelEntry,
      submitLeaveRequest,
      addFuelEntryAsAdmin,
      reviewLeaveRequest,
      getAllDriverStatuses,
      getAllKmEntries,
      getAllFuelEntries,
      getAllLeaveRequests,
      fetchDriverData,
      setFuelEntries // <-- add this
    }}>
      {children}
    </DriverContext.Provider>
  );
}

export function useDriver() {
  const context = useContext(DriverContext);
  if (!context) {
    throw new Error('useDriver must be used within a DriverProvider');
  }
  return context;
}