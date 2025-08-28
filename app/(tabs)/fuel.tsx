import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TextInput, RefreshControl, TouchableOpacity } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Car, Search, Fuel, User, Calendar, FileText, TrendingUp, MapPin, RefreshCw } from 'lucide-react-native';
import { buildApiUrl, getAuthHeaders } from '../../config/api';

const FuelAdminPage = () => {
  const { user, token } = useAuth();
  const [fuelEntries, setFuelEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchFuelEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(buildApiUrl('/fuel-entries'), {
        headers: getAuthHeaders(token || undefined),
      });
      
      if (res.ok) {
        const data = await res.json();
        // Handle both array format and object with fuel_entries property
        if (Array.isArray(data)) {
          setFuelEntries(data);
        } else if (data.status === 'success' && Array.isArray(data.fuel_entries)) {
          setFuelEntries(data.fuel_entries);
        } else {
          setFuelEntries([]);
        }
      } else {
        setFuelEntries([]);
      }
    } catch (err) {
      console.error('Error fetching fuel entries:', err);
      setFuelEntries([]);
    }
    setLoading(false);
  }, [user, token]);



  useEffect(() => {
    if (user?.role === 'admin' && token) {
      fetchFuelEntries();
    }
  }, [user, token, fetchFuelEntries]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (user?.role === 'admin' && token) {
      await fetchFuelEntries();
    }
    setRefreshing(false);
  };



  if (user?.role !== 'admin') {
    return (
      <View style={styles.centered}>
        <Text style={styles.centeredText}>Access denied. Admins only.</Text>
      </View>
    );
  }

  // Filtered entries by driver name
  const filteredEntries = useMemo(() => {
    if (!Array.isArray(fuelEntries)) {
      return [];
    }
    
    return fuelEntries.filter(entry => {
      const driverName = entry.driver_name || 'Unknown';
      return driverName.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [fuelEntries, searchQuery]);

  // Stats
  const totalLiters = filteredEntries.reduce((sum, e) => sum + (Number(e.fuel_amount) || 0), 0);
  const totalCost = filteredEntries.reduce((sum, e) => sum + (Number(e.fuel_cost) || 0), 0);

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#6a1b9a', '#6a1b9a']} style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Fuel Entries</Text>
          <Text style={styles.headerSubtitle}>All driver fuel logs and costs</Text>
        </View>
      </LinearGradient>
      <View style={styles.content}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Search size={20} color="#6a1b9a" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by driver name..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          
                     <TouchableOpacity
             style={styles.refreshButton}
             onPress={fetchFuelEntries}
           >
             <RefreshCw size={20} color="#6a1b9a" />
           </TouchableOpacity>
        </View>
        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <FileText size={24} color="#6a1b9a" />
            <Text style={styles.statNumber}>{filteredEntries.length}</Text>
            <Text style={styles.statLabel}>Total Entries</Text>
          </View>
          <View style={styles.statCard}>
            <Fuel size={24} color="#10B981" />
            <Text style={styles.statNumber}>{totalLiters}</Text>
            <Text style={styles.statLabel}>Total Liters</Text>
          </View>
          <View style={styles.statCard}>
            <TrendingUp size={24} color="#F59E0B" />
            <Text style={styles.statNumber}>₹{totalCost}</Text>
            <Text style={styles.statLabel}>Total Cost</Text>
          </View>
        </View>
        {/* Fuel Entries List */}
        <ScrollView 
          style={styles.recordsContainer} 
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
              <ActivityIndicator size="large" color="#6a1b9a" />
              <Text style={styles.loadingText}>Loading fuel entries...</Text>
            </View>
                                ) : filteredEntries.length === 0 ? (
             <View style={styles.emptyContainer}>
               <FileText size={48} color="#9CA3AF" />
               <Text style={styles.emptyText}>No fuel entries found</Text>
               <Text style={styles.emptySubtext}>Fuel logs will appear here when drivers add them</Text>
             </View>
           ) : (
             filteredEntries.map((entry, idx) => (
                 <View key={entry.id || idx} style={styles.recordCard}>
                <View style={styles.recordHeader}>
                  <View style={styles.driverInfo}>
                    <User size={20} color="#6B7280" />
                    <Text style={styles.driverName}>{entry.driver_name || 'Unknown Driver'}</Text>
                  </View>
                  <View style={styles.vehicleInfo}>
                    <Car size={18} color="#6B7280" />
                    <Text style={styles.vehicleText}>{entry.vehicle_make} {entry.license_plate}</Text>
                  </View>
                </View>
                <View style={styles.recordDetails}>
                  <View style={styles.detailRow}>
                    <Fuel size={16} color="#6B7280" />
                    <Text style={styles.detailText}>{entry.fuel_amount} L</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <TrendingUp size={16} color="#6B7280" />
                    <Text style={styles.detailText}>₹{entry.fuel_cost}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Calendar size={16} color="#6B7280" />
                    <Text style={styles.detailText}>{entry.date ? new Date(entry.date).toLocaleString() : '-'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <MapPin size={16} color="#6B7280" />
                    <Text style={styles.detailText}>{entry.fuel_station}</Text>
                  </View>
                                 </View>
               </View>
             ))
           )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { paddingTop: 60, paddingBottom: 30, paddingHorizontal: 20, backgroundColor: '#6a1b9a' },
  headerContent: { alignItems: 'center' },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 5 },
  headerSubtitle: { fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 20 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 10 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  refreshButton: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
     centeredText: { fontSize: 18, color: '#6B7280', fontWeight: '600' },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 16, color: '#374151' },
  statsContainer: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  statNumber: { fontSize: 24, fontWeight: 'bold', color: '#374151', marginTop: 5 },
  statLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  recordsContainer: { flex: 1 },
  loadingContainer: { alignItems: 'center', paddingVertical: 40 },
  loadingText: { marginTop: 10, fontSize: 16, color: '#6B7280' },
  emptyContainer: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#6B7280', marginTop: 15 },
  emptySubtext: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 5, paddingHorizontal: 20 },
  recordCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, marginBottom: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  recordHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  driverInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  driverName: { fontSize: 16, fontWeight: '600', color: '#374151' },
  vehicleInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vehicleText: { fontSize: 14, color: '#6B7280' },
  recordDetails: { gap: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: '#6B7280' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

export default FuelAdminPage; 