import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  TextInput,
  Alert,
  Dimensions,
  Platform,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { MapPin, X, Search, Navigation } from 'lucide-react-native';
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

const { width, height } = Dimensions.get('window');

export default function AddressPicker({
  visible,
  onClose,
  onAddressSelect,
  title,
  placeholder,
  initialAddress,
}: AddressPickerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LocationData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const mapRef = useRef<MapView>(null);

  // Default region from configuration
  const defaultRegion = GOOGLE_MAPS_CONFIG.DEFAULT_LOCATION;

  useEffect(() => {
    if (visible) {
      getCurrentLocation();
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
      
      setCurrentLocation(locationData);
      setSelectedLocation(locationData);
      
      // Animate map to current location
      mapRef.current?.animateToRegion({
        latitude,
        longitude,
        latitudeDelta: GOOGLE_MAPS_CONFIG.MAP_SETTINGS.ZOOM_LEVEL,
        longitudeDelta: GOOGLE_MAPS_CONFIG.MAP_SETTINGS.ZOOM_LEVEL,
      });
    } catch (error) {
      console.error('Error getting current location:', error);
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
        GOOGLE_MAPS_CONFIG.GEOCODING_API.REVERSE_GEOCODING(latitude, longitude, apiKey)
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
        GOOGLE_MAPS_CONFIG.GEOCODING_API.FORWARD_GEOCODING(address, apiKey)
      );
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results[0];
        const { lat, lng } = result.geometry.location;
        
        const locationData: LocationData = {
          latitude: lat,
          longitude: lng,
          address: result.formatted_address,
        };
        
        setSelectedLocation(locationData);
        
        // Animate map to the location
        mapRef.current?.animateToRegion({
          latitude: lat,
          longitude: lng,
          latitudeDelta: GOOGLE_MAPS_CONFIG.MAP_SETTINGS.ZOOM_LEVEL,
          longitudeDelta: GOOGLE_MAPS_CONFIG.MAP_SETTINGS.ZOOM_LEVEL,
        });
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

  const handleMapPress = async (event: any) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const address = await reverseGeocode(latitude, longitude);
    
    const locationData: LocationData = {
      latitude,
      longitude,
      address,
    };
    
    setSelectedLocation(locationData);
  };

  const handleConfirm = () => {
    if (selectedLocation) {
      onAddressSelect(selectedLocation.address, selectedLocation.latitude, selectedLocation.longitude);
      onClose();
    } else {
      Alert.alert('Error', 'Please select a location on the map.');
    }
  };

  const handleSearch = () => {
    geocodeAddress(searchQuery);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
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

        {/* Map */}
        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_GOOGLE}
            initialRegion={defaultRegion}
            onPress={handleMapPress}
            showsUserLocation={true}
            showsMyLocationButton={true}
          >
            {selectedLocation && (
              <Marker
                coordinate={{
                  latitude: selectedLocation.latitude,
                  longitude: selectedLocation.longitude,
                }}
                title="Selected Location"
                description={selectedLocation.address}
              >
                <View style={styles.customMarker}>
                  <MapPin size={24} color="#6a1b9a" />
                </View>
              </Marker>
            )}
          </MapView>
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

        {/* Current Location Button */}
        <TouchableOpacity style={styles.currentLocationButton} onPress={getCurrentLocation}>
          <MapPin size={20} color="#FFFFFF" />
          <Text style={styles.currentLocationText}>Use Current Location</Text>
        </TouchableOpacity>
      </View>
    </Modal>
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
  customMarker: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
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
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
  },
  currentLocationText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
}); 