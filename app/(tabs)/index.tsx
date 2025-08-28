import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  TextInput,
  Modal,
  Image
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useRide } from '@/contexts/RideContext';
import { useDriver } from '@/contexts/DriverContext';
import { buildApiUrl, getAuthHeaders } from '@/config/api';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  withSpring
} from 'react-native-reanimated';
import RideRequestMap from '@/components/RideRequestMap';
import { LocationCoords } from '@/utils/locationService';
import {
  Car,
  MapPin,
  Clock,
  DollarSign,
  Users,
  TrendingUp,
  Navigation,
  Phone,
  Star,
  Activity,
  Power,
  Gauge,
  Fuel,
  Calendar,
  Plus,
  X,
  User,
  Mail
} from 'lucide-react-native';

export default function HomeScreen() {
  const { user, token } = useAuth();
  const { activeRide, rides, updateRideStatus } = useRide();
  const { 
    driverStatus, 
    toggleOnlineStatus, 
    addKmEntry, 
    completeKmEntry,
    addFuelEntry,
    submitLeaveRequest,
    reviewLeaveRequest,
    leaveRequests,
    kmEntries,
    fetchDriverData // <-- add this
  } = useDriver();
  const [refreshing, setRefreshing] = useState(false);
  const [showKmModal, setShowKmModal] = useState(false);
  const [showFuelModal, setShowFuelModal] = useState(false);
  const [kmReading, setKmReading] = useState('');
  const [fuelAmount, setFuelAmount] = useState('');
  const [fuelCost, setFuelCost] = useState('');
  const [fuelLocation, setFuelLocation] = useState('');
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [showCreateDriverModal, setShowCreateDriverModal] = useState(false);
  const [showCreatePassengerModal, setShowCreatePassengerModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<'driver' | 'passenger'>('driver');
  // Driver-specific fields
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');

  // State to store all drivers for admin
  const [allDrivers, setAllDrivers] = useState<any[]>([]);

  // Add new state for vehicle modal and fields
  const [showCreateVehicleModal, setShowCreateVehicleModal] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleMakeInfo, setVehicleMakeInfo] = useState('');
  const [vehicleModelInfo, setVehicleModelInfo] = useState('');
  const [vehicleRegDate, setVehicleRegDate] = useState('');
  const [vehicleColour, setVehicleColour] = useState('');

  // Passenger state and handlers
  const [passengerEmail, setPassengerEmail] = useState('');
  // Use dedicated state for passenger phone input
  const [passengerPhone, setPassengerPhone] = useState('');
  const handlePassengerPhoneChange = (text: string) => {
    const cleaned = text.replace(/[^\d]/g, '').slice(0, 10);
    setPassengerPhone(cleaned);
  };
  const isValidPassengerEmail = (email: string) => /.+@.+\..+/.test(email);

  // Vehicle registration date handler
  const handleVehicleRegDateChange = (text: string) => {
    let cleaned = text.replace(/[^\d]/g, '').slice(0, 8);
    let formatted = '';
    if (cleaned.length > 0) formatted += cleaned.substring(0, 2);
    if (cleaned.length > 2) formatted += '-' + cleaned.substring(2, 4);
    if (cleaned.length > 4) formatted += '-' + cleaned.substring(4, 8);
    setVehicleRegDate(formatted);
  };

  // Test server connectivity
  useEffect(() => {
    console.log('🧪 Testing server connectivity...');
    fetch(buildApiUrl('/mobile-test'))
      .then(res => {
        console.log('📡 Mobile test response status:', res.status);
        return res.json();
      })
      .then(data => {
        console.log('✅ Mobile test successful:', data);
      })
      .catch(error => {
        console.error('❌ Mobile test failed:', error);
      });
  }, []);

  // Fetch all drivers if admin
  useEffect(() => {
    if (user?.role === 'admin') {
      console.log('🔍 Fetching drivers for admin user:', user.name);
      // Use debug endpoint for now to get data without authentication issues
      fetch(buildApiUrl('/debug/drivers'))
        .then(res => {
          console.log('📡 Debug drivers response status:', res.status);
          return res.json();
        })
        .then(data => {
          console.log('📊 Debug drivers data received:', data);
          if (data.status === 'success') {
            console.log('✅ Setting drivers:', data.drivers);
            setAllDrivers(data.drivers || []);
          } else {
            console.log('❌ Debug drivers failed:', data);
            setAllDrivers([]);
          }
        })
        .catch(error => {
          console.error('❌ Debug drivers fetch error:', error);
          setAllDrivers([]);
        });
    }
  }, [user]);

  const slideAnim = useSharedValue(50);
  const opacityAnim = useSharedValue(0);

  useEffect(() => {
    slideAnim.value = withSpring(0);
    opacityAnim.value = withTiming(1, { duration: 600 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideAnim.value }],
    opacity: opacityAnim.value,
  }));

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  const handleStartRide = () => {
    setShowKmModal(true);
  };

  const handleKmSubmit = async () => {
    if (!kmReading) {
      Alert.alert('Error', 'Please enter kilometer reading');
      return;
    }
    
    await addKmEntry(parseInt(kmReading), activeRide?.id);
    setKmReading('');
    setShowKmModal(false);
    Alert.alert('Success', 'Kilometer reading recorded');
  };

  const handleFuelSubmit = async () => {
    if (!fuelAmount || !fuelCost || !fuelLocation) {
      Alert.alert('Error', 'Please fill all fuel details');
      return;
    }
    
    try {
      await addFuelEntry(parseFloat(fuelAmount), parseFloat(fuelCost), fuelLocation);
      setFuelAmount('');
      setFuelCost('');
      setFuelLocation('');
      setShowFuelModal(false);
      await fetchDriverData(); // Always refresh after fuel entry
      Alert.alert('Success', 'Fuel entry added successfully!');
    } catch (error) {
      console.error('Error adding fuel entry:', error);
      Alert.alert('Error', 'Failed to add fuel entry. Please try again.');
    }
  };

  const handleLeaveSubmit = async () => {
    if (!leaveStartDate || !leaveEndDate || !leaveReason) {
      Alert.alert('Error', 'Please fill all leave details');
      return;
    }
    
    const startDate = new Date(leaveStartDate);
    const endDate = new Date(leaveEndDate);
    
    if (startDate >= endDate) {
      Alert.alert('Error', 'End date must be after start date');
      return;
    }
    
    await submitLeaveRequest(startDate, endDate, leaveReason);
    setLeaveStartDate('');
    setLeaveEndDate('');
    setLeaveReason('');
    setShowLeaveModal(false);
    Alert.alert('Success', 'Leave request submitted successfully');
  };

  const handleLeaveAction = async (requestId: string, action: 'approved' | 'rejected') => {
    Alert.alert(
      `${action === 'approved' ? 'Approve' : 'Reject'} Leave Request`,
      `Are you sure you want to ${action} this leave request?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'approved' ? 'Approve' : 'Reject',
          onPress: async () => {
            await reviewLeaveRequest(requestId, action);
            Alert.alert('Success', `Leave request ${action} successfully`);
          }
        }
      ]
    );
  };

  // Add a helper for phone validation
  const isValidPhone = (phone: string) => /^\d{10}$/.test(phone);
  // Add a helper for email validation
  const isValidEmail = (email: string) => /.+@.+\..+/.test(email);
  // Phone input handler: only allow 10 digits
  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/[^\d]/g, '').slice(0, 10);
    setNewUserPhone(cleaned);
  };
  // License expiry input handler: auto-insert dashes for DD-MM-YYYY
  const handleLicenseExpiryChange = (text: string) => {
    let cleaned = text.replace(/[^\d]/g, '').slice(0, 8);
    let formatted = '';
    if (cleaned.length > 0) formatted += cleaned.substring(0, 2);
    if (cleaned.length > 2) formatted += '-' + cleaned.substring(2, 4);
    if (cleaned.length > 4) formatted += '-' + cleaned.substring(4, 8);
    setLicenseExpiry(formatted);
  };

  // Update handleCreateDriver to create driver only (no vehicle info)
  const handleCreateDriver = async () => {
    if (!newUserName || !newUserEmail || !newUserPhone || !licenseNumber || !licenseExpiry) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    if (!isValidEmail(newUserEmail)) {
      Alert.alert('Error', 'Please enter a valid email address with "@".');
      return;
    }
    if (newUserPhone.length !== 10) {
      Alert.alert('Error', 'Phone number must be exactly 10 digits.');
      return;
    }
    if (licenseExpiry.length !== 10 || !/^\d{2}-\d{2}-\d{4}$/.test(licenseExpiry)) {
      Alert.alert('Error', 'License expiry date must be in DD-MM-YYYY format.');
      return;
    }
    
    try {
      console.log('🔧 Creating driver with data:', {
        user: {
          name: newUserName,
          email: newUserEmail,
          phone: newUserPhone,
          role: 'driver',
        },
        license_number: licenseNumber,
        license_expiry: licenseExpiry,
      });
      
      // Use the proper authenticated endpoint
      const response = await fetch(buildApiUrl('/drivers'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` }),
        },
        body: JSON.stringify({
          user: {
            name: newUserName,
            email: newUserEmail,
            phone: newUserPhone,
            role: 'driver',
          },
          license_number: licenseNumber,
          license_expiry: licenseExpiry,
        })
      });
      
      console.log('📡 Create driver response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Driver created successfully:', data);
        Alert.alert('Success', 'Driver created successfully! Default password: "password"');
        setNewUserName('');
        setNewUserEmail('');
        setNewUserPhone('');
        setLicenseNumber('');
        setLicenseExpiry('');
        setShowCreateDriverModal(false);
        
        // Refresh the drivers list
        if (user?.role === 'admin') {
          console.log('🔄 Refreshing drivers list after creation...');
          try {
            const refreshResponse = await fetch(buildApiUrl('/debug/drivers'));
            const refreshData = await refreshResponse.json();
            console.log('📊 Refresh response:', refreshData);
            
            if (refreshData.status === 'success') {
              console.log('✅ Updated drivers list:', refreshData.drivers);
              setAllDrivers(refreshData.drivers || []);
            } else {
              console.log('❌ Refresh failed:', refreshData);
            }
          } catch (refreshError) {
            console.error('❌ Error refreshing drivers:', refreshError);
          }
        }
      } else {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = await response.text();
        }
        console.error('❌ Create driver failed:', errorData);
        Alert.alert('Error', (errorData && errorData.detail) || errorData || 'Failed to create driver');
      }
    } catch (error) {
      console.error('❌ Error creating driver:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    }
  };

  // Create Passenger handler with validation
  const handleCreatePassenger = async () => {
    if (!newUserName || !newUserEmail || !passengerPhone) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    if (!isValidEmail(newUserEmail)) {
      Alert.alert('Error', 'Please enter a valid email address with "@".');
      return;
    }
    if (passengerPhone.length !== 10) {
      Alert.alert('Error', 'Phone number must be exactly 10 digits.');
      return;
    }
    
    try {
      console.log('🔧 Creating passenger with data:', {
        user: {
          name: newUserName,
          email: newUserEmail,
          phone: passengerPhone
        }
      });
      
      // Use the proper authenticated endpoint
      const response = await fetch(buildApiUrl('/passengers'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` }),
        },
        body: JSON.stringify({
          user: {
            name: newUserName,
            email: newUserEmail,
            phone: passengerPhone
          }
        })
      });
      
      console.log('📡 Create passenger response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Passenger created successfully:', data);
        Alert.alert('Success', 'Passenger created successfully! Default password: "password"');
        setNewUserName('');
        setNewUserEmail('');
        setPassengerPhone('');
        setShowCreatePassengerModal(false);
      } else {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = await response.text();
        }
        console.error('❌ Create passenger failed:', errorData);
        Alert.alert('Error', (errorData && errorData.detail) || errorData || 'Failed to create passenger');
      }
    } catch (error) {
      console.error('❌ Error creating passenger:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    }
  };

  const handleCompleteRide = async () => {
    if (!activeRide) return;
    
    const activeKmEntry = kmEntries.find(entry => 
      entry.rideId === activeRide.id && entry.status === 'started'
    );
    
    if (activeKmEntry) {
      Alert.prompt(
        'Complete Ride',
        'Enter ending kilometer reading:',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete',
            onPress: async (endKm) => {
              if (endKm) {
                await completeKmEntry(activeKmEntry.id, parseInt(endKm));
                await updateRideStatus(activeRide.id, 'completed');
              }
            }
          }
        ],
        'plain-text',
        driverStatus?.currentKmReading?.toString()
      );
    } else {
      await updateRideStatus(activeRide.id, 'completed');
    }
  };

  // Ensure handleCreateVehicle is defined in HomeScreen
  const handleCreateVehicle = async () => {
    if (!vehicleNumber || !vehicleMakeInfo || !vehicleModelInfo || !vehicleRegDate || !vehicleColour) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    if (vehicleRegDate.length !== 10 || !/^\d{2}-\d{2}-\d{4}$/.test(vehicleRegDate)) {
      Alert.alert('Error', 'Registration date must be in DD-MM-YYYY format.');
      return;
    }
    
    try {
      const response = await fetch(buildApiUrl('/vehicles'), {
        method: 'POST',
        headers: getAuthHeaders(token),
        body: JSON.stringify({
          vehicle_make: vehicleMakeInfo,
          vehicle_model: vehicleModelInfo,
          vehicle_year: parseInt(vehicleRegDate.split('-')[2]), // Extract year from DD-MM-YYYY
          license_plate: vehicleNumber,
          vehicle_color: vehicleColour,
          license_number: vehicleNumber, // Using license plate as license number for now
          license_expiry: vehicleRegDate // Using registration date as expiry for now (DD-MM-YYYY format)
        })
      });
      
      if (response.ok) {
        Alert.alert('Success', 'Vehicle created successfully!');
        setShowCreateVehicleModal(false);
        setVehicleNumber('');
        setVehicleMakeInfo('');
        setVehicleModelInfo('');
        setVehicleRegDate('');
        setVehicleColour('');
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Failed to create vehicle');
      }
    } catch (error) {
      console.error('Error creating vehicle:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    }
  };

  // Handler for auto-inserting dashes in DD-MM-YYYY format for leave request modal
  const handleLeaveModalDateChange = (setter) => (text) => {
    let cleaned = (text || '').replace(/[^\d]/g, '').slice(0, 8);
    let formatted = '';
    if (cleaned.length > 0) formatted += cleaned.substring(0, 2);
    if (cleaned.length > 2) formatted += '-' + cleaned.substring(2, 4);
    if (cleaned.length > 4) formatted += '-' + cleaned.substring(4, 8);
    setter(formatted);
  };

  if (!user) return null;

  // Render different dashboards based on user role
  if (user.role === 'admin') {
    // Calculate real stats from database data
    const totalDrivers = allDrivers.length;
    const activeDrivers = allDrivers.filter(driver => driver.is_online || driver.isOnline).length;
    const totalRides = 0; // TODO: Fetch from rides endpoint

    return (
      <View style={styles.container}>
        <ScrollView 
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
        <Animated.View style={animatedStyle}>
          <LinearGradient
            colors={['#6a1b9a', '#6a1b9a']}
            style={styles.header}
          >
            <Text style={styles.headerTitle}>Admin Dashboard</Text>
            <Text style={styles.headerSubtitle}>Welcome back, {user.name}</Text>
          </LinearGradient>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Users color="#2563eb" size={24} />
              <Text style={styles.statValue}>{activeDrivers}/{totalDrivers}</Text>
              <Text style={styles.statLabel}>Online Drivers</Text>
            </View>
            
            <View style={styles.statCard}>
              <Car color="#059669" size={24} />
              <Text style={styles.statValue}>{totalRides}</Text>
              <Text style={styles.statLabel}>Today's Rides</Text>
            </View>
            
            <View style={styles.statCard}>
              <Calendar color="#a855f7" size={24} />
              <Text style={styles.statValue}>{leaveRequests.filter(req => req.status === 'pending').length}</Text>
              <Text style={styles.statLabel}>Leave Requests</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            <View style={styles.activityList}>
              {allDrivers.length > 0 ? (
                allDrivers.slice(0, 3).map((driver, index) => (
                  <View key={driver.id} style={styles.activityItem}>
                    <Activity color="#059669" size={16} />
                    <Text style={styles.activityText}>
                      Driver {driver.user?.name || 'Unknown'} is {driver.is_online || driver.isOnline ? 'online' : 'offline'}
                    </Text>
                    <Text style={styles.activityTime}>{index + 1}m ago</Text>
                  </View>
                ))
              ) : (
                <View style={styles.activityItem}>
                  <Activity color="#059669" size={16} />
                  <Text style={styles.activityText}>No drivers found</Text>
                  <Text style={styles.activityTime}>-</Text>
                </View>
              )}
            </View>
          </View>

          {/* Admin Leave Management Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Leave Requests</Text>
              <Text style={styles.pendingCount}>
                {leaveRequests.filter(req => req.status === 'pending').length} Pending
              </Text>
            </View>
            
            {leaveRequests.length > 0 ? (
              <View style={styles.leaveRequestsList}>
                {leaveRequests.map((request) => {
                 // Find driver name by driverId
                 const driver = allDrivers.find(d => d.user_id === request.driverId || d.id === request.driverId);
                 const driverName = driver?.user?.name || driver?.name || request.driverId;
                  return (
                    <View key={request.id} style={styles.leaveRequestItem}>
                      <View style={styles.leaveRequestHeader}>
                        <View>
                          <Text style={styles.driverName}>Driver {driverName}</Text>
                          <Text style={styles.leaveRequestDates}>
                            {request.startDate.toLocaleDateString()} - {request.endDate.toLocaleDateString()}
                          </Text>
                        </View>
                        <View style={[
                          styles.statusBadge,
                          { backgroundColor: 
                            request.status === 'approved' ? '#10b981' : 
                            request.status === 'rejected' ? '#ef4444' : '#f59e0b'
                          }
                        ]}>
                          <Text style={styles.statusText}>
                            {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.leaveRequestReason}>{request.reason}</Text>
                      <Text style={styles.leaveRequestDate}>
                        Requested: {request.requestedAt.toLocaleDateString()}
                      </Text>
                      
                      {request.status === 'pending' && (
                        <View style={styles.adminActions}>
                          <TouchableOpacity
                            style={[styles.actionButton, styles.approveButton]}
                            onPress={() => handleLeaveAction(request.id, 'approved')}
                          >
                            <Text style={styles.actionButtonText}>Approve</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actionButton, styles.rejectButton]}
                            onPress={() => handleLeaveAction(request.id, 'rejected')}
                          >
                            <Text style={styles.actionButtonText}>Reject</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Calendar color="#6b7280" size={32} />
                <Text style={styles.emptyStateText}>No leave requests</Text>
                <Text style={styles.emptyStateSubtext}>All leave requests have been processed</Text>
              </View>
            )}
          </View>

          {/* User Management Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>User Management</Text>
              <TouchableOpacity 
                style={styles.refreshButton}
                onPress={async () => {
                  console.log('🔄 Manual refresh triggered...');
                  try {
                    const response = await fetch(buildApiUrl('/debug/drivers'));
                    const data = await response.json();
                    console.log('📊 Manual refresh response:', data);
                    if (data.status === 'success') {
                      setAllDrivers(data.drivers || []);
                      Alert.alert('Success', `Refreshed! Found ${data.drivers?.length || 0} drivers`);
                    }
                  } catch (error) {
                    console.error('❌ Manual refresh error:', error);
                    Alert.alert('Error', 'Failed to refresh drivers list');
                  }
                }}
              >
                <Text style={styles.refreshButtonText}>🔄 Refresh</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.userManagementActionsRow}>
              <TouchableOpacity 
                style={[styles.managementButton, styles.createDriverButton]}
                onPress={() => setShowCreateDriverModal(true)}
              >
                <View style={styles.buttonContent}>
                  <Car color="white" size={20} style={{ marginRight: 8 }} />
                  <Text style={styles.actionButtonText}>Create Driver</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.managementButton, styles.createPassengerButton]}
                onPress={() => setShowCreatePassengerModal(true)}
              >
                <View style={styles.buttonContent}>
                  <User color="white" size={20} style={{ marginRight: 8 }} />
                  <View style={styles.buttonTextContainer}>
                    <Text style={styles.actionButtonText}>Create</Text>
                    <Text style={styles.actionButtonText}>Passenger</Text>
                  </View>
                </View>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.managementButton, styles.createVehicleButton]}
                onPress={() => setShowCreateVehicleModal(true)}
              >
                <View style={styles.buttonContent}>
                  <Car color="white" size={20} style={{ marginRight: 8 }} />
                  <Text style={styles.actionButtonText}>Create Vehicle</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Create Driver Modal */}
      <Modal
        visible={showCreateDriverModal}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalCard]}>
            <View style={styles.modalHeaderRow}>
              <Car size={28} color="#6a1b9a" style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Create New Driver</Text>
              <TouchableOpacity onPress={() => setShowCreateDriverModal(false)} style={styles.closeButton}>
                <X color="#6b7280" size={24} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>Personal Info</Text>
            <View style={{ backgroundColor: '#f3f4f6', borderRadius: 12, padding: 8, marginBottom: 16 }}>
              <View style={styles.inputWithIcon}><User size={18} color="#6a1b9a" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Full Name" value={newUserName} onChangeText={setNewUserName} placeholderTextColor="#333" /></View>
              <View style={styles.inputWithIcon}><Mail size={18} color="#6a1b9a" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Email" value={newUserEmail} onChangeText={setNewUserEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholderTextColor="#333" /></View>
              <View style={styles.inputWithIcon}><Phone size={18} color="#6a1b9a" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Phone Number" value={newUserPhone} onChangeText={handlePhoneChange} keyboardType="number-pad" maxLength={10} placeholderTextColor="#333" /></View>
              <View style={styles.inputWithIcon}><Car size={18} color="#6a1b9a" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="License Number" value={licenseNumber} onChangeText={setLicenseNumber} placeholderTextColor="#333" /></View>
              <View style={styles.inputWithIcon}><Calendar size={18} color="#6a1b9a" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="License Expiry Date (DD-MM-YYYY)" value={licenseExpiry} onChangeText={handleLicenseExpiryChange} placeholderTextColor="#333" maxLength={10} keyboardType="number-pad" /></View>
            </View>
            
            <View style={{ backgroundColor: '#fef3c7', borderRadius: 8, padding: 12, marginBottom: 16 }}>
              <Text style={{ color: '#92400e', fontSize: 14, textAlign: 'center' }}>
                ℹ️ Vehicle details will be set to defaults and can be updated later
              </Text>
            </View>

              <View style={{ height: 16 }} />
            </ScrollView>
            <View style={styles.buttonRow}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButtonFull]} onPress={() => setShowCreateDriverModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.confirmButtonFull]} onPress={handleCreateDriver}>
                <Text style={styles.confirmButtonText}>Create Driver</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Passenger Modal */}
      <Modal
        visible={showCreatePassengerModal}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalCard]}>
            <View style={styles.modalHeaderRow}>
              <User size={28} color="#2563eb" style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Create New Passenger</Text>
              <TouchableOpacity onPress={() => setShowCreatePassengerModal(false)} style={styles.closeButton}>
                <X color="#6b7280" size={24} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>Personal Info</Text>
            <View style={styles.inputWithIcon}><User size={18} color="#2563eb" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Full Name" value={newUserName} onChangeText={setNewUserName} placeholderTextColor="#333" /></View>
            <View style={styles.inputWithIcon}><Mail size={18} color="#2563eb" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Email" value={newUserEmail} onChangeText={setNewUserEmail} keyboardType="email-address" placeholderTextColor="#333" /></View>
            <View style={styles.inputWithIcon}><Phone size={18} color="#2563eb" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Phone Number" value={passengerPhone} onChangeText={handlePassengerPhoneChange} keyboardType="number-pad" placeholderTextColor="#333" /></View>
            </ScrollView>
            <View style={styles.buttonRow}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButtonFull]} onPress={() => setShowCreatePassengerModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.confirmButtonFull]} onPress={handleCreatePassenger}>
                <Text style={styles.confirmButtonText}>Create Passenger</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Vehicle Info Modal */}
      <Modal
        visible={showCreateVehicleModal}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalCard]}>
            <View style={styles.modalHeaderRow}>
              <Car size={28} color="#059669" style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Create Vehicle Info</Text>
              <TouchableOpacity onPress={() => setShowCreateVehicleModal(false)} style={styles.closeButton}>
                <X color="#6b7280" size={24} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionTitle}>Vehicle Info</Text>
              <View style={{ backgroundColor: '#f3f4f6', borderRadius: 12, padding: 8, marginBottom: 16 }}>
                <View style={styles.inputWithIcon}><Car size={18} color="#059669" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Vehicle Number" value={vehicleNumber} onChangeText={setVehicleNumber} placeholderTextColor="#333" /></View>
                <View style={styles.inputWithIcon}><Car size={18} color="#059669" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Vehicle Make" value={vehicleMakeInfo} onChangeText={setVehicleMakeInfo} placeholderTextColor="#333" /></View>
                <View style={styles.inputWithIcon}><Car size={18} color="#059669" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Vehicle Model" value={vehicleModelInfo} onChangeText={setVehicleModelInfo} placeholderTextColor="#333" /></View>
                <View style={styles.inputWithIcon}><Calendar size={18} color="#059669" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Registration Date (DD-MM-YYYY)" value={vehicleRegDate} onChangeText={handleVehicleRegDateChange} placeholderTextColor="#333" maxLength={10} keyboardType="number-pad" /></View>
                <View style={styles.inputWithIcon}><Car size={18} color="#059669" style={styles.inputIcon} /><TextInput style={styles.modalInputOutlined} placeholder="Vehicle Colour" value={vehicleColour} onChangeText={setVehicleColour} placeholderTextColor="#333" /></View>
              </View>
            </ScrollView>
            <View style={styles.buttonRow}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButtonFull]} onPress={() => setShowCreateVehicleModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.confirmButtonFull]} onPress={handleCreateVehicle}>
                <Text style={styles.confirmButtonText}>Create Vehicle</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
  }

  // Driver Dashboard
  if (user.role === 'driver') {
    const driver = user as any;

    return (
      <ScrollView 
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Animated.View style={animatedStyle}>
          <LinearGradient
            colors={['#6a1b9a', '#6a1b9a']}
            style={styles.header}
          >
            <View style={styles.driverHeader}>
              <View>
                <Text style={styles.headerTitle}>Driver Dashboard</Text>
                <Text style={styles.headerSubtitle}>Hello, {user.name}</Text>
              </View>
              
              <TouchableOpacity
                style={[
                  styles.statusButton,
                  { backgroundColor: driverStatus?.isOnline ? '#ef4444' : '#10b981' }
                ]}
                onPress={() => { console.log('Driver toggle button pressed'); toggleOnlineStatus(); }}
              >
                <Power color="white" size={20} />
                <Text style={styles.statusButtonText}>
                  {driverStatus?.isOnline ? 'Go Offline' : 'Go Online'}
                </Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.statusBadge}>
              <View style={[
                styles.statusIndicator, 
                { backgroundColor: driverStatus?.isOnline ? '#10b981' : '#ef4444' }
              ]} />
              <Text style={styles.statusText}>
                {driverStatus?.isOnline ? 'Online' : 'Offline'}
              </Text>
            </View>
          </LinearGradient>

          <View style={styles.quickActions}>
            <TouchableOpacity 
              style={styles.quickAction}
              onPress={() => {
                console.log('🔧 Add Fuel button pressed');
                setShowFuelModal(true);
              }}
            >
              <Fuel color="#ea580c" size={24} />
              <Text style={styles.quickActionText}>Add Fuel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.quickAction}>
              <Gauge color="#2563eb" size={24} />
              <Text style={styles.quickActionText}>
                {driverStatus?.currentKmReading || 0} km
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.quickAction}
              onPress={() => setShowLeaveModal(true)}
            >
              <Calendar color="#a855f7" size={24} />
              <Text style={styles.quickActionText}>Leave</Text>
            </TouchableOpacity>
          </View>

          {activeRide ? (
            <View style={styles.activeRideCard}>
              <Text style={styles.cardTitle}>Active Ride</Text>
              <View style={styles.rideInfo}>
                <View style={styles.locationInfo}>
                  <MapPin color="#059669" size={16} />
                  <Text style={styles.locationText}>
                    {activeRide.pickupLocation.address}
                  </Text>
                </View>
                <View style={styles.locationInfo}>
                  <Navigation color="#ea580c" size={16} />
                  <Text style={styles.locationText}>
                    {activeRide.dropoffLocation.address}
                  </Text>
                </View>
              </View>
              
              <View style={styles.rideActions}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.startButton]}
                  onPress={handleStartRide}
                >
                  <Text style={styles.actionButtonText}>Start Ride</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.actionButton, styles.primaryButton]}
                  onPress={handleCompleteRide}
                >
                  <Text style={styles.actionButtonText}>Complete Ride</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.callButton}>
                  <Phone color="white" size={20} />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.noRideCard}>
              <Car color="#6b7280" size={48} />
              <Text style={styles.noRideTitle}>No Active Rides</Text>
              <Text style={styles.noRideText}>
                {driverStatus?.isOnline 
                  ? "You're available for new ride requests" 
                  : "Go online to receive ride requests"
                }
              </Text>
            </View>
          )}

          <View style={styles.driverStats}>
            <View style={styles.statItem}>
              <Car color="#2563eb" size={20} />
              <Text style={styles.statNumber}>{driver.totalRides}</Text>
              <Text style={styles.statText}>Total Rides</Text>
            </View>
            
            <View style={styles.statItem}>
              <Clock color="#059669" size={20} />
              <Text style={styles.statNumber}>8.5h</Text>
              <Text style={styles.statText}>Today</Text>
            </View>
          </View>

          {/* Leave Requests Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Leave Requests</Text>
              <TouchableOpacity 
                style={styles.addButton}
                onPress={() => setShowLeaveModal(true)}
              >
                <Plus color="white" size={16} />
                <Text style={styles.addButtonText}>New Request</Text>
              </TouchableOpacity>
            </View>
            
            {leaveRequests.length > 0 ? (
              <View style={styles.leaveRequestsList}>
                {leaveRequests.map((request) => (
                  <View key={request.id} style={styles.leaveRequestItem}>
                    <View style={styles.leaveRequestHeader}>
                      <Text style={styles.leaveRequestDates}>
                        {request.startDate.toLocaleDateString()} - {request.endDate.toLocaleDateString()}
                      </Text>
                      <View style={[
                        styles.statusBadge,
                        { backgroundColor: 
                          request.status === 'approved' ? '#10b981' : 
                          request.status === 'rejected' ? '#ef4444' : '#f59e0b'
                        }
                      ]}>
                        <Text style={styles.statusText}>
                          {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.leaveRequestReason}>{request.reason}</Text>
                    <Text style={styles.leaveRequestDate}>
                      Requested: {request.requestedAt.toLocaleDateString()}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Calendar color="#6b7280" size={32} />
                <Text style={styles.emptyStateText}>No leave requests yet</Text>
                <Text style={styles.emptyStateSubtext}>Tap "New Request" to submit your first leave request</Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* Kilometer Modal */}
        <Modal
          visible={showKmModal}
          transparent
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Enter Kilometer Reading</Text>
                <TouchableOpacity onPress={() => setShowKmModal(false)}>
                  <X color="#6b7280" size={24} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={styles.modalInput}
                placeholder="Current kilometer reading"
                value={kmReading}
                onChangeText={setKmReading}
                keyboardType="numeric"
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setShowKmModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={handleKmSubmit}
                >
                  <Text style={styles.confirmButtonText}>Submit</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Fuel Modal */}
        <Modal
          visible={showFuelModal}
          transparent
          animationType="slide"
          onShow={() => console.log('🔧 Fuel modal shown')}
          onRequestClose={() => {
            console.log('🔧 Fuel modal closing');
            setShowFuelModal(false);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add Fuel Entry</Text>
                <TouchableOpacity onPress={() => setShowFuelModal(false)}>
                  <X color="#6b7280" size={24} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={styles.modalInput}
                placeholder="Fuel amount (liters)"
                value={fuelAmount}
                onChangeText={setFuelAmount}
                keyboardType="numeric"
                placeholderTextColor="#6b7280"
              />
              
              <TextInput
                style={styles.modalInput}
                placeholder="Cost (₹)"
                value={fuelCost}
                onChangeText={setFuelCost}
                keyboardType="numeric"
                placeholderTextColor="#6b7280"
              />
              
              <TextInput
                style={styles.modalInput}
                placeholder="Location"
                value={fuelLocation}
                onChangeText={setFuelLocation}
                placeholderTextColor="#6b7280"
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setShowFuelModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={handleFuelSubmit}
                >
                  <Text style={styles.confirmButtonText}>Add Entry</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Leave Request Modal */}
        <Modal
          visible={showLeaveModal}
          transparent
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Submit Leave Request</Text>
                <TouchableOpacity onPress={() => setShowLeaveModal(false)}>
                  <X color="#6b7280" size={24} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={[styles.modalInput, { backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500' }]}
                placeholder="Start Date (DD-MM-YYYY)"
                value={leaveStartDate || ''}
                onChangeText={handleLeaveModalDateChange(setLeaveStartDate)}
                placeholderTextColor="#4e4e4e"
                maxLength={10}
                keyboardType="number-pad"
                selectionColor="#4e4e4e"
              />
              
              <TextInput
                style={[styles.modalInput, { backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500' }]}
                placeholder="End Date (DD-MM-YYYY)"
                value={leaveEndDate || ''}
                onChangeText={handleLeaveModalDateChange(setLeaveEndDate)}
                placeholderTextColor="#4e4e4e"
                maxLength={10}
                keyboardType="number-pad"
                selectionColor="#4e4e4e"
              />
              
              <TextInput
                style={[styles.modalInput, { height: 80, textAlignVertical: 'top', backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500' }]}
                placeholder="Reason for leave"
                value={leaveReason}
                onChangeText={setLeaveReason}
                multiline
                placeholderTextColor="#4e4e4e"
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setShowLeaveModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={handleLeaveSubmit}
                >
                  <Text style={styles.confirmButtonText}>Submit Request</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    );
  }

  // Passenger Dashboard (simplified)
  return (
    <ScrollView 
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Animated.View style={animatedStyle}>
        <LinearGradient
          colors={['#6a1b9a', '#6a1b9a']}
          style={styles.header}
        >
          <View style={styles.passengerHeader}>
            <Text style={styles.headerTitle}>Request a Ride</Text>
            <Text style={styles.headerSubtitle}>Where are you going, {user.name}?</Text>
          </View>
        </LinearGradient>

        {activeRide ? (
          <View style={styles.activeRideCard}>
            <Text style={styles.cardTitle}>Your Ride</Text>
            <View style={styles.rideStatus}>
              <View style={[styles.statusIndicator, { backgroundColor: '#10b981' }]} />
              <Text style={styles.rideStatusText}>
                {activeRide.status === 'in_progress' ? 'In Progress' : 'Finding Driver...'}
              </Text>
            </View>
            
            <View style={styles.rideInfo}>
              <View style={styles.locationInfo}>
                <MapPin color="#a855f7" size={16} />
                <Text style={styles.locationText}>
                  {activeRide.pickupLocation.address}
                </Text>
              </View>
              <View style={styles.locationInfo}>
                <Navigation color="#ea580c" size={16} />
                <Text style={styles.locationText}>
                  {activeRide.dropoffLocation.address}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.trackButton}>
              <MapPin color="white" size={20} />
              <Text style={styles.trackButtonText}>Track Driver</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.requestRideCard}>
            <TouchableOpacity style={styles.requestButton}>
              <Car color="white" size={24} />
              <Text style={styles.requestButtonText}>Request Ride</Text>
            </TouchableOpacity>
            
            <Text style={styles.requestHint}>
              Tap to set pickup and destination
            </Text>
          </View>
        )}

        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction}>
            <MapPin color="#2563eb" size={20} />
            <Text style={styles.quickActionText}>Home</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickAction}>
            <Car color="#059669" size={20} />
            <Text style={styles.quickActionText}>Work</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickAction}>
            <Clock color="#ea580c" size={20} />
            <Text style={styles.quickActionText}>Recent</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    padding: 24,
    paddingTop: 60,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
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
  driverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  statusButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  quickActions: {
    flexDirection: 'row',
    margin: 16,
    gap: 12,
  },
  quickAction: {
    flex: 1,
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionText: {
    fontSize: 12,
    color: '#374151',
    marginTop: 8,
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
    marginTop: 8,
  },
  activityList: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  activityText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: '#374151',
  },
  activityTime: {
    fontSize: 12,
    color: '#9ca3af',
  },
  activeRideCard: {
    margin: 16,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  rideInfo: {
    marginBottom: 16,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationText: {
    marginLeft: 12,
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  rideActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
  },
  primaryButton: {
    backgroundColor: '#6a1b9a',
  },
  startButton: {
    backgroundColor: '#2563eb',
  },

  callButton: {
    backgroundColor: '#2563eb',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noRideCard: {
    margin: 16,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  noRideTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
  },
  noRideText: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  driverStats: {
    flexDirection: 'row',
    margin: 16,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  rideStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  rideStatusText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#059669',
  },
  trackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#a855f7',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  trackButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  requestRideCard: {
    margin: 16,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#a855f7',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 12,
  },
  requestButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  requestHint: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#ffffff',
    color: '#1f2937',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f3f4f6',
  },
  confirmButton: {
    backgroundColor: '#059669',
  },
  cancelButtonText: {
    color: '#6b7280',
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Leave Request Styles
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#059669',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  leaveRequestsList: {
    gap: 12,
  },
  leaveRequestItem: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#f9fafb',
  },
  leaveRequestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leaveRequestDates: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  leaveRequestReason: {
    fontSize: 14,
    color: '#374151',
    marginBottom: 8,
  },
  leaveRequestDate: {
    fontSize: 12,
    color: '#6b7280',
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
    marginTop: 12,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  // Admin Leave Management Styles
  pendingCount: {
    fontSize: 14,
    color: '#f59e0b',
    fontWeight: '600',
  },
  driverName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  adminActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  approveButton: {
    backgroundColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
  },
  userManagementActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
  },
  createDriverButton: {
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createPassengerButton: {
    backgroundColor: '#2563eb',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createVehicleButton: {
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passengerHeader: {
    alignItems: 'center',
  },
  logo: {
    width: 60,
    height: 60,
    marginBottom: 12,
  },
  modalCard: {
    borderRadius: 20,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    padding: 20,
    minHeight: 500,
    maxHeight: '90%',
  },
  modalScrollContent: {
    flex: 1,
    paddingBottom: 16,
    maxHeight: 400,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  closeButton: {
    marginLeft: 'auto',
    padding: 4,
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputIcon: {
    marginRight: 16,
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalInputOutlined: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  cancelButtonFull: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 14,
  },
  confirmButtonFull: {
    flex: 1,
    backgroundColor: '#10b981',
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 14,
  },
  userManagementActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 8,
    gap: 12,
    paddingHorizontal: 4,
  },
  managementButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    minWidth: 0,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
    flexGrow: 1,
  },
  buttonTextContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButton: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButtonText: {
    color: '#6b7280',
    fontSize: 14,
    fontWeight: '500',
  },
});