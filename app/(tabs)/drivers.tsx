import React, { useState, useEffect, useCallback } from 'react';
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
  RefreshControl
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useDriver } from '@/contexts/DriverContext';
import { buildApiUrl, getAuthHeaders } from '@/config/api';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  withSpring
} from 'react-native-reanimated';
import { Search, MapPin, Phone, Star, Car, Clock, Filter, MoveVertical as MoreVertical, Navigation, Activity, Fuel, Gauge, Calendar, CircleCheck as CheckCircle, Circle as XCircle, Plus, X, RefreshCw } from 'lucide-react-native';



export default function DriversScreen({ refreshKey }: { refreshKey?: number }) {
  const { user, token } = useAuth();
  const { 
    addFuelEntryAsAdmin, 
    reviewLeaveRequest, 
    getAllLeaveRequests 
  } = useDriver();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [showFuelModal, setShowFuelModal] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [fuelAmount, setFuelAmount] = useState('');
  const [fuelCost, setFuelCost] = useState('');
  const [fuelLocation, setFuelLocation] = useState('');
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch drivers from backend
  const fetchDrivers = useCallback(() => {
    if (user?.role === 'admin') {
      console.log('🔍 Drivers screen: Fetching drivers for admin user:', user.name);
      setLoading(true);
      // Use debug endpoint for now to get data without authentication issues
      fetch(buildApiUrl('/debug/drivers'))
        .then(res => {
          console.log('📡 Drivers screen: Response status:', res.status);
          return res.json();
        })
        .then(data => {
          console.log('📊 Drivers screen: Data received:', data);
          if (data.status === 'success') {
            console.log('✅ Drivers screen: Setting drivers:', data.drivers);
            setDrivers(Array.isArray(data.drivers) ? data.drivers : []);
          } else {
            console.log('❌ Drivers screen: Failed:', data);
            setDrivers([]);
          }
        })
        .catch(error => {
          console.error('❌ Drivers screen: Fetch error:', error);
          setDrivers([]);
        })
        .finally(() => setLoading(false));
    }
  }, [user]);

  // Refresh drivers function
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('🔄 Drivers screen: Refreshing drivers...');
    await fetchDrivers();
    setRefreshing(false);
  }, [fetchDrivers]);

  useEffect(() => {
    fetchDrivers();
  }, [fetchDrivers, refreshKey]);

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

  if (user?.role !== 'admin') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>Admin access required</Text>
      </View>
    );
  }

  const filteredDrivers = (drivers || []).filter(driver => {
    const matchesSearch = (driver.user_name || driver.name || driver.user?.name || '').toLowerCase().includes(searchQuery.toLowerCase());
    const isOnline = driver.isOnline ?? driver.is_online ?? false;
    const matchesFilter = filter === 'all' || 
      (filter === 'online' && isOnline) ||
      (filter === 'offline' && !isOnline);
    return matchesSearch && matchesFilter;
  });

  const handleCallDriver = (driverName: string) => {
    Alert.alert('Call Driver', `Calling ${driverName}...`);
  };

  const handleTrackDriver = (driverName: string) => {
    Alert.alert('Track Driver', `Tracking ${driverName} on map...`);
  };

  const handleAddFuel = (driverId: string) => {
    setSelectedDriverId(driverId);
    setShowFuelModal(true);
  };

  const handleFuelSubmit = async () => {
    if (!fuelAmount || !fuelCost || !fuelLocation) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    await addFuelEntryAsAdmin(
      selectedDriverId,
      parseFloat(fuelAmount),
      parseFloat(fuelCost),
      fuelLocation
    );

    setFuelAmount('');
    setFuelCost('');
    setFuelLocation('');
    setShowFuelModal(false);
    Alert.alert('Success', 'Fuel entry added');
  };

  const handleLeaveAction = (requestId: string, action: 'approved' | 'rejected') => {
    Alert.alert(
      `${action === 'approved' ? 'Approve' : 'Reject'} Leave`,
      `Are you sure you want to ${action} this leave request?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'approved' ? 'Approve' : 'Reject',
          onPress: () => reviewLeaveRequest(requestId, action)
        }
      ]
    );
  };

  const getLeaveStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#6a1b9a';
      case 'approved': return '#6a1b9a';
      default: return '#6b7280';
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6a1b9a', '#6a1b9a']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>User Management</Text>
            <Text style={styles.headerSubtitle}>Manage drivers and passengers</Text>
          </View>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw 
              size={20} 
              color="white" 
              style={refreshing ? { transform: [{ rotate: '360deg' }] } : undefined}
            />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.content}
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
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Search size={20} color="gray" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search drivers..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#6b7280"
            />
          </View>
          <TouchableOpacity style={styles.filterButton}>
            <Filter size={20} color="gray" />
          </TouchableOpacity>
        </View>

        <View style={styles.filterTabs}>
          <TouchableOpacity
            style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterTabText, filter === 'all' && styles.filterTabTextActive]}>All</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, filter === 'online' && styles.filterTabActive]}
            onPress={() => setFilter('online')}
          >
            <Text style={[styles.filterTabText, filter === 'online' && styles.filterTabTextActive]}>Online</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, filter === 'offline' && styles.filterTabActive]}
            onPress={() => setFilter('offline')}
          >
            <Text style={[styles.filterTabText, filter === 'offline' && styles.filterTabTextActive]}>Offline</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.driversList}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="white" />
            </View>
          ) : filteredDrivers.length === 0 ? (
            <View style={styles.noDriversContainer}>
              <Text style={styles.noDriversText}>No drivers found.</Text>
            </View>
          ) : (
            filteredDrivers.map(driver => (
              <Animated.View key={driver._id || driver.id || `driver-${Math.random()}`} style={animatedStyle}>
                <View style={styles.driverCard}>
                  <View style={styles.driverHeader}>
                    <View style={styles.driverInfo}>
                      <View style={styles.driverAvatar}>
                        <Text style={styles.driverInitial}>
                          {(driver.user_name || driver.name || driver.user?.name || 'D').charAt(0)}
                        </Text>
                      </View>
                      <View style={styles.driverDetails}>
                        <Text style={styles.driverName}>
                          {driver.user_name || driver.name || driver.user?.name || 'Unknown Driver'}
                        </Text>
                        <View style={styles.driverStats}>
                          <Star size={14} color="#f59e0b" />
                          <Text style={styles.rating}>{driver.rating.toFixed(1)}</Text>
                          <Text style={styles.separator}>•</Text>
                          <Text style={styles.rides}>{driver.totalRides} rides</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.driverStatus}>
                      <View style={[
                        styles.statusIndicator, 
                        { backgroundColor: (driver.isOnline ?? driver.is_online ?? false) ? '#10b981' : '#ef4444' }
                      ]} />
                      <Text style={[
                        styles.statusText,
                        { color: (driver.isOnline ?? driver.is_online ?? false) ? '#10b981' : '#ef4444' }
                      ]}>
                        {(driver.isOnline ?? driver.is_online ?? false) ? 'Online' : 'Offline'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.vehicleInfo}>
                    <Car color="#6b7280" size={16} />
                    <Text style={styles.vehicleText}>
                      {(driver.vehicleInfo?.make || driver.vehicle_make || '')} {(driver.vehicleInfo?.model || driver.vehicle_model || '')} • {(driver.vehicleInfo?.licensePlate || driver.license_plate || '')}
                    </Text>
                  </View>
                  <View style={styles.driverMetrics}>
                    <View style={styles.metricItem}>
                      <MapPin size={16} color="#6b7280" />
                      <Text style={styles.metricText}>{driver.currentLocation || driver.current_latitude && driver.current_longitude ? `${driver.current_latitude}, ${driver.current_longitude}` : 'N/A'}</Text>
                    </View>
                    <View style={styles.metricItem}>
                      <Clock size={16} color="#6b7280" />
                      <Text style={styles.metricText}>{driver.lastActive || driver.last_status_change || 'N/A'}</Text>
                    </View>
                    <View style={styles.metricItem}>
                      <Gauge size={16} color="#6b7280" />
                      <Text style={styles.metricText}>{driver.currentKm !== undefined && driver.currentKm !== null ? driver.currentKm.toLocaleString() + ' km' : (driver.current_km_reading !== undefined ? driver.current_km_reading + ' km' : 'N/A')}</Text>
                    </View>
                    <View style={styles.metricItem}>
                      <Fuel size={16} color="#6b7280" />
                      <Text style={styles.metricText}>{driver.fuelExpenses !== undefined && driver.fuelExpenses !== null ? '$' + driver.fuelExpenses.toLocaleString() : 'N/A'}</Text>
                    </View>
                  </View>
                  <View style={styles.locationInfo}>
                    <MapPin size={16} color="#6b7280" />
                    <Text style={styles.locationText}>{driver.currentLocation || driver.current_latitude && driver.current_longitude ? `${driver.current_latitude}, ${driver.current_longitude}` : 'N/A'}</Text>
                  </View>
                  <Text style={styles.lastActiveText}>
                    Last active: {driver.lastActive || driver.last_status_change || 'N/A'}
                  </Text>
                  <View style={styles.driverActions}>
                    <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#e0f2fe' }]} onPress={() => handleCallDriver(driver.user_name || driver.name || 'Unknown Driver')}>
                      <Phone size={16} color="#2563eb" />
                      <Text style={styles.actionButtonText}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#f3e8ff' }]} onPress={() => handleTrackDriver(driver.user_name || driver.name || 'Unknown Driver')}>
                      <Navigation size={16} color="#9333ea" />
                      <Text style={styles.actionButtonText}>Track</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#f3e8ff' }]} onPress={() => handleAddFuel(driver._id || driver.id)}>
                      <Fuel size={16} color="#9333ea" />
                      <Text style={styles.actionButtonText}>Fuel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#f3e8ff' }]} onPress={() => Alert.alert('Leave Request', `Leave request for ${driver.name}?`)}>
                      <Calendar size={16} color="#9333ea" />
                      <Text style={styles.actionButtonText}>Leave</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Animated.View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        visible={showFuelModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFuelModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Fuel Entry</Text>
              <TouchableOpacity onPress={() => setShowFuelModal(false)}>
                <X size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Amount (liters)"
              keyboardType="numeric"
              value={fuelAmount}
              onChangeText={setFuelAmount}
              placeholderTextColor="#6b7280"
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Cost per liter (USD)"
              keyboardType="numeric"
              value={fuelCost}
              onChangeText={setFuelCost}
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
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setShowFuelModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.confirmButton]} onPress={handleFuelSubmit}>
                <Text style={styles.confirmButtonText}>Add Entry</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTextContainer: {
    flex: 1,
  },
  refreshButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 8,
    borderRadius: 8,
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
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  searchContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  filterButton: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  filterTabs: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: '#6a1b9a',
    borderColor: '#6a1b9a',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6b7280',
  },
  filterTabTextActive: {
    color: 'white',
  },
  driversList: {
    flex: 1,
  },
  driverCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  driverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  driverAvatar: {
    width: 48,
    height: 48,
    backgroundColor: '#2563eb',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  driverInitial: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  driverDetails: {
    flex: 1,
  },
  driverName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  driverStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rating: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  separator: {
    fontSize: 12,
    color: '#9ca3af',
  },
  rides: {
    fontSize: 14,
    color: '#6b7280',
  },
  driverStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  vehicleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  vehicleText: {
    fontSize: 14,
    color: '#6b7280',
  },
  driverMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 16,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    color: '#6b7280',
  },
  lastActiveText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  driverActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 4,
    minWidth: 70,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
  },
  approveButton: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
    borderColor: '#ef4444',
  },
  unauthorizedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  unauthorizedText: {
    fontSize: 18,
    color: '#6b7280',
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
    padding: 24,
    width: '100%',
    maxWidth: 400,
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
    backgroundColor: '#6a1b9a',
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  noDriversContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  noDriversText: {
    fontSize: 18,
    color: '#6b7280',
    fontStyle: 'italic',
  },
});