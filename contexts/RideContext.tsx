import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Ride, RideStatus, Location } from '@/types/ride';
import { useAuth } from './AuthContext';
import { buildApiUrl, getAuthHeaders } from '@/config/api';

interface RideContextType {
  activeRide: Ride | null;
  rides: Ride[];
  requestRide: (pickup: Location, dropoff: Location) => Promise<Ride>;
  acceptRide: (rideId: string) => Promise<void>;
  updateRideStatus: (rideId: string, status: RideStatus) => Promise<void>;
  assignRide: (rideId: string, driverId: string) => Promise<void>;
  cancelRide: (rideId: string) => Promise<void>;
}

const RideContext = createContext<RideContextType | undefined>(undefined);

export function RideProvider({ children }: { children: ReactNode }) {
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const { user } = useAuth();

  // Initialize with empty rides array
  useEffect(() => {
    setRides([]);
    setActiveRide(null);
  }, [user]);

  const requestRide = async (pickup: Location, dropoff: Location): Promise<Ride> => {
    const newRide: Ride = {
      id: `ride-${Date.now()}`,
      passengerId: user!.id,
      status: 'requested',
      pickupLocation: pickup,
      dropoffLocation: dropoff,
      requestedAt: new Date(),
      fare: {
        base: 5.00,
        distance: 0,
        duration: 0,
        total: 5.00
      },
      distance: 0,
      estimatedDuration: 0
    };

    setRides(prev => [...prev, newRide]);
    setActiveRide(newRide);
    return newRide;
  };

  const acceptRide = async (rideId: string) => {
    setRides(prev => prev.map(ride => 
      ride.id === rideId 
        ? { ...ride, status: 'accepted' as RideStatus, acceptedAt: new Date(), driverId: user!.id }
        : ride
    ));
  };

  const updateRideStatus = async (rideId: string, status: RideStatus) => {
    const now = new Date();
    setRides(prev => prev.map(ride => {
      if (ride.id === rideId) {
        const updates: Partial<Ride> = { status };
        
        switch (status) {
          case 'picking_up':
            updates.acceptedAt = now;
            break;
          case 'in_progress':
            updates.pickedUpAt = now;
            break;
          case 'completed':
            updates.completedAt = now;
            break;
          case 'cancelled':
            updates.cancelledAt = now;
            break;
        }
        
        return { ...ride, ...updates };
      }
      return ride;
    }));
  };

  const assignRide = async (rideId: string, driverId: string) => {
    setRides(prev => prev.map(ride => 
      ride.id === rideId 
        ? { ...ride, status: 'assigned' as RideStatus, driverId, assignedAt: new Date() }
        : ride
    ));
  };

  const cancelRide = async (rideId: string) => {
    await updateRideStatus(rideId, 'cancelled');
    setActiveRide(null);
  };

  return (
    <RideContext.Provider value={{
      activeRide,
      rides,
      requestRide,
      acceptRide,
      updateRideStatus,
      assignRide,
      cancelRide
    }}>
      {children}
    </RideContext.Provider>
  );
}

export function useRide() {
  const context = useContext(RideContext);
  if (!context) {
    throw new Error('useRide must be used within a RideProvider');
  }
  return context;
}