import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Modal,
  TextInput
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useDriver } from '@/contexts/DriverContext';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming 
} from 'react-native-reanimated';
import { User, Mail, Phone, Car, Star, Settings, Bell, Shield, LogOut, CreditCard as Edit, Calendar, Fuel, Gauge, FileText, X, Plus } from 'lucide-react-native';
import { buildApiUrl, getAuthHeaders } from '@/config/api';

export default function ProfileScreen() {
  const { user, logout, token } = useAuth();
  const { 
    kmEntries, 
    fuelEntries, 
    leaveRequests, 
    submitLeaveRequest,
    driverStatus,
    setFuelEntries,
    fetchDriverData // <-- use this
  } = useDriver();
  const router = useRouter();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const fadeAnim = useSharedValue(0);

  React.useEffect(() => {
    fadeAnim.value = withTiming(1, { duration: 600 });
  }, []);

  // Fetch latest fuel entries on mount (for drivers)
  React.useEffect(() => {
    if (user?.role === 'driver') {
      fetchDriverData();
    }
  }, [user, fetchDriverData]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.value,
  }));

  if (!user) return null;

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/auth');
          }
        }
      ]
    );
  };

  const handleLeaveSubmit = async () => {
    if (!leaveStartDate || !leaveEndDate || !leaveReason) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    await submitLeaveRequest(
      new Date(leaveStartDate),
      new Date(leaveEndDate),
      leaveReason
    );

    setLeaveStartDate('');
    setLeaveEndDate('');
    setLeaveReason('');
    setShowLeaveModal(false);
    Alert.alert('Success', 'Leave request submitted');
  };

  const getGradientColors = () => {
    switch (user.role) {
      case 'admin':
        return ['#ef4444', '#dc2626'];
      case 'driver':
        return ['#059669', '#047857'];
      case 'passenger':
        return ['#a855f7', '#9333ea'];
      default:
        return ['#2563eb', '#1d4ed8'];
    }
  };

  const renderDriverProfile = () => {
    const driver = user as any;
    console.log('Driver object:', driver);
    
    // Support both driver.vehicleInfo and flat fields
    const vehicle = driver.vehicleInfo || driver;
    return (
      <>
        <View style={styles.vehicleSection}>
          <Text style={styles.sectionTitle}>Vehicle Information</Text>
          <View style={styles.vehicleCard}>
            <Car color="#059669" size={24} />
            <View style={styles.vehicleInfo}>
              <Text style={styles.vehicleName}>
                {vehicle.year || vehicle.vehicle_year || 'N/A'} {vehicle.make || vehicle.vehicle_make || ''} {vehicle.model || vehicle.vehicle_model || ''}
              </Text>
              <Text style={styles.vehicleDetails}>
                {(vehicle.color || vehicle.vehicle_color || 'N/A')} • {(vehicle.licensePlate || vehicle.license_plate || 'N/A')}
              </Text>
            </View>
            <TouchableOpacity style={styles.editButton}>
              <Edit color="#6b7280" size={16} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Driver Stats</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Star color="#fbbf24" size={20} />
              <Text style={styles.statValue}>{driver.rating !== undefined && driver.rating !== null && driver.rating !== '' ? driver.rating : 'N/A'}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            
            <View style={styles.statItem}>
              <Car color="#2563eb" size={20} />
              <Text style={styles.statValue}>{driver.totalRides !== undefined && driver.totalRides !== null && driver.totalRides !== '' ? driver.totalRides : 'N/A'}</Text>
              <Text style={styles.statLabel}>Total Rides</Text>
            </View>
            
            <View style={styles.statItem}>
              <Gauge color="#059669" size={20} />
              <Text style={styles.statValue}>{driverStatus?.currentKmReading !== undefined && driverStatus?.currentKmReading !== null && driverStatus?.currentKmReading !== '' ? driverStatus.currentKmReading : 'N/A'}</Text>
              <Text style={styles.statLabel}>Current KM</Text>
            </View>
          </View>
        </View>

        <View style={styles.driverDataSection}>
          <Text style={styles.sectionTitle}>Driver Records</Text>
          
          <View style={styles.recordCard}>
            <View style={styles.recordHeader}>
              <Gauge color="#2563eb" size={20} />
              <Text style={styles.recordTitle}>Kilometer Entries</Text>
              <Text style={styles.recordCount}>{kmEntries.length}</Text>
            </View>
            <Text style={styles.recordSubtitle}>
              Last entry: {
                kmEntries[0]?.date
                  ? (typeof kmEntries[0].date === 'string'
                      ? new Date(kmEntries[0].date)
                      : kmEntries[0].date
                    ).toLocaleDateString()
                  : 'No entries'
              }
            </Text>
          </View>

          <View style={styles.recordCard}>
            <View style={styles.recordHeader}>
              <Fuel color="#ea580c" size={20} />
              <Text style={styles.recordTitle}>Fuel Entries</Text>
              <Text style={styles.recordCount}>{fuelEntries.length}</Text>
            </View>
            <Text style={styles.recordSubtitle}>
              Total spent: ₹{fuelEntries.reduce((sum, entry) => sum + entry.cost, 0).toFixed(2)}
            </Text>
            {/* Show recent fuel entries */}
            {fuelEntries.length > 0 && (
              <View style={{ marginTop: 8 }}>
                {fuelEntries
                  .slice()
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .slice(0, 3)
                  .map((entry, idx) => (
                    <View key={entry.id || (entry as any)._id || idx} style={{ marginBottom: 6 }}>
                      <Text style={{ fontSize: 13 }}>
                        {new Date(entry.date).toLocaleDateString()} - {entry.amount}L @ ₹{entry.cost} ({entry.location})
                      </Text>
                    </View>
                  ))}
              </View>
            )}
          </View>

          <TouchableOpacity 
            style={styles.recordCard}
            onPress={() => setShowLeaveModal(true)}
          >
            <View style={styles.recordHeader}>
              <Calendar color="#a855f7" size={20} />
              <Text style={styles.recordTitle}>Leave Requests</Text>
              <Plus color="#6b7280" size={20} />
            </View>
            <Text style={styles.recordSubtitle}>
              {leaveRequests.filter(req => req.status === 'pending').length} pending requests
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderPassengerProfile = () => {
    const passenger = user as any;
    
    return (
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Passenger Status</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Star color="#fbbf24" size={20} />
            <Text style={styles.statValue}>{passenger.rating !== undefined && passenger.rating !== null ? passenger.rating : 'N/A'}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          
          <View style={styles.statItem}>
            <Car color="#a855f7" size={20} />
            <Text style={styles.statValue}>{passenger.totalRides !== undefined && passenger.totalRides !== null ? passenger.totalRides : 'N/A'}</Text>
            <Text style={styles.statLabel}>Total Rides</Text>
          </View>
        </View>
      </View>
    );
  };

  // Handler for auto-inserting dashes in DD-MM-YYYY format (ensure always string)
  const handleLeaveDateChange = (setter) => (text) => {
    let cleaned = (text || '').replace(/[^\d]/g, '').slice(0, 8);
    let formatted = '';
    if (cleaned.length > 0) formatted += cleaned.substring(0, 2);
    if (cleaned.length > 2) formatted += '-' + cleaned.substring(2, 4);
    if (cleaned.length > 4) formatted += '-' + cleaned.substring(4, 8);
    setter(formatted);
  };

  return (
    <ScrollView style={styles.container}>
      <Animated.View style={animatedStyle}>
        <LinearGradient
          colors={['#6a1b9a', '#6a1b9a']}
          style={styles.header}
        >
          <View style={styles.profileInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user.name.split(' ').map(n => n[0]).join('')}
              </Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userRole}>
                {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.content}>
          <View style={styles.contactSection}>
            <Text style={styles.sectionTitle}>Contact Information</Text>
            
            <View style={styles.contactItem}>
              <Mail color="#6b7280" size={20} />
              <Text style={styles.contactText}>{user.email}</Text>
            </View>
            
            <View style={styles.contactItem}>
              <Phone color="#6b7280" size={20} />
              <Text style={styles.contactText}>{user.phone}</Text>
            </View>
            
            <View style={styles.contactItem}>
              <Calendar color="#6b7280" size={20} />
              <Text style={styles.contactText}>
                Member since {
                  user.createdAt
                    ? (typeof user.createdAt === 'string'
                        ? new Date(user.createdAt)
                        : user.createdAt
                      ).toLocaleDateString()
                    : 'N/A'
                }
              </Text>
            </View>
          </View>

          {user.role === 'driver' && renderDriverProfile()}
          {user.role === 'passenger' && renderPassengerProfile()}

          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Settings</Text>
            
            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Bell color="#6b7280" size={20} />
                <Text style={styles.settingText}>Notifications</Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: '#d1d5db', true: '#6a1b9a' }}
                thumbColor={notificationsEnabled ? '#ffffff' : '#f9fafb'}
              />
            </View>
          </View>

          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={handleLogout}
          >
            <LogOut color="#ef4444" size={20} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Leave Request Modal */}
        <Modal
          visible={showLeaveModal}
          transparent
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Request Leave</Text>
                <TouchableOpacity onPress={() => setShowLeaveModal(false)}>
                  <X color="#6b7280" size={24} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={[styles.modalInput, { backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500' }]}
                placeholder="Start Date (DD-MM-YYYY)"
                value={leaveStartDate || ''}
                onChangeText={handleLeaveDateChange(setLeaveStartDate)}
                placeholderTextColor="#4e4e4e"
                maxLength={10}
                keyboardType="number-pad"
                selectionColor="#4e4e4e"
              />
              
              <TextInput
                style={[styles.modalInput, { backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500' }]}
                placeholder="End Date (DD-MM-YYYY)"
                value={leaveEndDate || ''}
                onChangeText={handleLeaveDateChange(setLeaveEndDate)}
                placeholderTextColor="#4e4e4e"
                maxLength={10}
                keyboardType="number-pad"
                selectionColor="#4e4e4e"
              />
              
              <TextInput
                style={[
                  styles.modalInput,
                  styles.textArea,
                  { backgroundColor: '#fff', color: '#4e4e4e', fontSize: 16, fontWeight: '500', textAlignVertical: 'top' }
                ]}
                placeholder="Reason for leave"
                value={leaveReason}
                onChangeText={setLeaveReason}
                multiline
                numberOfLines={4}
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
                  <Text style={styles.confirmButtonText}>Submit</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 24,
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 80,
    height: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  content: {
    padding: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  contactSection: {
    marginBottom: 32,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  contactText: {
    marginLeft: 16,
    fontSize: 16,
    color: '#374151',
  },
  vehicleSection: {
    marginBottom: 32,
  },
  vehicleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  vehicleInfo: {
    flex: 1,
    marginLeft: 16,
  },
  vehicleName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  vehicleDetails: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  editButton: {
    padding: 8,
  },
  statsSection: {
    marginBottom: 32,
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937', // black, matches Current KM
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  driverDataSection: {
    marginBottom: 32,
  },
  recordCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  recordTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 12,
  },
  recordCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
  },
  recordSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 32,
  },
  settingsSection: {
    marginBottom: 32,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingText: {
    marginLeft: 16,
    fontSize: 16,
    color: '#374151',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fca5a5',
    gap: 8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ef4444',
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
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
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
});