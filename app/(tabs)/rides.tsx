import React, { useState, useEffect, useCallback, Fragment } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Linking
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { buildApiUrl, getAuthHeaders } from '@/config/api';
import { LinearGradient } from 'expo-linear-gradient';
import { getGoogleMapsApiKey, isGoogleMapsApiKeyValid } from '@/config/maps';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  withSpring
} from 'react-native-reanimated';
import { 
  Car, 
  User, 
  MapPin, 
  Clock, 
  DollarSign, 
  Play, 
  StopCircle,
  Filter,
  Search,
  Navigation,
  Gauge,
  Users,
  CheckCircle,
  Plus
} from 'lucide-react-native';
import AddressPickerExpoGo from '@/components/AddressPickerExpoGo';
import RideRouteMap from '@/components/RideRouteMap';
import { LocationService, LocationCoords } from '@/utils/locationService';

interface Ride {
  id: string;
  passenger_id: string;
  driver_id?: string;
  status: string;
  pickup_address: string;
  dropoff_address: string;
  requested_at: string;
  assigned_at?: string;
  picked_up_at?: string;
  completed_at?: string;
  fare_total: number;
  distance: number;
  passenger?: {
    user?: {
      name: string;
      email: string;
    };
  };
  driver?: {
    user?: {
      name: string;
      email: string;
    };
  };
  pickup_location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  dropoff_location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
}

interface Driver {
  id: string;
  user_id: string;
  is_online: boolean;
  user_name?: string;
  user_email?: string;
  user?: {
    name: string;
    email: string;
  };
}

// --- ADMIN RIDE MANAGEMENT SCREEN ---
function AdminRidesScreen({ user, token }: { user: any, token: string }) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [passengers, setPassengers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'assigned' | 'in_progress' | 'completed'>('all');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showManualAssignModal, setShowManualAssignModal] = useState(false);
  const [selectedRide, setSelectedRide] = useState<Ride | null>(null);
  const [selectedDriver, setSelectedDriver] = useState('');
  const [selectedPassenger, setSelectedPassenger] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [fareTotal, setFareTotal] = useState('');
  
  // Step-by-step ride creation states
  const [showStepByStepModal, setShowStepByStepModal] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [stepData, setStepData] = useState({
    passenger: '',
    driver: '',
    vehicle: '',
    pickupAddress: '',
    dropoffAddress: '',
    pickupCoords: null as { latitude: number; longitude: number } | null,
    dropoffCoords: null as { latitude: number; longitude: number } | null,
  });
  const [addressSelectionFeedback, setAddressSelectionFeedback] = useState('');
  
  // Address picker states
  const [showPickupAddressPicker, setShowPickupAddressPicker] = useState(false);
  const [showDropoffAddressPicker, setShowDropoffAddressPicker] = useState(false);
  // Store both address and coordinates
  const [pickupCoords, setPickupCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  const slideAnim = useSharedValue(50);
  const opacityAnim = useSharedValue(0);

  React.useEffect(() => {
    slideAnim.value = withSpring(0);
    opacityAnim.value = withTiming(1, { duration: 600 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideAnim.value }],
    opacity: opacityAnim.value,
  }));

  // Fetch rides, drivers, and passengers
  const fetchData = useCallback(async () => {
    if (user?.role === 'admin' && token) {
      setLoading(true);
      try {
        console.log('Fetching rides data...');
        
        // Fetch rides with full details
        const ridesResponse = await fetch(buildApiUrl('/debug/rides-with-details'), {
          headers: {
            'Content-Type': 'application/json',
          }
        });
        console.log('Rides response status:', ridesResponse.status);
        
        if (ridesResponse.ok) {
          const ridesData = await ridesResponse.json();
          console.log('Rides data received:', ridesData);
          // Extract rides from the debug response format
          const ridesList = ridesData.status === 'success' ? (ridesData.rides || []) : [];
          setRides(Array.isArray(ridesList) ? ridesList : []);
        } else {
          console.error('Failed to fetch rides:', ridesResponse.status);
          const errorText = await ridesResponse.text();
          console.error('Rides error:', errorText);
        }

        // Fetch drivers
        const driversResponse = await fetch(buildApiUrl('/debug/drivers'), {
          headers: {
            'Content-Type': 'application/json',
          }
        });
        console.log('Drivers response status:', driversResponse.status);
        
        if (driversResponse.ok) {
          const driversData = await driversResponse.json();
          console.log('Drivers data received:', driversData);
          // Extract drivers from the debug response format
          const driversList = driversData.status === 'success' ? (driversData.drivers || []) : [];
          setDrivers(Array.isArray(driversList) ? driversList : []);
        } else {
          console.error('Failed to fetch drivers:', driversResponse.status);
        }

        // Fetch passengers (admin only)
        if (token && user?.role === 'admin') {
          const passengersResponse = await fetch(buildApiUrl('/passengers'), {
            headers: getAuthHeaders(token)
          });
          console.log('Passengers response status:', passengersResponse.status);
          
          if (passengersResponse.ok) {
            const passengersData = await passengersResponse.json();
            console.log('Passengers data received:', passengersData);
            setPassengers(Array.isArray(passengersData) ? passengersData : []);
          } else {
            console.error('Failed to fetch passengers:', passengersResponse.status);
            if (passengersResponse.status === 401) {
              console.error('Authentication failed - token may be expired');
            }
            setPassengers([]);
          }
        } else {
          console.log('Skipping passengers fetch - not admin or no token');
          setPassengers([]);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    }
  }, [user, token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredRides = rides.filter(ride => {
    const matchesSearch = (
      (ride.pickup_address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.dropoff_address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.passenger?.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.driver?.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
    const matchesFilter = filter === 'all' || ride.status === filter;
    return matchesSearch && matchesFilter;
  });

  // Use actual rides from API
  const displayRides = rides;
  // Update the filter logic to be case-insensitive for status
  const displayFilteredRides = displayRides.filter(ride => {
    const matchesSearch = (
      (ride.pickup_address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.dropoff_address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.passenger?.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ride.driver?.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
    const matchesFilter =
      filter === 'all' ||
      (filter === 'pending' && ride.status?.toLowerCase() === 'requested') ||
      (ride.status?.toLowerCase() === filter);
    return matchesSearch && matchesFilter;
  });

  console.log('displayFilteredRides:', displayFilteredRides);

  // Filter online drivers for assignment
  const onlineDrivers = drivers.filter(driver => driver.is_online);
  
  // Show all drivers for selection (not just online)
  const allDrivers = drivers;

  const handleAssignRide = async () => {
    try {
      if (!selectedRide || !selectedDriver || !token) {
        Alert.alert('Error', 'Please select a ride and driver');
        return;
      }

      // Show loading state
      Alert.alert('Assigning Ride', 'Please wait...', [], { cancelable: false });

      console.log('Assigning ride to driver_id:', selectedDriver);
      const requestBody = {
        ride_id: selectedRide.id,
        driver_id: selectedDriver
      };

      console.log('Assigning ride with:', requestBody);

      const response = await fetch(buildApiUrl(`/rides/${selectedRide.id}/assign`), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify(requestBody)
      });

      console.log('Assign response status:', response.status);

      if (response.ok) {
        const responseData = await response.json();
        console.log('Assign success response:', responseData);
        
        Alert.alert(
          'Success', 
          'Ride assigned successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
        setShowAssignModal(false);
        setSelectedRide(null);
        setSelectedDriver('');
                
                // Refresh data after a short delay
                setTimeout(() => {
                  fetchData();
                }, 500);
              }
            }
          ]
        );
      } else {
        const errorText = await response.text();
        console.error('Assign error response:', errorText);
        
        let errorMessage = 'Failed to assign ride';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          console.error('Error parsing assign error response:', e);
        }
        
        Alert.alert('Error', errorMessage);
      }
    } catch (error) {
      console.error('Network error assigning ride:', error);
      Alert.alert('Network Error', 'Please check your internet connection and try again');
    }
  };

  const handleManualAssignRide = async () => {
    try {
    console.log('Creating ride with passenger_id:', selectedPassenger);
      
      // Validate all required fields
    if (!selectedDriver || !selectedPassenger || !pickupAddress || !dropoffAddress || !token) {
        Alert.alert('Error', 'Please fill in all required fields and select valid addresses');
      return;
    }

      // Show loading state
      Alert.alert('Creating Ride', 'Please wait...', [], { cancelable: false });

      // Validate coordinates are available
      if (!pickupCoords || !dropoffCoords) {
        Alert.alert('Error', 'Please select valid addresses with coordinates');
        return;
      }

      const requestBody = {
        passenger_id: selectedPassenger,
        driver_id: selectedDriver,
        pickup_address: pickupAddress,
        dropoff_address: dropoffAddress,
        pickup_latitude: pickupCoords.latitude,
        pickup_longitude: pickupCoords.longitude,
        dropoff_latitude: dropoffCoords.latitude,
        dropoff_longitude: dropoffCoords.longitude
      };

      console.log('Request body:', requestBody);

      const response = await fetch(buildApiUrl('/rides/manual'), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify(requestBody)
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);

      if (response.ok) {
        const responseData = await response.json();
        console.log('Success response:', responseData);
        console.log('Ride created with ID:', responseData.id);
        console.log('Ride assigned to driver:', responseData.driver_id);
        
        Alert.alert(
          'Success', 
          'Ride created and assigned successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
        setShowManualAssignModal(false);
        setSelectedDriver('');
        setSelectedPassenger('');
        setPickupAddress('');
        setDropoffAddress('');
                setPickupCoords(null);
                setDropoffCoords(null);
                setFilter('all'); // Show all rides after creation
                setTimeout(() => {
                  fetchData();
                }, 1000); // Wait a bit longer for backend to update
              }
            }
          ]
        );
      } else {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        
        let errorMessage = 'Failed to create ride';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          console.error('Error parsing error response:', e);
        }
        
        Alert.alert('Error', errorMessage);
      }
    } catch (error) {
      console.error('Network error creating ride:', error);
      Alert.alert('Network Error', 'Please check your internet connection and try again');
    }
  };

  // Step-by-step ride creation functions
  const handleStepNext = () => {
    if (currentStep === 1 && !stepData.passenger) {
      Alert.alert('Error', 'Please select a passenger');
      return;
    }
    if (currentStep === 2 && !stepData.driver) {
      Alert.alert('Error', 'Please select a driver');
      return;
    }
    if (currentStep === 3 && !stepData.vehicle) {
      Alert.alert('Error', 'Please select a vehicle');
      return;
    }
    if (currentStep === 4 && (!stepData.pickupAddress || !stepData.pickupCoords)) {
      Alert.alert('Error', 'Please select pickup location with coordinates');
      return;
    }
    if (currentStep === 5 && (!stepData.dropoffAddress || !stepData.dropoffCoords)) {
      Alert.alert('Error', 'Please select dropoff location with coordinates');
      return;
    }
    
    if (currentStep < 6) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleStepBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleStepComplete = async () => {
    try {
      if (!stepData.passenger || !stepData.driver || !stepData.vehicle || 
          !stepData.pickupAddress || !stepData.dropoffAddress || 
          !stepData.pickupCoords || !stepData.dropoffCoords || !token) {
        Alert.alert('Error', 'Please complete all steps');
        return;
      }

      Alert.alert('Creating Ride', 'Please wait...', [], { cancelable: false });

      const requestBody = {
        passenger_id: stepData.passenger,
        driver_id: stepData.driver,
        pickup_address: stepData.pickupAddress,
        dropoff_address: stepData.dropoffAddress,
        pickup_latitude: stepData.pickupCoords.latitude,
        pickup_longitude: stepData.pickupCoords.longitude,
        dropoff_latitude: stepData.dropoffCoords.latitude,
        dropoff_longitude: stepData.dropoffCoords.longitude
      };

      const response = await fetch(buildApiUrl('/rides/manual'), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify(requestBody)
      });

      if (response.ok) {
        const responseData = await response.json();
        Alert.alert(
          'Success', 
          'Ride created and assigned successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                setShowStepByStepModal(false);
                setCurrentStep(1);
                setStepData({
                  passenger: '',
                  driver: '',
                  vehicle: '',
                  pickupAddress: '',
                  dropoffAddress: '',
                  pickupCoords: null,
                  dropoffCoords: null,
                });
                setFilter('all');
                setTimeout(() => {
                  fetchData();
                }, 1000);
              }
            }
          ]
        );
      } else {
        const errorText = await response.text();
        let errorMessage = 'Failed to create ride';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          console.error('Error parsing error response:', e);
        }
        Alert.alert('Error', errorMessage);
      }
    } catch (error) {
      console.error('Network error creating ride:', error);
      Alert.alert('Network Error', 'Please check your internet connection and try again');
    }
  };

  const handleStepPickupAddressSelect = (address: string, latitude: number, longitude: number) => {
    console.log('Step pickup address selected:', address, latitude, longitude);
    console.log('Current step before update:', currentStep);
    
    setStepData(prev => {
      const newData = {
        ...prev,
        pickupAddress: address,
        pickupCoords: { latitude, longitude }
      };
      console.log('Updated step data:', newData);
      return newData;
    });
    
    setShowPickupAddressPicker(false);
    
    // Ensure we're on step 4 for pickup address selection
    if (currentStep !== 4) {
      setCurrentStep(4);
    }
    
    setAddressSelectionFeedback('Pickup address selected successfully!');
    
    // Clear feedback after 3 seconds
    setTimeout(() => {
      setAddressSelectionFeedback('');
    }, 3000);
    
    // Ensure we're still on step 4 and modal is open
    setTimeout(() => {
      console.log('After address selection - current step:', currentStep);
      console.log('Step-by-step modal should be open:', showStepByStepModal);
    }, 100);
  };

  const handleStepDropoffAddressSelect = (address: string, latitude: number, longitude: number) => {
    console.log('Step dropoff address selected:', address, latitude, longitude);
    console.log('Current step before update:', currentStep);
    
    setStepData(prev => {
      const newData = {
        ...prev,
        dropoffAddress: address,
        dropoffCoords: { latitude, longitude }
      };
      console.log('Updated step data:', newData);
      return newData;
    });
    
    setShowDropoffAddressPicker(false);
    
    // Ensure we're on step 5 for dropoff address selection
    if (currentStep !== 5) {
      setCurrentStep(5);
    }
    
    setAddressSelectionFeedback('Dropoff address selected successfully!');
    
    // Clear feedback after 3 seconds
    setTimeout(() => {
      setAddressSelectionFeedback('');
    }, 3000);
    
    // Ensure we're still on step 5 and modal is open
    setTimeout(() => {
      console.log('After dropoff address selection - current step:', currentStep);
      console.log('Step-by-step modal should be open:', showStepByStepModal);
    }, 100);
  };

  // Function to geocode address and fetch coordinates
  const geocodeAddress = async (address: string, isPickup: boolean) => {
    try {
      console.log(`Geocoding ${isPickup ? 'pickup' : 'dropoff'} address:`, address);
      
      // Check if API key is valid
      if (!isGoogleMapsApiKeyValid()) {
        Alert.alert('Configuration Error', 'Please configure your Google Maps API key in config/maps.ts');
        return;
      }
      
      // Use Google Maps Geocoding API
      const apiKey = getGoogleMapsApiKey();
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`
      );
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        const latitude = location.lat;
        const longitude = location.lng;
        
        console.log(`Geocoded coordinates: ${latitude}, ${longitude}`);
        
        if (isPickup) {
          setStepData(prev => ({
            ...prev,
            pickupAddress: address,
            pickupCoords: { latitude, longitude }
          }));
          setAddressSelectionFeedback('Pickup address geocoded successfully!');
        } else {
          setStepData(prev => ({
            ...prev,
            dropoffAddress: address,
            dropoffCoords: { latitude, longitude }
          }));
          setAddressSelectionFeedback('Dropoff address geocoded successfully!');
        }
        
        // Clear feedback after 3 seconds
        setTimeout(() => {
          setAddressSelectionFeedback('');
        }, 3000);
        
      } else {
        Alert.alert('Error', 'Could not find coordinates for this address. Please try a different address.');
      }
    } catch (error) {
      console.error('Geocoding error:', error);
      Alert.alert('Error', 'Failed to geocode address. Please check your internet connection and try again.');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#f59e0b';
      case 'assigned': return '#3b82f6';
      case 'in_progress': return '#10b981';
      case 'completed': return '#6a1b9a';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const handlePickupAddressSelect = (address: string, latitude: number, longitude: number) => {
    setPickupAddress(address);
    setPickupCoords({ latitude, longitude });
    setShowPickupAddressPicker(false);
  };

  const handleDropoffAddressSelect = (address: string, latitude: number, longitude: number) => {
    setDropoffAddress(address);
    setDropoffCoords({ latitude, longitude });
    setShowDropoffAddressPicker(false);
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'assigned': return 'Assigned';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }) + ' ' + date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      });
    } catch (error) {
      console.error('Error formatting date:', dateString, error);
      return 'Invalid Date';
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#6a1b9a', '#6a1b9a']} style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Ride Management</Text>
          <Text style={styles.headerSubtitle}>Manage and assign rides</Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View style={[animatedStyle, styles.animatedContent]}>
          {/* Create New Ride Button */}
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => {
              setShowStepByStepModal(true);
              setCurrentStep(1);
              setStepData({
                passenger: '',
                driver: '',
                vehicle: '',
                pickupAddress: '',
                dropoffAddress: '',
                pickupCoords: null,
                dropoffCoords: null,
              });
            }}
          >
            <Plus size={20} color="white" />
            <Text style={styles.createButtonText}>Create New Ride</Text>
          </TouchableOpacity>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
                      <View style={styles.searchBar}>
            <Search size={20} color="#6b7280" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search rides..."
              value={searchQuery}
              onChangeText={setSearchQuery}
                placeholderTextColor="#9ca3af"
            />
          </View>
        </View>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterTabsContainer}
            style={styles.filterTabsScroll}
        >
            <TouchableOpacity
              style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
              onPress={() => setFilter('all')}
            >
              <Text style={[styles.filterTabText, filter === 'all' && styles.filterTabTextActive]}>All</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'pending' && styles.filterTabActive]}
              onPress={() => setFilter('pending')}
            >
              <Text style={[styles.filterTabText, filter === 'pending' && styles.filterTabTextActive]}>Pending</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'assigned' && styles.filterTabActive]}
              onPress={() => setFilter('assigned')}
            >
              <Text style={[styles.filterTabText, filter === 'assigned' && styles.filterTabTextActive]}>Assigned</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'in_progress' && styles.filterTabActive]}
              onPress={() => setFilter('in_progress')}
            >
              <Text style={[styles.filterTabText, filter === 'in_progress' && styles.filterTabTextActive]}>In Progress</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'completed' && styles.filterTabActive]}
              onPress={() => setFilter('completed')}
            >
              <Text style={[styles.filterTabText, filter === 'completed' && styles.filterTabTextActive]}>Completed</Text>
            </TouchableOpacity>
        </ScrollView>

          {/* Stats Cards */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: '#6a1b9a20' }]}>
                <Car size={24} color="#6a1b9a" />
              </View>
              <Text style={styles.statNumber}>{rides.length}</Text>
              <Text style={styles.statLabel}>Total Rides</Text>
            </View>
            
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: '#10b98120' }]}>
                <Users size={24} color="#10b981" />
          </View>
              <Text style={styles.statNumber}>{onlineDrivers.length}</Text>
              <Text style={styles.statLabel}>Online Drivers</Text>
            </View>
            
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: '#3b82f620' }]}>
                <User size={24} color="#3b82f6" />
          </View>
              <Text style={styles.statNumber}>{passengers.length}</Text>
              <Text style={styles.statLabel}>Passengers</Text>
          </View>
        </View>

        {/* Rides List */}
          <View style={styles.ridesListContainer}>
          {loading ? (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#6a1b9a" />
              <Text style={styles.loadingText}>Loading rides...</Text>
            </View>
            ) : displayFilteredRides.length === 0 ? (
            <View style={styles.emptyContainer}>
                <Car size={48} color="#9ca3af" />
              <Text style={styles.emptyText}>No rides found</Text>
              <Text style={styles.emptySubtext}>Create a new ride to get started</Text>
            </View>
          ) : (
              displayFilteredRides.map((ride) => (
                <View key={(ride as any)._id || ride.id || ride.id} style={styles.rideCard}>
                <View style={styles.rideHeader}>
                  <View style={styles.rideInfo}>
                    <Text style={styles.rideId}>
                      Ride #{ride.id ? ride.id.slice(-6) : ((ride as any)._id ? (ride as any)._id.slice(-6) : 'N/A')}
                    </Text>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(ride.status) + '20' }
                    ]}>
                      <Text style={[
                        styles.statusText,
                        { color: getStatusColor(ride.status) }
                      ]}>
                        {getStatusText(ride.status)}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.rideDetails}>
                  <View style={styles.detailRow}>
                      <MapPin size={16} color="#6b7280" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>From: </Text>
                        {ride.pickup_location?.address || ride.pickup_address || 'Unknown'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                      <Navigation size={16} color="#6b7280" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>To: </Text>
                        {ride.dropoff_location?.address || ride.dropoff_address || 'Unknown'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                      <User size={16} color="#6b7280" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Passenger: </Text>
                      {ride.passenger?.user?.name || 'Unknown'}
                    </Text>
                  </View>
                    <View style={styles.detailRow}>
                      <Clock size={16} color="#6b7280" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Created: </Text>
                      {formatDate(ride.requested_at)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <User size={16} color="#6b7280" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Driver: </Text>
                      {ride.driver?.user?.name || 'Unassigned'}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
          </View>
      </Animated.View>
      </ScrollView>

      {/* Assign Driver Modal */}
      <Modal
        visible={showAssignModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Assign Driver</Text>
            <Text style={styles.modalSubtitle}>Select a driver for this ride</Text>
            
            <ScrollView style={styles.modalScroll}>
              {allDrivers.map((driver) => {
                const did = driver.id || driver.user_id; // Use id or user_id for assignment
                return (
                  <TouchableOpacity
                    key={did}
                    style={[
                      styles.driverOption,
                      selectedDriver === did && styles.selectedDriverOption
                    ]}
                    onPress={() => setSelectedDriver(did)}
                  >
                    <View style={styles.driverOptionInfo}>
                      <Text style={styles.driverOptionName}>{driver.user_name || driver.user?.name || 'Unknown Driver'}</Text>
                      <Text style={styles.driverOptionEmail}>{driver.user_email || driver.user?.email || 'No email'}</Text>
                    </View>
                    {selectedDriver === did && (
                      <CheckCircle size={20} color="#6a1b9a" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={() => setShowAssignModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.confirmButton]} 
                onPress={handleAssignRide}
              >
                <Text style={styles.confirmButtonText}>Assign</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create New Ride Modal */}
      <Modal
        visible={showManualAssignModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowManualAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create New Ride</Text>
            <Text style={styles.modalSubtitle}>Select driver and passenger, then enter ride details</Text>
            
            <ScrollView style={styles.modalScroll}>
              {/* Passenger Selection */}
              <Text style={styles.modalSectionTitle}>Select Passenger</Text>
              <ScrollView style={styles.selectionList} horizontal={false}>
                {passengers.map((passenger) => {
                  const pid = (passenger as any)._id || passenger.id;
                  return (
                    <TouchableOpacity
                      key={pid}
                      style={[
                        styles.selectionOption,
                        selectedPassenger === pid && styles.selectedOption
                      ]}
                      onPress={() => setSelectedPassenger(pid)}
                    >
                      <View style={styles.selectionInfo}>
                        <Text style={styles.selectionName}>{passenger.user?.name || 'Unknown'}</Text>
                        <Text style={styles.selectionEmail}>{passenger.user?.email || 'No email'}</Text>
                      </View>
                      {selectedPassenger === pid && (
                        <CheckCircle size={20} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Ride Details Section */}
              <View style={styles.rideDetailsSection}>
              <Text style={styles.modalSectionTitle}>Ride Details</Text>
              
                {/* Pickup Address */}
                <View style={styles.addressSection}>
                  <Text style={styles.addressLabel}>Pickup Address</Text>
                  <View style={styles.addressInputContainer}>
                <TextInput
                      style={styles.addressTextInput}
                      placeholder="Enter pickup address"
                  value={pickupAddress}
                  onChangeText={setPickupAddress}
                />
                <TouchableOpacity
                    style={styles.mapButtonLarge}
                  onPress={() => {
                      console.log('Pickup map button pressed');
                    setShowPickupAddressPicker(true);
                  }}
                >
                    <MapPin size={18} color="white" />
                  <Text style={styles.mapButtonText}>Map</Text>
                </TouchableOpacity>
                  </View>
              </View>

                {/* Dropoff Address */}
                <View style={styles.addressSection}>
                  <Text style={styles.addressLabel}>Dropoff Address</Text>
                  <View style={styles.addressInputContainer}>
                <TextInput
                      style={styles.addressTextInput}
                      placeholder="Enter dropoff address"
                  value={dropoffAddress}
                  onChangeText={setDropoffAddress}
                />
                <TouchableOpacity
                    style={styles.mapButtonLarge}
                  onPress={() => {
                      console.log('Dropoff map button pressed - visible will be set to true');
                      console.log('Current showDropoffAddressPicker state:', showDropoffAddressPicker);
                    setShowDropoffAddressPicker(true);
                      console.log('After setting showDropoffAddressPicker to true');
                  }}
                >
                    <MapPin size={18} color="white" />
                  <Text style={styles.mapButtonText}>Map</Text>
                </TouchableOpacity>
                  </View>
                </View>

                {/* Distance and Fare Info */}
                <View style={styles.infoSection}>
                  <View style={styles.infoRow}>
                    <View style={styles.infoItem}>
                      <Navigation size={16} color="#6a1b9a" />
                      <Text style={styles.infoLabel}>Distance</Text>
                      <Text style={styles.infoValue}>
                        {pickupCoords && dropoffCoords ? 'Calculating...' : 'Not set'}
                      </Text>
                    </View>
                    <View style={styles.infoItem}>
                      <Clock size={16} color="#6a1b9a" />
                      <Text style={styles.infoLabel}>Duration</Text>
                      <Text style={styles.infoValue}>
                        {pickupCoords && dropoffCoords ? 'Calculating...' : 'Not set'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </ScrollView>
            
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={() => setShowManualAssignModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]} 
                onPress={handleManualAssignRide}
              >
                <Text style={styles.confirmButtonText}>Create Ride</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Address Picker Modals */}
      <AddressPickerExpoGo
        visible={showDropoffAddressPicker}
        onClose={() => {
          console.log('Closing dropoff address picker');
          setShowDropoffAddressPicker(false);
        }}
        onAddressSelect={(address, latitude, longitude) => {
          console.log('Dropoff address selected:', address, latitude, longitude);
          handleDropoffAddressSelect(address, latitude, longitude);
        }}
        title="Select Dropoff Address"
        placeholder="Enter dropoff address"
      />

      {/* Address Picker Modals */}
      <AddressPickerExpoGo
        visible={showPickupAddressPicker}
        onClose={() => {
          console.log('Closing pickup address picker');
          setShowPickupAddressPicker(false);
        }}
        onAddressSelect={(address, latitude, longitude) => {
          console.log('Pickup address selected:', address, latitude, longitude);
          handlePickupAddressSelect(address, latitude, longitude);
        }}
        title="Select Pickup Address"
        placeholder="Enter pickup address"
      />

      {/* Step-by-Step Ride Creation Modal */}
      <Modal
        visible={showStepByStepModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowStepByStepModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Progress Bar */}
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${(currentStep / 6) * 100}%` }]} />
              </View>
              <Text style={styles.progressText}>Step {currentStep} of 6</Text>
            </View>

            {/* Step Title and Close Button */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {currentStep === 1 && 'Select Passenger'}
                {currentStep === 2 && 'Select Driver'}
                {currentStep === 3 && 'Select Vehicle'}
                {currentStep === 4 && 'Select Pickup Location'}
                {currentStep === 5 && 'Select Dropoff Location'}
                {currentStep === 6 && 'Review & Create'}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => {
                  setShowStepByStepModal(false);
                  setCurrentStep(1);
                  setStepData({
                    passenger: '',
                    driver: '',
                    vehicle: '',
                    pickupAddress: '',
                    dropoffAddress: '',
                    pickupCoords: null,
                    dropoffCoords: null,
                  });
                }}
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            {addressSelectionFeedback && (
              <View style={styles.feedbackContainer}>
                <Text style={styles.feedbackText}>{addressSelectionFeedback}</Text>
              </View>
            )}
            <ScrollView style={styles.modalScroll}>
              {/* Step 1: Passenger Selection */}
              {currentStep === 1 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Choose a passenger for this ride</Text>
                  <ScrollView style={styles.selectionList} horizontal={false}>
                    {passengers.map((passenger) => {
                      const pid = (passenger as any)._id || passenger.id;
                      return (
                        <TouchableOpacity
                          key={pid}
                          style={[
                            styles.selectionOption,
                            stepData.passenger === pid && styles.selectedOption
                          ]}
                          onPress={() => setStepData(prev => ({ ...prev, passenger: pid }))}
                        >
                          <View style={styles.selectionInfo}>
                            <Text style={styles.selectionName}>{passenger.user?.name || 'Unknown'}</Text>
                            <Text style={styles.selectionEmail}>{passenger.user?.email || 'No email'}</Text>
                          </View>
                          {stepData.passenger === pid && (
                            <CheckCircle size={20} color="#FFFFFF" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Step 2: Driver Selection */}
              {currentStep === 2 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Choose a driver</Text>
                  <ScrollView style={styles.driverList}>
                    {allDrivers.map((driver) => {
                      const did = driver.id || driver.user_id;
                      return (
                        <TouchableOpacity
                          key={did}
                          style={[
                            styles.driverOption,
                            stepData.driver === did && styles.selectedDriverOption
                          ]}
                          onPress={() => setStepData(prev => ({ ...prev, driver: did }))}
                        >
                          <View style={styles.driverOptionInfo}>
                            <Text style={styles.driverOptionName}>{driver.user_name || driver.user?.name || 'Unknown Driver'}</Text>
                            <Text style={styles.driverOptionEmail}>{driver.user_email || driver.user?.email || 'No email'}</Text>
                          </View>
                          {stepData.driver === did && (
                            <CheckCircle size={20} color="#FFFFFF" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Step 3: Vehicle Selection */}
              {currentStep === 3 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Select a vehicle</Text>
                  <ScrollView style={styles.selectionList} horizontal={false}>
                    {[
                      { id: 'car1', name: 'Toyota Camry', plate: 'ABC-123' },
                      { id: 'car2', name: 'Honda Civic', plate: 'XYZ-789' },
                      { id: 'car3', name: 'Ford Focus', plate: 'DEF-456' },
                    ].map((vehicle) => (
                      <TouchableOpacity
                        key={vehicle.id}
                        style={[
                          styles.selectionOption,
                          stepData.vehicle === vehicle.id && styles.selectedOption
                        ]}
                        onPress={() => setStepData(prev => ({ ...prev, vehicle: vehicle.id }))}
                      >
                        <View style={styles.selectionInfo}>
                          <Text style={styles.selectionName}>{vehicle.name}</Text>
                          <Text style={styles.selectionEmail}>Plate: {vehicle.plate}</Text>
                        </View>
                        {stepData.vehicle === vehicle.id && (
                          <CheckCircle size={20} color="#FFFFFF" />
                        )}
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Step 4: Pickup Location */}
              {currentStep === 4 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Select pickup location</Text>
                  <View style={styles.addressSection}>
                    <View style={styles.addressInputContainer}>
                      <TextInput
                        style={styles.addressTextInput}
                        placeholder="Enter pickup address"
                        value={stepData.pickupAddress}
                        onChangeText={(text) => setStepData(prev => ({ ...prev, pickupAddress: text }))}
                      />
                      <TouchableOpacity
                        style={styles.mapButtonLarge}
                        onPress={() => {
                          console.log('Geocoding pickup address from step:', currentStep);
                          if (currentStep === 4) {
                            if (stepData.pickupAddress.trim()) {
                              geocodeAddress(stepData.pickupAddress, true);
                            } else {
                              Alert.alert('Error', 'Please enter an address first before clicking Map');
                            }
                          } else {
                            Alert.alert('Step Required', 'Please complete the previous steps and navigate to Step 4 (Select Pickup Location) to select pickup address');
                          }
                        }}
                      >
                        <MapPin size={18} color="white" />
                        <Text style={styles.mapButtonText}>Map</Text>
                      </TouchableOpacity>
                    </View>
                    {stepData.pickupAddress && (
                      <View style={styles.selectedAddress}>
                        <Text style={styles.selectedAddressText}>✓ {stepData.pickupAddress}</Text>
                        {stepData.pickupCoords && (
                          <Text style={styles.coordinatesText}>
                            Coordinates: {stepData.pickupCoords.latitude.toFixed(6)}, {stepData.pickupCoords.longitude.toFixed(6)}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* Step 5: Dropoff Location */}
              {currentStep === 5 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Select dropoff location</Text>
                  <View style={styles.addressSection}>
                    <View style={styles.addressInputContainer}>
                      <TextInput
                        style={styles.addressTextInput}
                        placeholder="Enter dropoff address"
                        value={stepData.dropoffAddress}
                        onChangeText={(text) => setStepData(prev => ({ ...prev, dropoffAddress: text }))}
                      />
                      <TouchableOpacity
                        style={styles.mapButtonLarge}
                        onPress={() => {
                          console.log('Geocoding dropoff address from step:', currentStep);
                          if (currentStep === 5) {
                            if (stepData.dropoffAddress.trim()) {
                              geocodeAddress(stepData.dropoffAddress, false);
                            } else {
                              Alert.alert('Error', 'Please enter an address first before clicking Map');
                            }
                          } else {
                            Alert.alert('Step Required', 'Please complete the previous steps and navigate to Step 5 (Select Dropoff Location) to select dropoff address');
                          }
                        }}
                      >
                        <MapPin size={18} color="white" />
                        <Text style={styles.mapButtonText}>Map</Text>
                      </TouchableOpacity>
                    </View>
                    {stepData.dropoffAddress && (
                      <View style={styles.selectedAddress}>
                        <Text style={styles.selectedAddressText}>✓ {stepData.dropoffAddress}</Text>
                        {stepData.dropoffCoords && (
                          <Text style={styles.coordinatesText}>
                            Coordinates: {stepData.dropoffCoords.latitude.toFixed(6)}, {stepData.dropoffCoords.longitude.toFixed(6)}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* Step 6: Review */}
              {currentStep === 6 && (
                <View>
                  <Text style={styles.modalSectionTitle}>Review ride details</Text>
                  <View style={styles.reviewSection}>
                    <View style={styles.reviewItem}>
                      <Text style={styles.reviewLabel}>Passenger:</Text>
                      <Text style={styles.reviewValue}>
                        {passengers.find(p => (p as any)._id === stepData.passenger || p.id === stepData.passenger)?.user?.name || 'Unknown'}
                      </Text>
                    </View>
                    <View style={styles.reviewItem}>
                      <Text style={styles.reviewLabel}>Driver:</Text>
                      <Text style={styles.reviewValue}>
                        {drivers.find(d => (d.id || d.user_id) === stepData.driver)?.user_name || 
                         drivers.find(d => (d.id || d.user_id) === stepData.driver)?.user?.name || 'Unknown'}
                      </Text>
                    </View>
                    <View style={styles.reviewItem}>
                      <Text style={styles.reviewLabel}>Vehicle:</Text>
                      <Text style={styles.reviewValue}>
                        {stepData.vehicle === 'car1' ? 'Toyota Camry' : 
                         stepData.vehicle === 'car2' ? 'Honda Civic' : 
                         stepData.vehicle === 'car3' ? 'Ford Focus' : 'Unknown'}
                      </Text>
                    </View>
                    <View style={styles.reviewItem}>
                      <Text style={styles.reviewLabel}>Pickup:</Text>
                      <Text style={styles.reviewValue}>{stepData.pickupAddress}</Text>
                    </View>
                    <View style={styles.reviewItem}>
                      <Text style={styles.reviewLabel}>Dropoff:</Text>
                      <Text style={styles.reviewValue}>{stepData.dropoffAddress}</Text>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>
            
            {/* Navigation Buttons */}
            <View style={styles.modalActions}>
              {currentStep > 1 && (
                <TouchableOpacity
                  style={[styles.modalButton, styles.backButton]}
                  onPress={handleStepBack}
                >
                  <Text style={styles.backButtonText}>Back</Text>
                </TouchableOpacity>
              )}
              
              {currentStep < 6 ? (
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={handleStepNext}
                >
                  <Text style={styles.confirmButtonText}>Next</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={handleStepComplete}
                >
                  <Text style={styles.confirmButtonText}>Create Ride</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Step-by-Step Address Picker Modals */}
      {showPickupAddressPicker && (
        <AddressPickerExpoGo
          visible={true}
          onClose={() => {
            console.log('Pickup address picker closed');
            setShowPickupAddressPicker(false);
          }}
          onAddressSelect={handleStepPickupAddressSelect}
          title="Select Pickup Address"
          placeholder="Enter pickup address"
        />
      )}

      {showDropoffAddressPicker && (
        <AddressPickerExpoGo
          visible={true}
          onClose={() => {
            console.log('Dropoff address picker closed');
            setShowDropoffAddressPicker(false);
          }}
          onAddressSelect={handleStepDropoffAddressSelect}
          title="Select Dropoff Address"
          placeholder="Enter dropoff address"
        />
      )}
    </View>
  );
}

// --- DRIVER RIDE MANAGEMENT SCREEN ---
function DriverRidesScreen({ user, token }: { user: any, token: string }) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'assigned' | 'in_progress' | 'completed'>('all');
  const [showStartModal, setShowStartModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [selectedRide, setSelectedRide] = useState<Ride | null>(null);
  const [startKm, setStartKm] = useState('');
  const [endKm, setEndKm] = useState('');
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState<LocationCoords | null>(null);

  const slideAnim = useSharedValue(50);
  const opacityAnim = useSharedValue(0);

  React.useEffect(() => {
    slideAnim.value = withSpring(0);
    opacityAnim.value = withTiming(1, { duration: 600 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideAnim.value }],
    opacity: opacityAnim.value,
  }));

  // Fetch assigned rides for driver
  const fetchRides = useCallback(async () => {
    if (user?.role === 'driver' && token) {
      setLoading(true);
      try {
        console.log('Fetching assigned rides for driver...');
        const response = await fetch(buildApiUrl('/rides/assigned'), {
          headers: getAuthHeaders(token)
        });
        if (response.ok) {
          const ridesData = await response.json();
          console.log('Driver rides data received:', ridesData);
          
          // Log each ride to debug passenger and time data
          if (Array.isArray(ridesData)) {
            ridesData.forEach((ride, index) => {
              console.log(`Ride ${index + 1}:`, {
                id: ride.id || ride._id,
                passenger: ride.passenger,
                passenger_name: ride.passenger?.user?.name,
                assigned_at: ride.assigned_at,
                requested_at: ride.requested_at,
                status: ride.status
              });
            });
          }
          
          setRides(Array.isArray(ridesData) ? ridesData : []);
          setLastUpdated(new Date());
        } else {
          console.error('Failed to fetch driver rides:', response.status);
          const errorText = await response.text();
          console.error('Error response:', errorText);
        }
      } catch (error) {
        console.error('Error fetching rides:', error);
      } finally {
        setLoading(false);
      }
    }
  }, [user, token]);

  // Function to fetch passenger details for a specific ride (admin only)
  const fetchPassengerDetails = async (rideId: string, passengerId: string) => {
    try {
      console.log('Fetching passenger details for ride:', rideId, 'passenger:', passengerId);
      
      if (!token || user?.role !== 'admin') {
        console.log('Skipping passenger details fetch - not admin or no token');
        return;
      }
      
      // Use the passengers endpoint to get all passengers and find the one we need
      const response = await fetch(buildApiUrl('/passengers'), {
        headers: getAuthHeaders(token)
      });
      
      if (response.ok) {
        const passengersData = await response.json();
        console.log('All passengers data received:', passengersData);
        
        if (Array.isArray(passengersData)) {
          // Find the specific passenger by user_id
          const passenger = passengersData.find((p: any) => p.user_id === passengerId);
          
          if (passenger) {
            console.log('Found passenger data:', passenger);
            
            // Update the ride with passenger details
            setRides(prevRides => 
              prevRides.map(ride => 
                (ride.id === rideId || (ride as any)._id === rideId) 
                  ? { 
                      ...ride, 
                      passenger: passenger
                    }
                  : ride
              )
            );
          } else {
            console.error('Passenger not found in passengers list:', passengerId);
          }
        } else {
          console.error('Passengers data is not an array:', passengersData);
        }
      } else {
        console.error('Failed to fetch passengers:', response.status);
        if (response.status === 401) {
          console.error('Authentication failed - token may be expired');
        }
      }
    } catch (error) {
      console.error('Error fetching passenger details:', error);
    }
  };

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (!loading && !refreshing) {
        console.log('Auto-refreshing driver rides...');
        fetchRides();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [loading, refreshing, fetchRides]);

  // Manual refresh function
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRides();
    setRefreshing(false);
  }, [fetchRides]);

  useEffect(() => {
    fetchRides();
  }, [fetchRides]);

  const filteredRides = rides.filter(ride => {
    const matchesSearch = (
      ride.pickup_address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ride.dropoff_address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ride.passenger?.user?.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const matchesFilter = filter === 'all' || ride.status === filter;
    return matchesSearch && matchesFilter;
  });

  const handleStartRide = async () => {
    const rideId = selectedRide?.id || (selectedRide as any)?._id;
    if (!selectedRide || !rideId || !startKm || !token) {
      Alert.alert('Error', 'No ride selected or missing ride ID.');
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/rides/${rideId}/start`), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify({
          ride_id: rideId,
          start_km: parseInt(startKm)
        })
      });

      if (response.ok) {
        // After successful ride start, show options to driver
        Alert.alert(
          'Ride Started Successfully!', 
          'Your ride has been started. What would you like to do next?',
          [
            { 
              text: 'View Route in App', 
              onPress: () => {
                setShowStartModal(false);
                setSelectedRide(null);
                setStartKm('');
                fetchRides(); // Refresh data
                // Show the route map in the app
                if (selectedRide) {
                  setSelectedRide(selectedRide);
                  setShowRouteMap(true);
                }
              }
            },
            { 
              text: 'Open in Google Maps', 
              onPress: () => {
                setShowStartModal(false);
                setSelectedRide(null);
                setStartKm('');
                fetchRides(); // Refresh data
                // Open Google Maps with navigation
                openGoogleMapsNavigation(selectedRide);
              }
            },
            { 
              text: 'OK', 
              onPress: () => {
                setShowStartModal(false);
                setSelectedRide(null);
                setStartKm('');
                fetchRides(); // Refresh data
              }
            }
          ]
        );
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Failed to start ride');
      }
    } catch (error) {
      console.error('Error starting ride:', error);
      Alert.alert('Error', 'Failed to start ride');
    }
  };

  // Function to open Google Maps with navigation
  const openGoogleMapsNavigation = (ride: Ride | null) => {
    if (!ride) return;

    // Get pickup and dropoff addresses
    const pickupAddress = ride.pickup_address || ride.pickup_location?.address || '';
    const dropoffAddress = ride.dropoff_address || ride.dropoff_location?.address || '';

    if (!pickupAddress || !dropoffAddress) {
      Alert.alert('Error', 'Pickup or dropoff address not available');
      return;
    }

    // Create Google Maps URL for navigation
    const encodedPickup = encodeURIComponent(pickupAddress);
    const encodedDropoff = encodeURIComponent(dropoffAddress);
    
    // Google Maps URL format: https://www.google.com/maps/dir/?api=1&origin=...&destination=...
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodedPickup}&destination=${encodedDropoff}&travelmode=driving`;

    // Open Google Maps
    Linking.openURL(googleMapsUrl).catch(err => {
      console.error('Error opening Google Maps:', err);
      Alert.alert('Error', 'Could not open Google Maps. Please install Google Maps app.');
    });
  };

  const handleCompleteRide = async () => {
    const rideId = selectedRide?.id || (selectedRide as any)?._id;
    if (!selectedRide || !rideId || !endKm || !token) {
      Alert.alert('Error', 'No ride selected or missing ride ID.');
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/rides/${rideId}/complete`), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify({
          ride_id: rideId,
          end_km: parseInt(endKm)
        })
      });

      if (response.ok) {
        const result = await response.json();
        Alert.alert(
          'Success', 
          `Ride completed! Distance: ${result.distance} km. You can still view the route for reference.`,
          [
            { text: 'OK', onPress: () => {
        setShowCompleteModal(false);
        setSelectedRide(null);
        setEndKm('');
        fetchRides(); // Refresh data
            }}
          ]
        );
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Failed to complete ride');
      }
    } catch (error) {
      console.error('Error completing ride:', error);
      Alert.alert('Error', 'Failed to complete ride');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'assigned': return '#6a1b9a';
      case 'in_progress': return '#6a1b9a';
      case 'completed': return '#6a1b9a';
      case 'cancelled': return '#6a1b9a';
      default: return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'assigned': return 'Assigned';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Not available';
    
    try {
      const date = new Date(dateString);
      
      // Check if date is valid
      if (isNaN(date.getTime())) {
        console.log('Invalid date string:', dateString);
        return 'Invalid date';
      }
      
      // Format date in a more readable way
      const now = new Date();
      const diffInHours = Math.abs(now.getTime() - date.getTime()) / (1000 * 60 * 60);
      
      if (diffInHours < 24) {
        // If within 24 hours, show relative time
        if (diffInHours < 1) {
          const diffInMinutes = Math.floor(diffInHours * 60);
          return `${diffInMinutes} minutes ago`;
        } else {
          return `${Math.floor(diffInHours)} hours ago`;
        }
      } else {
        // Show full date and time
        return date.toLocaleDateString() + ', ' + date.toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: true 
        });
      }
    } catch (error) {
      console.error('Error formatting date:', error, 'Date string:', dateString);
      return 'Date error';
    }
  };

  // Add handler for navigation
  const handleNavigate = async (ride: Ride) => {
    if (ride.status === 'assigned') {
      // Navigate to pickup: origin = driver's current location
      const loc = await LocationService.getCurrentLocation();
      setRouteOrigin(loc);
      setSelectedRide(ride);
      setShowRouteMap(true);
    } else if (ride.status === 'in_progress') {
      // Navigate to dropoff: origin = pickup location
      setRouteOrigin(ride.pickup_location || null);
      setSelectedRide(ride);
      setShowRouteMap(true);
    }
  };



  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6a1b9a', '#6a1b9a']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>My Rides</Text>
          <Text style={styles.headerSubtitle}>Manage your assigned rides</Text>
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#6a1b9a']}
            tintColor="#6a1b9a"
          />
        }
      >
        <Animated.View style={[animatedStyle, styles.animatedContent]}>
        {/* Search and Filters */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Search size={20} color="#FFFFFF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search rides..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterTabs}>
          {['all', 'assigned', 'in_progress', 'completed'].map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.filterTab, filter === tab && styles.activeFilterTab]}
              onPress={() => setFilter(tab as any)}
            >
              <Text style={[styles.filterTabText, filter === tab && styles.activeFilterTabText]}>
                {tab === 'all' ? 'All' : tab === 'assigned' ? 'Assigned' : tab === 'in_progress' ? 'Active' : 'Completed'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Car size={24} color="#FFFFFF" />
            <Text style={styles.statNumber}>{rides.length}</Text>
            <Text style={styles.statLabel}>Total Rides</Text>
          </View>
          <View style={styles.statCard}>
            <Play size={24} color="#FFFFFF" />
            <Text style={styles.statNumber}>
              {rides.filter(r => r.status === 'assigned').length}
            </Text>
            <Text style={styles.statLabel}>Assigned</Text>
          </View>
          <View style={styles.statCard}>
            <StopCircle size={24} color="#FFFFFF" />
            <Text style={styles.statNumber}>
              {rides.filter(r => r.status === 'in_progress').length}
            </Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
        </View>

        {/* Last Updated Indicator */}
        {lastUpdated && (
          <View style={styles.lastUpdatedContainer}>
            <Clock size={14} color="#FFFFFF" />
            <Text style={styles.lastUpdatedText}>
              Last updated: {lastUpdated.toLocaleTimeString()}
            </Text>
          </View>
        )}

        {/* Rides List */}
          <View style={styles.ridesListContainer}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading rides...</Text>
            </View>
          ) : refreshing ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#6a1b9a" />
              <Text style={styles.loadingText}>Refreshing...</Text>
            </View>
          ) : filteredRides.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Car size={48} color="#FFFFFF" />
              <Text style={styles.emptyText}>No rides assigned</Text>
              <Text style={styles.emptySubtext}>You'll see rides here when admin assigns them to you</Text>
            </View>
          ) : (
            filteredRides.map((ride) => (
              <View key={(ride as any)._id || ride.id || ride.id} style={styles.rideCard}>
                <View style={styles.rideHeader}>
                  <View style={styles.rideInfo}>
                    <Text style={styles.rideId}>
                      Ride #{ride.id ? ride.id.slice(-6) : ((ride as any)._id ? (ride as any)._id.slice(-6) : 'N/A')}
                    </Text>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(ride.status) + '20' }
                    ]}>
                      <Text style={[
                        styles.statusText,
                        { color: getStatusColor(ride.status) }
                      ]}>
                        {getStatusText(ride.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.rideDetails}>
                  <View style={styles.detailRow}>
                    <MapPin size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>From: </Text>
                      {ride.pickup_address || 'Unknown'}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Navigation size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>To: </Text>
                      {ride.dropoff_address || 'Unknown'}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <User size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Passenger: </Text>
                      {ride.passenger?.user?.name || 'Loading...'}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Clock size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Assigned: </Text>
                      {formatDate(ride.assigned_at || ride.requested_at)}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtonsContainer}>
                  {/* Navigation Button */}
                  {(ride.status === 'assigned' || ride.status === 'in_progress') && (
                    <TouchableOpacity
                      style={styles.viewRouteButton}
                      onPress={() => handleNavigate(ride)}
                    >
                      <Navigation size={16} color="#FFFFFF" />
                      <Text style={styles.viewRouteButtonText}>
                        {ride.status === 'assigned' ? 'Navigate to Pickup' : 'Navigate to Dropoff'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  
                  {/* Open in Google Maps Button */}
                  {(ride.status === 'assigned' || ride.status === 'in_progress') && (
                    <TouchableOpacity
                      style={styles.googleMapsButton}
                      onPress={() => openGoogleMapsNavigation(ride)}
                    >
                      <MapPin size={16} color="#FFFFFF" />
                      <Text style={styles.googleMapsButtonText}>Open in Maps</Text>
                    </TouchableOpacity>
                  )}
                  
                  {/* Start Ride Button */}
                {ride.status === 'assigned' && (
                  <TouchableOpacity
                    style={styles.startButton}
                    onPress={() => {
                      // Always set id property for selectedRide
                      setSelectedRide({ ...ride, id: ride.id || (ride as any)._id });
                      setShowStartModal(true);
                    }}
                  >
                    <Play size={16} color="#FFFFFF" />
                    <Text style={styles.startButtonText}>Start Ride</Text>
                  </TouchableOpacity>
                )}

                  {/* Complete Ride Button */}
                {ride.status === 'in_progress' && (
                  <TouchableOpacity
                    style={styles.completeButton}
                    onPress={() => {
                      setSelectedRide({ ...ride, id: ride.id || (ride as any)._id });
                      setShowCompleteModal(true);
                    }}
                  >
                    <StopCircle size={16} color="#FFFFFF" />
                    <Text style={styles.completeButtonText}>Complete Ride</Text>
                  </TouchableOpacity>
                )}
                </View>
              </View>
            ))
          )}
          </View>
      </Animated.View>
      </ScrollView>

      {/* Start Ride Modal */}
      <Modal
        visible={showStartModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowStartModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Start Ride</Text>
            <Text style={styles.modalSubtitle}>Enter your starting kilometer reading</Text>
            
            <View style={styles.inputContainer}>
              <Gauge size={20} color="#FFFFFF" />
              <TextInput
                style={styles.input}
                placeholder="Starting KM (e.g., 45230)"
                value={startKm}
                onChangeText={setStartKm}
                keyboardType="numeric"
              />
            </View>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowStartModal(false);
                  setSelectedRide(null);
                  setStartKm('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.confirmButton, !startKm && styles.disabledButton]}
                onPress={handleStartRide}
                disabled={!startKm}
              >
                <Text style={styles.confirmButtonText}>Start Ride</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Complete Ride Modal */}
      <Modal
        visible={showCompleteModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCompleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Complete Ride</Text>
            <Text style={styles.modalSubtitle}>Enter your ending kilometer reading</Text>
            
            <View style={styles.inputContainer}>
              <Gauge size={20} color="#FFFFFF" />
              <TextInput
                style={styles.input}
                placeholder="Ending KM (e.g., 45235)"
                value={endKm}
                onChangeText={setEndKm}
                keyboardType="numeric"
              />
            </View>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowCompleteModal(false);
                  setSelectedRide(null);
                  setEndKm('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.confirmButton, !endKm && styles.disabledButton]}
                onPress={handleCompleteRide}
                disabled={!endKm}
              >
                <Text style={styles.confirmButtonText}>Complete Ride</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Ride Route Map Modal */}
      <RideRouteMap
        visible={showRouteMap}
        onClose={() => setShowRouteMap(false)}
        ride={selectedRide}
        origin={routeOrigin}
      />
    </View>
  );
}

function PassengerRidesScreen({ user, token }: { user: any, token: string }) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const fetchRides = async () => {
      // For passengers, we need to find their passenger profile ID
      // The user.id is the User ID, but we need the Passenger ID from the database
      if (user?.role === 'passenger' && token) {
        console.log('PassengerRidesScreen: user.id =', user?.id);
        console.log('PassengerRidesScreen: user.role =', user?.role);
        console.log('PassengerRidesScreen: token =', token ? 'Present' : 'Missing');
        setLoading(true);
        try {
          // Get the current passenger's profile
          const passengerResponse = await fetch(buildApiUrl('/passengers/me'), {
            headers: getAuthHeaders(token)
          });
          
          if (passengerResponse.ok) {
            const passengerData = await passengerResponse.json();
            console.log('Passenger profile:', passengerData);
            console.log('Passenger data structure:', JSON.stringify(passengerData, null, 2));
            
            if (passengerData.status === 'success' && passengerData.passenger) {
              const passengerId = passengerData.passenger.id;
              console.log('Fetching rides for passenger_id:', passengerId);
              
              if (!passengerId) {
                console.error('Passenger ID is undefined or null');
                setRides([]);
                return;
              }
              
              const response = await fetch(buildApiUrl(`/rides?passenger_id=${passengerId}`), {
                headers: getAuthHeaders(token)
              });
              if (response.ok) {
                const ridesData = await response.json();
                console.log('Rides returned for passenger:', ridesData);
                
                // Handle both array format and object with rides property
                if (Array.isArray(ridesData)) {
                  setRides(ridesData);
                } else if (ridesData.status === 'success' && Array.isArray(ridesData.rides)) {
                  setRides(ridesData.rides);
                } else {
                  console.error('Unexpected rides format:', ridesData);
                  setRides([]);
                }
              } else {
                console.error('Failed to fetch rides:', response.status);
                setRides([]);
              }
            } else {
              console.log('No passenger profile found for user:', user.id);
              setRides([]);
            }
          } else {
            console.log('Failed to get passenger profile:', passengerResponse.status);
            setRides([]);
          }
        } catch (error) {
          console.error('Error fetching passenger rides:', error);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchRides();
  }, [user, token]);

  const onRefresh = async () => {
    setRefreshing(true);
    // Re-fetch rides
    if (user?.role === 'passenger' && token) {
      try {
        const passengerResponse = await fetch(buildApiUrl('/passengers/me'), {
          headers: getAuthHeaders(token)
        });
        
        if (passengerResponse.ok) {
          const passengerData = await passengerResponse.json();
          console.log('Passenger profile in refresh:', passengerData);
          console.log('Passenger data structure in refresh:', JSON.stringify(passengerData, null, 2));
          
          if (passengerData.status === 'success' && passengerData.passenger) {
            const passengerId = passengerData.passenger.id;
            
            if (!passengerId) {
              console.error('Passenger ID is undefined or null in refresh');
              setRides([]);
              return;
            }
            
            const response = await fetch(buildApiUrl(`/rides?passenger_id=${passengerId}`), {
              headers: getAuthHeaders(token)
            });
            if (response.ok) {
              const ridesData = await response.json();
              
              // Handle both array format and object with rides property
              if (Array.isArray(ridesData)) {
                setRides(ridesData);
              } else if (ridesData.status === 'success' && Array.isArray(ridesData.rides)) {
                setRides(ridesData.rides);
              } else {
                console.error('Unexpected rides format in refresh:', ridesData);
                setRides([]);
              }
            } else {
              console.error('Failed to fetch rides in refresh:', response.status);
              setRides([]);
            }
          }
        }
      } catch (error) {
        console.error('Error refreshing passenger rides:', error);
      }
    }
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'requested': return '#6a1b9a';
      case 'assigned': return '#6a1b9a';
      case 'in_progress': return '#6a1b9a';
      case 'completed': return '#6a1b9a';
      case 'cancelled': return '#6a1b9a';
      default: return '#6B7280';
    }
  };
  const getStatusText = (status: string) => {
    switch (status) {
      case 'requested': return 'Pending';
      case 'assigned': return 'Assigned';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };
  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }) + ' ' + date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      });
    } catch (error) {
      console.error('Error formatting date:', dateString, error);
      return 'Invalid Date';
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#6a1b9a', '#6a1b9a']} style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>My Rides</Text>
          <Text style={styles.headerSubtitle}>View your assigned rides</Text>
        </View>
      </LinearGradient>
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#6a1b9a']}
            tintColor="#6a1b9a"
          />
        }
      >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading rides...</Text>
            </View>
          ) : rides.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Car size={48} color="#FFFFFF" />
              <Text style={styles.emptyText}>No rides assigned</Text>
              <Text style={styles.emptySubtext}>You will see rides here when assigned by admin</Text>
              
              {/* Debug buttons for testing */}
              <TouchableOpacity
                style={styles.debugButton}
                onPress={async () => {
                  try {
                    console.log('Testing passenger rides debug...');
                    const passengerResponse = await fetch(buildApiUrl('/passengers/me'), {
                      headers: getAuthHeaders(token)
                    });
                    
                    if (passengerResponse.ok) {
                      const passengerData = await passengerResponse.json();
                      console.log('Passenger profile for debug:', passengerData);
                      
                      if (passengerData.status === 'success' && passengerData.passenger) {
                        const passengerId = passengerData.passenger.id;
                        console.log('Testing debug endpoint for passenger_id:', passengerId);
                        
                        const debugResponse = await fetch(buildApiUrl(`/debug/passenger-rides/${passengerId}`));
                        if (debugResponse.ok) {
                          const debugData = await debugResponse.json();
                          console.log('Debug passenger rides response:', debugData);
                          Alert.alert('Debug Info', `Found ${debugData.total} rides for passenger ${debugData.passenger_name}`);
                        } else {
                          console.error('Debug endpoint failed:', debugResponse.status);
                          Alert.alert('Debug Error', `Debug endpoint failed: ${debugResponse.status}`);
                        }
                      }
                    }
                  } catch (error) {
                    console.error('Debug test error:', error);
                    Alert.alert('Debug Error', `Test failed: ${error}`);
                  }
                }}
              >
                <Text style={styles.debugButtonText}>Debug: Test Passenger Rides</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.debugButton, { backgroundColor: '#10B981', marginTop: 10 }]}
                onPress={async () => {
                  try {
                    console.log('Testing user authentication debug...');
                    const authResponse = await fetch(buildApiUrl('/debug/user-auth'), {
                      headers: getAuthHeaders(token)
                    });
                    
                    if (authResponse.ok) {
                      const authData = await authResponse.json();
                      console.log('User auth debug response:', authData);
                      Alert.alert('User Auth Debug', `User: ${authData.user.name}\nRole: ${authData.user.role}\nID: ${authData.user.id}`);
                    } else {
                      console.error('Auth debug endpoint failed:', authResponse.status);
                      Alert.alert('Debug Error', `Auth debug failed: ${authResponse.status}`);
                    }
                  } catch (error) {
                    console.error('Auth debug test error:', error);
                    Alert.alert('Debug Error', `Auth test failed: ${error}`);
                  }
                }}
              >
                <Text style={styles.debugButtonText}>Debug: Test User Auth</Text>
              </TouchableOpacity>
            </View>
          ) : (
            rides.map((ride) => (
              <View key={(ride as any)._id || ride.id || ride.id} style={styles.rideCard}>
                <View style={styles.rideHeader}>
                  <View style={styles.rideInfo}>
                    <Text style={styles.rideId}>
                      Ride #{ride.id ? ride.id.slice(-6) : ((ride as any)._id ? (ride as any)._id.slice(-6) : 'N/A')}
                    </Text>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(ride.status) + '20' }
                    ]}>
                      <Text style={[
                        styles.statusText,
                        { color: getStatusColor(ride.status) }
                      ]}>
                        {getStatusText(ride.status)}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.rideDetails}>
                  <View style={styles.detailRow}>
                    <MapPin size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>From: </Text>
                      {ride.pickup_address || 'Unknown'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Navigation size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>To: </Text>
                      {ride.dropoff_address || 'Unknown'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Clock size={16} color="#FFFFFF" />
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Requested: </Text>
                      {formatDate(ride.requested_at)}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
    </View>
  );
}

export default function RidesScreen() {
  const { user, token } = useAuth();

  if (!user) {
    return null;
  }

  if (user.role === 'admin') {
    return <AdminRidesScreen user={user} token={token || ''} />;
  }

  if (user.role === 'driver') {
    return <DriverRidesScreen user={user} token={token || ''} />;
  }

  if (user.role === 'passenger') {
    return <PassengerRidesScreen user={user} token={token || ''} />;
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' }}>
      <Text style={{ fontSize: 18, color: '#6B7280', fontWeight: '600' }}>Access denied</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  unauthorizedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  unauthorizedText: {
    fontSize: 18,
    color: '#6B7280',
    fontWeight: '600',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerContent: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  animatedContent: {
    flex: 1,
  },
  filterTabsScroll: {
    marginBottom: 20,
  },
  ridesListContainer: {
    flex: 1,
    paddingBottom: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 25,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#222222',
    fontSize: 16,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#374151',
  },
  filterButton: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterTabs: {
    flexDirection: 'row',
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterTab: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 0,
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeFilterTab: {
    backgroundColor: '#6a1b9a',
    borderColor: '#6a1b9a',
  },
  filterTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937', // dark gray for inactive tabs
    textAlign: 'center',
  },
  activeFilterTabText: {
    color: '#fff', // white for active tab
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  lastUpdatedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginBottom: 15,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 4,
    marginBottom: 0,
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  ridesContainer: {
    flex: 1,
  },
  ridesContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#6B7280',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 15,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 5,
    paddingHorizontal: 20,
  },
  rideCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  rideInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rideId: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rideFare: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
  },
  rideDetails: {
    gap: 8,
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    flex: 1,
    fontSize: 14,
    color: '#6B7280',
  },
  detailLabel: {
    fontWeight: '600',
    color: '#374151',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    margin: 20,
    maxHeight: '80%',
    width: '90%',
    alignSelf: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
  },
  modalScroll: {
    maxHeight: 400,
    width: '100%',
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  selectionList: {
    maxHeight: 150,
    marginBottom: 20,
  },
  selectionOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  selectedOption: {
    backgroundColor: '#E0F2F7',
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  selectionInfo: {
    flex: 1,
  },
  selectionName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  selectionEmail: {
    fontSize: 12,
    color: '#6B7280',
  },
  selectionStatus: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 20,
    gap: 10,
    width: '100%',
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#6B7280',
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#6a1b9a',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#D1D5DB',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  assignButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
    marginTop: 10,
  },
  assignButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  driverList: {
    maxHeight: 200,
    marginBottom: 20,
  },
  driverOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  selectedDriverOption: {
    backgroundColor: '#E0F2F7',
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  driverOptionInfo: {
    flex: 1,
  },
  driverOptionName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  driverOptionEmail: {
    fontSize: 12,
    color: '#6B7280',
  },
  mapButton: {
    backgroundColor: '#6a1b9a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#000000',
    minWidth: 40,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 12,
    paddingHorizontal: 25,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 20,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterTabsContainer: {
    paddingHorizontal: 8,
    marginBottom: 4,
    height: 48,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: '#6a1b9a',
    borderColor: '#6a1b9a',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
  statIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 5,
  },
  addressInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  rideDetailsSection: {
    marginBottom: 20,
  },
  addressSection: {
    marginBottom: 15,
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  addressInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  addressTextInput: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
    minHeight: 40,
  },
  mapButtonLarge: {
    backgroundColor: '#6a1b9a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 60,
    minHeight: 40,
    justifyContent: 'center',
  },
  mapButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  infoSection: {
    marginTop: 15,
    padding: 15,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoItem: {
    alignItems: 'center',
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '600',
    marginTop: 2,
  },
  addressInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: '#F9FAFB',
    fontSize: 16,
    color: '#374151',
  },
  fareInput: {
    fontSize: 16,
    color: '#374151',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 15,
  },
  viewRouteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    gap: 8,
    flex: 1,
  },
  viewRouteButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  // Step-by-step modal styles
  progressContainer: {
    marginBottom: 20,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#6a1b9a',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  backButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  backButtonText: {
    color: '#6B7280',
    fontWeight: '600',
  },
  selectedAddress: {
    backgroundColor: '#F0F9FF',
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#0EA5E9',
  },
  selectedAddressText: {
    color: '#0EA5E9',
    fontSize: 14,
    fontWeight: '500',
  },
  reviewSection: {
    backgroundColor: '#F8FAFC',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  reviewLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  reviewValue: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
    textAlign: 'right',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '600',
  },
  coordinatesText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
  feedbackContainer: {
    backgroundColor: '#10B981',
    padding: 10,
    borderRadius: 8,
    marginBottom: 15,
    alignItems: 'center',
  },
  feedbackText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  googleMapsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    gap: 8,
    flex: 1,
  },
  googleMapsButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  debugButton: {
    backgroundColor: '#F59E0B',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    marginTop: 15,
  },
  debugButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
    textAlign: 'center',
  },
});