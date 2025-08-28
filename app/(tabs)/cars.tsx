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
import { buildApiUrl, getAuthHeaders } from '@/config/api';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  withSpring
} from 'react-native-reanimated';
import { 
  Car, 
  User, 
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  Calendar,
  MapPin,
  Gauge,
  Palette,
  FileText,
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react-native';

interface CarData {
  id: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  license_plate: string;
  vehicle_color: string;
  license_number: string;
  license_expiry: string;
  created_at?: string;
  updated_at?: string;
}

export default function CarsScreen() {
  const { user, token } = useAuth();
  const [cars, setCars] = useState<CarData[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddCarModal, setShowAddCarModal] = useState(false);
  const [showEditCarModal, setShowEditCarModal] = useState(false);
  const [selectedCar, setSelectedCar] = useState<CarData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [creatingVehicle, setCreatingVehicle] = useState(false);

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

  // Fetch all vehicles (vehicle information only)
  const fetchCars = useCallback(async () => {
    if (user?.role === 'admin') {
      setLoading(true);
      try {
        console.log('Fetching vehicles data...');
        const response = await fetch(buildApiUrl('/debug/vehicles'), {
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        if (response.ok) {
          const vehiclesData = await response.json();
          console.log('Vehicles data received:', vehiclesData);
          
          // Extract vehicles from the debug response format
          const vehiclesList = vehiclesData.status === 'success' ? (vehiclesData.vehicles || []) : [];
          setCars(Array.isArray(vehiclesList) ? vehiclesList : []);
          setLastUpdated(new Date());
        } else {
          console.error('Failed to fetch vehicles:', response.status);
          setCars([]);
        }
      } catch (error) {
        console.error('❌ Error fetching vehicles:', error);
        setCars([]);
      } finally {
        setLoading(false);
      }
    }
  }, [user?.role]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (!loading && !refreshing) {
        console.log('Auto-refreshing cars...');
        fetchCars();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [loading, refreshing, fetchCars]);

  // Manual refresh function
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchCars();
    setRefreshing(false);
  }, [fetchCars]);

  useEffect(() => {
    fetchCars();
  }, [fetchCars]);

  const filteredCars = cars.filter(car => {
    return (
      car.vehicle_make.toLowerCase().includes(searchQuery.toLowerCase()) ||
      car.vehicle_model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      car.license_plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
      car.license_number.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const isLicenseExpired = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    return expiry < today;
  };

  const getLicenseStatusColor = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) return '#ef4444'; // Red - expired
    if (daysUntilExpiry <= 30) return '#f59e0b'; // Orange - expiring soon
    return '#10b981'; // Green - valid
  };

  const getLicenseStatusText = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) return 'Expired';
    if (daysUntilExpiry <= 30) return 'Expiring Soon';
    return 'Valid';
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Not available';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Invalid date';
      }
      return date.toLocaleDateString() + ', ' + date.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      });
    } catch (error) {
      return 'Date error';
    }
  };

  const handleDeleteCar = async (carId: string) => {
    if (!carId) {
      Alert.alert('Error', 'Invalid car ID');
      return;
    }
    Alert.alert(
      'Delete Car',
      'Are you sure you want to delete this car? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(buildApiUrl(`/drivers/${carId}`), {
                method: 'DELETE',
                headers: getAuthHeaders(token)
              });
              
              if (response.ok) {
                Alert.alert('Success', 'Car deleted successfully');
                fetchCars(); // Refresh the list
              } else {
                const errorData = await response.json();
                Alert.alert('Error', errorData.detail || 'Failed to delete car');
              }
            } catch (error) {
              console.error('Error deleting car:', error);
              Alert.alert('Error', 'Failed to delete car');
            }
          }
        }
      ]
    );
  };

  const handleCreateVehicle = async () => {
    if (!vehicleMake || !vehicleModel || !vehicleYear || !licensePlate || !vehicleColor || !licenseNumber || !licenseExpiry) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    setCreatingVehicle(true);
    try {
      const response = await fetch(buildApiUrl('/vehicles'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` }),
        },
        body: JSON.stringify({
          vehicle_make: vehicleMake,
          vehicle_model: vehicleModel,
          vehicle_year: vehicleYear,
          license_plate: licensePlate,
          vehicle_color: vehicleColor,
          license_number: licenseNumber,
          license_expiry: licenseExpiry
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.status === 'success') {
          Alert.alert('Success', 'Vehicle created successfully!');
          setShowAddCarModal(false);
          setVehicleMake(''); setVehicleModel(''); setVehicleYear(''); setLicensePlate(''); setVehicleColor(''); setLicenseNumber(''); setLicenseExpiry('');
          fetchCars();
        } else {
          Alert.alert('Error', result.message || 'Failed to create vehicle');
        }
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Failed to create vehicle');
      }
    } catch (error) {
      console.error('❌ Error creating vehicle:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setCreatingVehicle(false);
    }
  };

  if (user?.role !== 'admin') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>Access Denied</Text>
        <Text style={styles.unauthorizedSubtext}>Only administrators can access this page</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6a1b9a', '#6a1b9a']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Vehicle Management</Text>
          <Text style={styles.headerSubtitle}>Manage all registered vehicles</Text>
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
              <Search size={20} color="#6b7280" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search vehicles..."
                placeholderTextColor="#9ca3af"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            
            <TouchableOpacity style={styles.filterButton}>
              <Filter size={20} color="#6b7280" />
            </TouchableOpacity>
          </View>



          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Car size={24} color="#6a1b9a" />
              <Text style={styles.statNumber}>{cars.length}</Text>
              <Text style={styles.statLabel}>Total Vehicles</Text>
            </View>
            <View style={styles.statCard}>
              <CheckCircle size={24} color="#10b981" />
              <Text style={styles.statNumber}>
                {cars.filter(c => !isLicenseExpired(c.license_expiry)).length}
              </Text>
              <Text style={styles.statLabel}>Valid License</Text>
            </View>
            <View style={styles.statCard}>
              <AlertCircle size={24} color="#ef4444" />
              <Text style={styles.statNumber}>
                {cars.filter(c => isLicenseExpired(c.license_expiry)).length}
              </Text>
              <Text style={styles.statLabel}>Expired License</Text>
            </View>
          </View>

          {/* Last Updated Indicator */}
          {lastUpdated && (
            <View style={styles.lastUpdatedContainer}>
              <Clock size={14} color="#6b7280" />
              <Text style={styles.lastUpdatedText}>
                Last updated: {lastUpdated.toLocaleTimeString()}
              </Text>
            </View>
          )}

          {/* Cars List */}
          <View style={styles.carsListContainer}>
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#FFFFFF" />
                <Text style={styles.loadingText}>Loading vehicles...</Text>
              </View>
            ) : refreshing ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#6a1b9a" />
                <Text style={styles.loadingText}>Refreshing...</Text>
              </View>
            ) : filteredCars.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Car size={48} color="#6b7280" />
                <Text style={styles.emptyText}>No vehicles found</Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery ? 'Try adjusting your search or filters' : 'Vehicles will appear here when drivers are registered'}
                </Text>
              </View>
            ) : (
              filteredCars.map((car) => (
                <View key={car.id} style={styles.carCard}>
                  <View style={styles.carHeader}>
                    <View style={styles.carInfo}>
                      <Text style={styles.carTitle}>
                        {car.vehicle_make} {car.vehicle_model} ({car.vehicle_year})
                      </Text>
                      <View style={styles.carStatusContainer}>
                        <View style={[
                          styles.statusBadge,
                          { backgroundColor: getLicenseStatusColor(car.license_expiry) + '20' }
                        ]}>
                          <Text style={[
                            styles.statusText,
                            { color: getLicenseStatusColor(car.license_expiry) }
                          ]}>
                            {getLicenseStatusText(car.license_expiry)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.carDetails}>
                    <View style={styles.detailRow}>
                      <Car size={16} color="#FFFFFF" />
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>License Plate: </Text>
                        {car.license_plate}
                      </Text>
                    </View>
                    
                    <View style={styles.detailRow}>
                      <Palette size={16} color="#FFFFFF" />
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>Color: </Text>
                        {car.vehicle_color}
                      </Text>
                    </View>
                    
                    <View style={styles.detailRow}>
                      <FileText size={16} color="#FFFFFF" />
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>License Number: </Text>
                        {car.license_number}
                      </Text>
                    </View>
                    
                    <View style={styles.detailRow}>
                      <Calendar size={16} color="#FFFFFF" />
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>License Expiry: </Text>
                        {formatDate(car.license_expiry)}
                      </Text>
                    </View>
                    
                    {car.created_at && (
                      <View style={styles.detailRow}>
                        <Clock size={16} color="#FFFFFF" />
                        <Text style={styles.detailText}>
                          <Text style={styles.detailLabel}>Created: </Text>
                          {formatDate(car.created_at)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.actionButtonsContainer}>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => {
                        setSelectedCar(car);
                        setShowEditCarModal(true);
                      }}
                    >
                      <Edit size={16} color="#FFFFFF" />
                      <Text style={styles.editButtonText}>Edit</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => handleDeleteCar(car.id)}
                    >
                      <Trash2 size={16} color="#FFFFFF" />
                      <Text style={styles.deleteButtonText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </Animated.View>
      </ScrollView>

      {/* Add Car Modal */}
      <Modal
        visible={showAddCarModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddCarModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Vehicle</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowAddCarModal(false)}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            <TextInput style={styles.input} placeholder="Vehicle Make" value={vehicleMake} onChangeText={setVehicleMake} placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="Vehicle Model" value={vehicleModel} onChangeText={setVehicleModel} placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="Vehicle Year (e.g. 2020)" value={vehicleYear} onChangeText={setVehicleYear} keyboardType="numeric" placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="License Plate" value={licensePlate} onChangeText={setLicensePlate} placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="Vehicle Color" value={vehicleColor} onChangeText={setVehicleColor} placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="License Number" value={licenseNumber} onChangeText={setLicenseNumber} placeholderTextColor="#6b7280" />
            <TextInput style={styles.input} placeholder="License Expiry (DD-MM-YYYY)" value={licenseExpiry} onChangeText={setLicenseExpiry} placeholderTextColor="#6b7280" />
            <TouchableOpacity style={styles.modalButton} onPress={handleCreateVehicle} disabled={creatingVehicle}>
              <Text style={styles.modalButtonText}>{creatingVehicle ? 'Creating...' : 'Create Vehicle'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Car Modal */}
      <Modal
        visible={showEditCarModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEditCarModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Vehicle</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowEditCarModal(false)}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            
            <Text style={styles.modalSubtitle}>
              Vehicle editing is handled through driver profile updates. Please use the Users page to edit driver and vehicle details.
            </Text>
            
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setShowEditCarModal(false)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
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
  unauthorizedSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 8,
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
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  animatedContent: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#374151',
  },
  filterButton: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#6a1b9a',
    marginTop: 6,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
    textAlign: 'center',
  },
  lastUpdatedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  carsListContainer: {
    flex: 1,
    paddingBottom: 20,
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
    color: '#374151',
    marginTop: 15,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 5,
    paddingHorizontal: 20,
  },
  carCard: {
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
  carHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  carInfo: {
    flex: 1,
  },
  carTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  carStatusContainer: {
    flexDirection: 'row',
    gap: 8,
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
  carDetails: {
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  detailLabel: {
    fontWeight: '600',
    color: '#6b7280',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3b82f6',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    gap: 5,
  },
  editButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    gap: 5,
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    margin: 20,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    color: '#6b7280',
    fontWeight: 'bold',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: '#6a1b9a',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    backgroundColor: '#f9fafb',
    fontSize: 16,
    color: '#374151',
  },
}); 