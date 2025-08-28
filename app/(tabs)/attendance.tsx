import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  Clipboard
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
  Calendar, 
  Clock, 
  Download, 
  Filter, 
  Search, 
  User, 
  TrendingUp,
  FileText,
  RefreshCw,
  Plus
} from 'lucide-react-native';

interface AttendanceRecord {
  id: string;
  driver_id: string;
  driver_name: string;
  date: string;
  check_in_time?: string;
  check_out_time?: string;
  status: string;
  notes?: string;
}

export default function AttendanceScreen() {
  const { user, token } = useAuth();
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDriver, setSelectedDriver] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Date formatting functions
  const formatDateInput = (text: string) => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, '');
    
    // Limit to 8 digits (DDMMYYYY)
    const limited = cleaned.slice(0, 8);
    
    // Add dashes automatically
    if (limited.length >= 4) {
      return limited.slice(0, 2) + '-' + limited.slice(2, 4) + '-' + limited.slice(4);
    } else if (limited.length >= 2) {
      return limited.slice(0, 2) + '-' + limited.slice(2);
    }
    
    return limited;
  };

  const validateDate = (dateString: string) => {
    if (!dateString || dateString.length !== 10) return false;
    
    const [day, month, year] = dateString.split('-').map(Number);
    
    if (isNaN(day) || isNaN(month) || isNaN(year)) return false;
    
    // Basic validation
    if (day < 1 || day > 31) return false;
    if (month < 1 || month > 12) return false;
    if (year < 1900 || year > 2100) return false;
    
    return true;
  };

  // Convert DD-MM-YYYY to YYYY-MM-DD for backend
  const convertDateForBackend = (dateString: string) => {
    if (!dateString || dateString.length !== 10) return dateString;
    
    const [day, month, year] = dateString.split('-');
    return `${year}-${month}-${day}`;
  };

  // Debug: Log current user info
  useEffect(() => {
    console.log('Current user:', user);
    console.log('User role:', user?.role);
    console.log('Has token:', !!token);
  }, [user, token]);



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

  // Fetch attendance records
  const fetchAttendance = useCallback(async () => {
    if (user?.role === 'admin' && token) {
      setLoading(true);
      try {
        let url = buildApiUrl('/attendance?');
        const params = new URLSearchParams();
        
        if (selectedDriver) params.append('driver_id', selectedDriver);
        if (startDate) params.append('start_date', convertDateForBackend(startDate));
        if (endDate) params.append('end_date', convertDateForBackend(endDate));
        
        url += params.toString();
        
        const response = await fetch(url, {
          headers: getAuthHeaders(token)
        });
        
        if (response.ok) {
          const data = await response.json();
          
          // Handle both array format and object with attendance property
          if (Array.isArray(data)) {
            setAttendanceRecords(data);
          } else if (data.status === 'success' && Array.isArray(data.attendance)) {
            setAttendanceRecords(data.attendance);
          } else {
            setAttendanceRecords([]);
          }
        } else {
          setAttendanceRecords([]);
        }
      } catch (error) {
        console.error('Error fetching attendance:', error);
        setAttendanceRecords([]);
      } finally {
        setLoading(false);
      }
    }
  }, [user, token, selectedDriver, startDate, endDate]);



  useEffect(() => {
    if (user?.role === 'admin' && token) {
      fetchAttendance();
    }
  }, [fetchAttendance, user, token]);

  if (user?.role !== 'admin') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>Admin access required</Text>
      </View>
    );
  }

  const filteredRecords = attendanceRecords.filter(record => {
    const driverName = record.driver_name || 'Unknown';
    return driverName.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleExportExcel = async () => {
    if (!token) return;
    
    try {
      let url = buildApiUrl('/attendance/export?');
      const params = new URLSearchParams();
      
      if (selectedDriver) params.append('driver_id', selectedDriver);
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      
      url += params.toString();
      
      const response = await fetch(url, {
        headers: getAuthHeaders(token)
      });
      
      if (response.ok) {
        // For React Native, we'll show a success message
        // The file download will be handled by the browser if opened in a web view
        // or you can implement a native file download solution
        Alert.alert(
          'Export Successful', 
          'Attendance data has been prepared for export. In a production app, you would implement native file download functionality.',
          [
            { text: 'OK', style: 'default' },
            { 
              text: 'Open in Browser', 
              onPress: () => {
                // Open the export URL in the device's default browser
                Linking.openURL(url);
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', 'Failed to export attendance data');
      }
    } catch (error) {
      console.error('Error exporting attendance:', error);
      Alert.alert('Export Error', 'The export feature requires additional setup for React Native. For now, you can view the attendance data in the app.');
    }
  };

  const handleCopyAttendanceData = async () => {
    if (filteredRecords.length === 0) {
      Alert.alert('No Data', 'No attendance records to copy');
      return;
    }

    try {
      let csvData = 'Driver Name,Date,Start Time,End Time,Total Hours,Status\n';
      
      filteredRecords.forEach(record => {
        const driverName = record.driver?.name || record.driver?.user?.name || 'Unknown';
        const date = formatDate(record.date);
        const startTime = formatTime(record.start_time);
        const endTime = record.end_time ? formatTime(record.end_time) : 'Active';
        const totalHours = record.total_hours ? record.total_hours.toFixed(2) : 'N/A';
        const status = getStatusText(record.status);
        
        csvData += `${driverName},${date},${startTime},${endTime},${totalHours},${status}\n`;
      });
      
      await Clipboard.setString(csvData);
      Alert.alert('Success', 'Attendance data copied to clipboard! You can paste it into Excel or any spreadsheet application.');
    } catch (error) {
      console.error('Error copying attendance data:', error);
      Alert.alert('Error', 'Failed to copy attendance data to clipboard');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return date.toLocaleTimeString();
  };

  const getStatusColor = (status: string) => {
    return status === 'active' ? '#10B981' : '#6B7280';
  };

  const getStatusText = (status: string) => {
    return status === 'active' ? 'Active' : 'Completed';
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6a1b9a', '#6a1b9a']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Driver Attendance</Text>
          <Text style={styles.headerSubtitle}>Track driver online/offline sessions</Text>
        </View>
      </LinearGradient>

      <Animated.View style={[styles.content, animatedStyle]}>
        {/* Search and Filters */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Search size={20} color="#FFFFFF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by driver name..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          
                     <TouchableOpacity
             style={styles.filterButton}
             onPress={() => setShowFilters(!showFilters)}
           >
             <Plus size={20} color="#6a1b9a" />
           </TouchableOpacity>
           
                       <TouchableOpacity
              style={styles.refreshButton}
              onPress={fetchAttendance}
            >
              <RefreshCw size={20} color="#6a1b9a" />
            </TouchableOpacity>
          
          <View style={styles.exportButtons}>
            <TouchableOpacity
              style={styles.copyButton}
              onPress={handleCopyAttendanceData}
            >
              <FileText size={20} color="#FFFFFF" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.exportButton}
              onPress={handleExportExcel}
            >
              <Download size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Filters */}
        {showFilters && (
          <View style={styles.filtersContainer}>
            <View style={styles.filterRow}>
              <TextInput
                style={[
                  styles.filterInput,
                  startDate && !validateDate(startDate) && styles.invalidInput
                ]}
                placeholder="Start Date (DD-MM-YYYY)"
                placeholderTextColor="#9CA3AF"
                value={startDate}
                onChangeText={(text) => setStartDate(formatDateInput(text))}
                keyboardType="numeric"
                maxLength={10}
              />
              <TextInput
                style={[
                  styles.filterInput,
                  endDate && !validateDate(endDate) && styles.invalidInput
                ]}
                placeholder="End Date (DD-MM-YYYY)"
                placeholderTextColor="#9CA3AF"
                value={endDate}
                onChangeText={(text) => setEndDate(formatDateInput(text))}
                keyboardType="numeric"
                maxLength={10}
              />
            </View>
            <TouchableOpacity
              style={styles.applyFiltersButton}
              onPress={fetchAttendance}
            >
              <Text style={styles.applyFiltersText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Clock size={24} color="#FFFFFF" />
            <Text style={styles.statNumber}>{filteredRecords.length}</Text>
            <Text style={styles.statLabel}>Total Sessions</Text>
          </View>
          <View style={styles.statCard}>
            <TrendingUp size={24} color="#10B981" />
            <Text style={styles.statNumber}>
              {filteredRecords.filter(r => r.status === 'present').length}
            </Text>
            <Text style={styles.statLabel}>Present</Text>
          </View>
          <View style={styles.statCard}>
            <FileText size={24} color="#F59E0B" />
            <Text style={styles.statNumber}>
              {filteredRecords.filter(r => r.check_out_time).length}
            </Text>
            <Text style={styles.statLabel}>Checked Out</Text>
          </View>
        </View>

        {/* Attendance Records */}
        <ScrollView style={styles.recordsContainer} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading attendance records...</Text>
            </View>
                                ) : filteredRecords.length === 0 ? (
             <View style={styles.emptyContainer}>
               <FileText size={48} color="#9CA3AF" />
               <Text style={styles.emptyText}>No attendance records found</Text>
               <Text style={styles.emptySubtext}>Driver attendance will appear here when they go online/offline</Text>
             </View>
           ) : (
             filteredRecords.map((record, idx) => (
                <View key={record.id || idx} style={styles.recordCard}>
                  <View style={styles.recordHeader}>
                    <View style={styles.driverInfo}>
                      <User size={20} color="#6B7280" />
                      <Text style={styles.driverName}>
                        {record.driver_name || 'Unknown Driver'}
                      </Text>
                    </View>
                  <View style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(record.status) + '20' }
                  ]}>
                    <Text style={[
                      styles.statusText,
                      { color: getStatusColor(record.status) }
                    ]}>
                      {getStatusText(record.status)}
                    </Text>
                  </View>
                </View>

                <View style={styles.recordDetails}>
                  <View style={styles.detailRow}>
                    <Calendar size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      {formatDate(record.date)}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Clock size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      {record.check_in_time ? formatTime(record.check_in_time) : 'Not checked in'} - {record.check_out_time ? formatTime(record.check_out_time) : 'Active'}
                    </Text>
                  </View>
                  
                  {record.notes && (
                    <View style={styles.detailRow}>
                      <TrendingUp size={16} color="#6B7280" />
                      <Text style={styles.detailText}>
                        {record.notes}
                      </Text>
                    </View>
                  )}
                                 </View>
               </View>
             ))
           )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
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
    paddingBottom: 30,
    paddingHorizontal: 20,
    backgroundColor: '#6a1b9a',
  },
  headerContent: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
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
  exportButton: {
    backgroundColor: '#6a1b9a',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filtersContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  filterInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  applyFiltersButton: {
    backgroundColor: '#6a1b9a',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  applyFiltersText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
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
    fontSize: 24,
    fontWeight: 'bold',
    color: '#374151',
    marginTop: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  recordsContainer: {
    flex: 1,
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
    color: '#6B7280',
    marginTop: 15,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 5,
    paddingHorizontal: 20,
  },
  recordCard: {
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
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  driverName: {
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
  recordDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#6B7280',
  },
  exportButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  copyButton: {
    backgroundColor: '#6a1b9a',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  invalidInput: {
    borderColor: '#ef4444',
    borderWidth: 2,
  },
  refreshButton: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  
}); 