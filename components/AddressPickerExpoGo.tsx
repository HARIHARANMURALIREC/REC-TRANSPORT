import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  TextInput,
  Alert,
  Platform,
  ScrollView,
  FlatList,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { MapPin, X, Search, Navigation, Globe } from 'lucide-react-native';
import * as Location from 'expo-location';
import { GOOGLE_MAPS_CONFIG, getGoogleMapsApiKey, isGoogleMapsApiKeyValid } from '@/config/maps';

interface AddressPickerProps {
  visible: boolean;
  onClose: () => void;
  onAddressSelect: (address: string, latitude: number, longitude: number) => void;
  title: string;
  placeholder: string;
  initialAddress?: string;
}

interface LocationData {
  latitude: number;
  longitude: number;
  address: string;
}

export default function AddressPickerExpoGo({
  visible,
  onClose,
  onAddressSelect,
  title,
  placeholder,
  initialAddress,
}: AddressPickerProps) {
  console.log('AddressPickerExpoGo rendered with visible:', visible);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [webViewKey, setWebViewKey] = useState(0);
  const [searchResults, setSearchResults] = useState<LocationData[]>([]);
  const [showResultsModal, setShowResultsModal] = useState(false);

  useEffect(() => {
    console.log('AddressPickerExpoGo useEffect - visible:', visible);
    if (visible) {
      setWebViewKey(prev => prev + 1);
      if (initialAddress) {
        setSearchQuery(initialAddress);
        geocodeAddress(initialAddress);
      }
    }
  }, [visible, initialAddress]);

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to use this feature.');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      
      // Reverse geocode to get address
      const address = await reverseGeocode(latitude, longitude);
      
      const locationData: LocationData = {
        latitude,
        longitude,
        address,
      };
      
      setSelectedLocation(locationData);
    } catch (error) {
      console.error('Error getting current location:', error);
      Alert.alert('Error', 'Failed to get current location');
    }
  };

  const reverseGeocode = async (latitude: number, longitude: number): Promise<string> => {
    try {
      const apiKey = getGoogleMapsApiKey();
      if (!isGoogleMapsApiKeyValid()) {
        Alert.alert('Configuration Error', 'Please configure your Google Maps API key in config/maps.ts');
        return 'Unknown location';
      }

      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${apiKey}`
      );
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        return data.results[0].formatted_address;
      }
      return 'Unknown location';
    } catch (error) {
      console.error('Error reverse geocoding:', error);
      return 'Unknown location';
    }
  };

  const geocodeAddress = async (address: string) => {
    if (!address.trim()) return;
    setIsLoading(true);
    try {
      const apiKey = getGoogleMapsApiKey();
      if (!isGoogleMapsApiKeyValid()) {
        Alert.alert('Configuration Error', 'Please configure your Google Maps API key in config/maps.ts');
        setIsLoading(false);
        return;
      }
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`
      );
      const data = await response.json();
      console.log('Google Geocode API response:', data);
      if (data.results && data.results.length > 0) {
        // Map all results to LocationData
        const results: LocationData[] = data.results.map((result: any) => ({
          latitude: result.geometry.location.lat,
          longitude: result.geometry.location.lng,
          address: result.formatted_address,
        }));
        if (results.length === 1) {
          setSelectedLocation(results[0]);
        } else {
          setSearchResults(results);
          setShowResultsModal(true);
        }
      } else {
        Alert.alert('Error', 'Address not found. Please try a different address.');
      }
    } catch (error) {
      console.error('Error geocoding address:', error);
      Alert.alert('Error', 'Failed to find address. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = () => {
    if (selectedLocation) {
      onAddressSelect(selectedLocation.address, selectedLocation.latitude, selectedLocation.longitude);
      onClose();
    } else {
      Alert.alert('Error', 'Please select a location or enter an address.');
    }
  };

  const handleSearch = () => {
    geocodeAddress(searchQuery);
  };

  const handleManualAddress = () => {
    if (searchQuery.trim()) {
      const locationData: LocationData = {
        latitude: 0, // Will be geocoded
        longitude: 0,
        address: searchQuery.trim(),
      };
      setSelectedLocation(locationData);
    }
  };

  // Simple address input without Google Maps WebView
  const handleAddressSubmit = () => {
    if (searchQuery.trim()) {
      const locationData: LocationData = {
        latitude: 0, // Will be geocoded
        longitude: 0,
        address: searchQuery.trim(),
      };
      setSelectedLocation(locationData);
    }
  };

  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'location_selected') {
        const locationData: LocationData = {
          latitude: data.latitude,
          longitude: data.longitude,
          address: data.address,
        };
        setSelectedLocation(locationData);
      }
    } catch (error) {
      console.error('Error parsing webview message:', error);
    }
  };

  console.log('AddressPickerExpoGo rendering with visible:', visible);
  
  if (!visible) return null;
  
  return (
    <View style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#FFFFFF',
      zIndex: 9999,
      elevation: 9999
    }}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#6a1b9a" />
          </TouchableOpacity>
          <Text style={styles.title}>{title}</Text>
          <TouchableOpacity
            onPress={handleConfirm}
            style={[styles.confirmButton, !selectedLocation && styles.disabledButton]}
            disabled={!selectedLocation}
          >
            <Text style={styles.confirmButtonText}>Confirm</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Search size={20} color="#6a1b9a" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={placeholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#666"
              onSubmitEditing={handleSearch}
              returnKeyType="search"
            />
            <TouchableOpacity onPress={handleSearch} style={styles.searchButton}>
              <Text style={styles.searchButtonText}>Search</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Address Input Section */}
        <View style={styles.addressInputSection}>
          <Text style={styles.sectionTitle}>Enter Address</Text>
          <Text style={styles.sectionDescription}>
            Type an address below and press "Use Entered Address" to select it.
          </Text>
          
          <View style={styles.addressInputContainer}>
            <TextInput
              style={styles.addressTextInput}
              placeholder="Enter full address (e.g., 123 Main St, City, State)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              multiline={true}
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
          
          <View style={styles.addressExamples}>
            <Text style={styles.examplesTitle}>Example addresses:</Text>
            <Text style={styles.exampleText}>• Tambaram, Chennai, Tamil Nadu</Text>
            <Text style={styles.exampleText}>• Phoenix MarketCity, Chennai</Text>
            <Text style={styles.exampleText}>• Anna Nagar, Chennai</Text>
          </View>
        </View>

        {/* Selected Location Info */}
        {selectedLocation && (
          <View style={styles.locationInfo}>
            <View style={styles.locationIcon}>
              <Navigation size={20} color="#6a1b9a" />
            </View>
            <View style={styles.locationText}>
              <Text style={styles.locationAddress}>{selectedLocation.address}</Text>
              <Text style={styles.locationCoords}>
                {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
              </Text>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.currentLocationButton} onPress={getCurrentLocation}>
            <MapPin size={20} color="#FFFFFF" />
            <Text style={styles.currentLocationText}>Use Current Location</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.manualAddressButton} 
            onPress={handleAddressSubmit}
            disabled={!searchQuery.trim()}
          >
            <Globe size={20} color="#6a1b9a" />
            <Text style={styles.manualAddressText}>Use Entered Address</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Modal
        visible={showResultsModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowResultsModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 20, width: '90%' }}>
            <Text style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 10 }}>Select an Address</Text>
            <FlatList
              data={searchResults}
              keyExtractor={item => item.address + item.latitude + item.longitude}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eee' }}
                  onPress={() => {
                    setSelectedLocation(item);
                    setShowResultsModal(false);
                  }}
                >
                  <Text style={{ fontSize: 16 }}>{item.address}</Text>
                  <Text style={{ fontSize: 12, color: '#888' }}>{item.latitude.toFixed(6)}, {item.longitude.toFixed(6)}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity
              style={{ marginTop: 15, alignSelf: 'flex-end' }}
              onPress={() => setShowResultsModal(false)}
            >
              <Text style={{ color: '#6a1b9a', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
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
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 15,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  closeButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6a1b9a',
  },
  confirmButton: {
    backgroundColor: '#6a1b9a',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#D1D5DB',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
    paddingVertical: 8,
  },
  searchButton: {
    backgroundColor: '#6a1b9a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  searchButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  mapContainer: {
    flex: 1,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#F9FAFB',
    marginHorizontal: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  locationIcon: {
    marginRight: 12,
  },
  locationText: {
    flex: 1,
  },
  locationAddress: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 2,
  },
  locationCoords: {
    fontSize: 12,
    color: '#6B7280',
  },
  actionButtons: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 10,
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 12,
    borderRadius: 12,
  },
  currentLocationText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  manualAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6a1b9a',
  },
  manualAddressText: {
    color: '#6a1b9a',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  addressInputSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
    lineHeight: 20,
  },
  addressInputContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 20,
  },
  addressTextInput: {
    padding: 15,
    fontSize: 16,
    color: '#374151',
    minHeight: 100,
  },
  addressExamples: {
    backgroundColor: '#F0F9FF',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  examplesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E40AF',
    marginBottom: 8,
  },
  exampleText: {
    fontSize: 13,
    color: '#374151',
    marginBottom: 4,
  },
}); 