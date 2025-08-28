import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { LocationService, LocationCoords } from '@/utils/locationService';
import { useRide } from '@/contexts/RideContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  MapPin,
  Navigation,
  X,
  Search,
  LocateIcon,
  Car,
} from 'lucide-react-native';

interface RideRequestMapProps {
  visible: boolean;
  onClose: () => void;
  onRideRequested: (pickup: LocationCoords, dropoff: LocationCoords) => void;
}

export default function RideRequestMap({
  visible,
  onClose,
  onRideRequested,
}: RideRequestMapProps) {
  const { user } = useAuth();
  const { requestRide } = useRide();
  const mapRef = useRef<MapView>(null);
  
  const [region, setRegion] = useState<Region>({
    latitude: 37.7749,
    longitude: -122.4194,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  
  const [pickupLocation, setPickupLocation] = useState<LocationCoords | null>(null);
  const [dropoffLocation, setDropoffLocation] = useState<LocationCoords | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      getCurrentLocation();
    }
  }, [visible]);

  const getCurrentLocation = async () => {
    try {
      const location = await LocationService.getCurrentLocation();
      if (location) {
        setRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        });
        setPickupLocation(location);
        
        // Get address for current location
        const address = await LocationService.reverseGeocode(location);
        if (address) {
          setPickupAddress(address);
        }
      }
    } catch (error) {
      console.error('Error getting current location:', error);
    }
  };

  const handleMapPress = async (event: any) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const coords: LocationCoords = { latitude, longitude };
    
    // If no pickup is set, set pickup. Otherwise, set dropoff
    if (!pickupLocation) {
      setPickupLocation(coords);
      const address = await LocationService.reverseGeocode(coords);
      if (address) {
        setPickupAddress(address);
      }
    } else if (!dropoffLocation) {
      setDropoffLocation(coords);
      const address = await LocationService.reverseGeocode(coords);
      if (address) {
        setDropoffAddress(address);
      }
    }
  };

  const handleAddressSearch = async (address: string, isPickup: boolean) => {
    try {
      const coords = await LocationService.geocodeAddress(address);
      if (coords) {
        if (isPickup) {
          setPickupLocation(coords);
          setPickupAddress(address);
        } else {
          setDropoffLocation(coords);
          setDropoffAddress(address);
        }
        
        // Center map on the new location
        mapRef.current?.animateToRegion({
          latitude: coords.latitude,
          longitude: coords.longitude,
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        });
      } else {
        Alert.alert('Error', 'Could not find this address. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to search for address.');
    }
  };

  const handleRequestRide = async () => {
    if (!pickupLocation || !dropoffLocation) {
      Alert.alert('Error', 'Please select both pickup and dropoff locations.');
      return;
    }

    if (!user) {
      Alert.alert('Error', 'Please login to request a ride.');
      return;
    }

    setIsLoading(true);
    try {
      const ride = await requestRide(
        {
          latitude: pickupLocation.latitude,
          longitude: pickupLocation.longitude,
          address: pickupAddress,
        },
        {
          latitude: dropoffLocation.latitude,
          longitude: dropoffLocation.longitude,
          address: dropoffAddress,
        }
      );
      
      onRideRequested(pickupLocation, dropoffLocation);
      onClose();
      Alert.alert('Success', 'Ride requested successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to request ride. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetLocations = () => {
    setPickupLocation(null);
    setDropoffLocation(null);
    setPickupAddress('');
    setDropoffAddress('');
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X color="#6b7280" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Request Ride</Text>
          <TouchableOpacity onPress={resetLocations} style={styles.resetButton}>
            <Text style={styles.resetButtonText}>Reset</Text>
          </TouchableOpacity>
        </View>

        {/* Map */}
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={region}
          onPress={handleMapPress}
          showsUserLocation={true}
          showsMyLocationButton={false}
        >
          {pickupLocation && (
            <Marker
              coordinate={pickupLocation}
              title="Pickup Location"
              description={pickupAddress}
              pinColor="green"
            />
          )}
          
          {dropoffLocation && (
            <Marker
              coordinate={dropoffLocation}
              title="Dropoff Location"
              description={dropoffAddress}
              pinColor="red"
            />
          )}
        </MapView>

        {/* Location Button */}
        <TouchableOpacity style={styles.locationButton} onPress={getCurrentLocation}>
          <LocateIcon color="#6a1b9a" size={24} />
        </TouchableOpacity>

        {/* Address Input Panel */}
        <View style={styles.addressPanel}>
          <ScrollView style={styles.addressInputs}>
            {/* Pickup Address */}
            <View style={styles.addressInput}>
              <MapPin color="#10b981" size={20} />
              <TextInput
                style={styles.input}
                placeholder="Pickup address"
                value={pickupAddress}
                onChangeText={setPickupAddress}
                onSubmitEditing={() => handleAddressSearch(pickupAddress, true)}
              />
              <TouchableOpacity
                style={styles.searchButton}
                onPress={() => handleAddressSearch(pickupAddress, true)}
              >
                <Search color="#6b7280" size={16} />
              </TouchableOpacity>
            </View>

            {/* Dropoff Address */}
            <View style={styles.addressInput}>
              <Navigation color="#ef4444" size={20} />
              <TextInput
                style={styles.input}
                placeholder="Destination address"
                value={dropoffAddress}
                onChangeText={setDropoffAddress}
                onSubmitEditing={() => handleAddressSearch(dropoffAddress, false)}
              />
              <TouchableOpacity
                style={styles.searchButton}
                onPress={() => handleAddressSearch(dropoffAddress, false)}
              >
                <Search color="#6b7280" size={16} />
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Request Button */}
          <TouchableOpacity
            style={[
              styles.requestButton,
              (!pickupLocation || !dropoffLocation || isLoading) && styles.disabledButton
            ]}
            onPress={handleRequestRide}
            disabled={!pickupLocation || !dropoffLocation || isLoading}
          >
            <Car color="white" size={20} />
            <Text style={styles.requestButtonText}>
              {isLoading ? 'Requesting...' : 'Request Ride'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 10,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  resetButton: {
    padding: 8,
  },
  resetButtonText: {
    color: '#6b7280',
    fontSize: 14,
  },
  map: {
    flex: 1,
  },
  locationButton: {
    position: 'absolute',
    bottom: 200,
    right: 20,
    backgroundColor: 'white',
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  addressPanel: {
    backgroundColor: 'white',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  addressInputs: {
    maxHeight: 120,
  },
  addressInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1f2937',
  },
  searchButton: {
    padding: 4,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a1b9a',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  disabledButton: {
    backgroundColor: '#d1d5db',
  },
  requestButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
}); 