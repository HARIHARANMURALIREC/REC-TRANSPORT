import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { LocationService, LocationCoords } from '@/utils/locationService';
import { getGoogleMapsApiKey } from '@/config/maps';
import { LinearGradient } from 'expo-linear-gradient';
import { 
  MapPin, 
  Navigation, 
  Search, 
  X,
  Car,
  Clock,
  ArrowRight,
  Crosshair,
  List,
  Play,
  Pause,
  Target,
  Info
} from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

interface RouteInfo {
  distance: number;
  duration: number;
  polyline: LocationCoords[];
  steps: string[];
}

interface NearbyPlace {
  name: string;
  address: string;
  coords: LocationCoords;
  distance: number;
}

export default function MapScreen() {
  const [currentLocation, setCurrentLocation] = useState<LocationCoords | null>(null);
  const [destination, setDestination] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<LocationCoords | null>(null);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationPermission, setLocationPermission] = useState(false);
  const [isTrackingLocation, setIsTrackingLocation] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [showNavigationSteps, setShowNavigationSteps] = useState(false);
  const [showNearbyPlaces, setShowNearbyPlaces] = useState(false);
  const [region, setRegion] = useState({
    latitude: 12.9716, // Chennai
    longitude: 80.2210,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });

  const mapRef = useRef<MapView>(null);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    requestLocationPermission();
    return () => {
      if (locationSubscription.current) {
        locationSubscription.current.remove();
      }
    };
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationPermission(true);
        getCurrentLocation();
      } else {
        Alert.alert(
          'Location Permission Required',
          'This app needs location access to show your current location and provide directions.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error requesting location permission:', error);
    }
  };

  const getCurrentLocation = async () => {
    try {
      setLoading(true);
      const location = await LocationService.getCurrentLocation();
      if (location) {
        setCurrentLocation(location);
        setRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });
        
        // Animate map to current location
        mapRef.current?.animateToRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });

        // Get nearby places
        getNearbyPlaces(location);
      }
    } catch (error) {
      console.error('Error getting current location:', error);
      Alert.alert('Error', 'Could not get your current location');
    } finally {
      setLoading(false);
    }
  };

  const startLocationTracking = async () => {
    if (!locationPermission) {
      Alert.alert('Error', 'Location permission required for tracking');
      return;
    }

    try {
      setIsTrackingLocation(true);
      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 3000,
          distanceInterval: 10,
        },
        (location) => {
          const newLocation = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          };
          setCurrentLocation(newLocation);
          
          // Don't automatically update map region during tracking
          // Only update the current location marker
        }
      );
    } catch (error) {
      console.error('Error starting location tracking:', error);
      setIsTrackingLocation(false);
    }
  };

  const centerOnCurrentLocation = () => {
    if (currentLocation) {
      mapRef.current?.animateToRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }, 1000);
    }
  };

  const stopLocationTracking = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
    setIsTrackingLocation(false);
  };

  const getNearbyPlaces = async (location: LocationCoords) => {
    try {
      const places = await LocationService.getNearbyPlaces(location, 5000);
      setNearbyPlaces(places);
    } catch (error) {
      console.error('Error getting nearby places:', error);
    }
  };

  const searchDestination = async () => {
    if (!destination.trim()) {
      Alert.alert('Error', 'Please enter a destination');
      return;
    }

    try {
      setLoading(true);
      const coords = await LocationService.geocodeAddress(destination);
      if (coords) {
        setDestinationCoords(coords);
        await getRoute(coords);
        
        // Animate map to show both current location and destination
        if (currentLocation) {
          const bounds = [
            { latitude: currentLocation.latitude, longitude: currentLocation.longitude },
            { latitude: coords.latitude, longitude: coords.longitude }
          ];
          
          mapRef.current?.fitToCoordinates(bounds, {
            edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
            animated: true,
          });
        }
      } else {
        Alert.alert('Error', 'Could not find the destination address');
      }
    } catch (error) {
      console.error('Error searching destination:', error);
      Alert.alert('Error', 'Could not search for destination');
    } finally {
      setLoading(false);
    }
  };

  const getRoute = async (destinationCoords: LocationCoords) => {
    if (!currentLocation) return;

    try {
      const apiKey = getGoogleMapsApiKey();
      const routeInfo = await LocationService.getGoogleDirections(currentLocation, destinationCoords, apiKey);
      if (routeInfo) {
        setRoute(routeInfo);
      }
    } catch (error) {
      console.error('Error getting route:', error);
    }
  };

  const clearRoute = () => {
    setDestination('');
    setDestinationCoords(null);
    setRoute(null);
    setShowNavigationSteps(false);
    
    // Return to current location
    if (currentLocation) {
      mapRef.current?.animateToRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    }
  };

  const selectNearbyPlace = (place: NearbyPlace) => {
    setDestination(place.name);
    setDestinationCoords(place.coords);
    setShowNearbyPlaces(false);
    getRoute(place.coords);
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        region={region}
        showsUserLocation={true}
        showsMyLocationButton={true}
        showsCompass={true}
        showsScale={true}
        showsTraffic={true}
      >
        {/* Current Location Marker */}
        {currentLocation && (
          <Marker
            coordinate={currentLocation}
            title="Your Location"
            description="You are here"
            pinColor="#6a1b9a"
          />
        )}

        {/* Destination Marker */}
        {destinationCoords && (
          <Marker
            coordinate={destinationCoords}
            title="Destination"
            description={destination}
            pinColor="#ff6b6b"
          />
        )}

        {/* Nearby Places Markers */}
        {nearbyPlaces.map((place, index) => (
          <Marker
            key={index}
            coordinate={place.coords}
            title={place.name}
            description={`${place.distance.toFixed(1)} km away`}
            pinColor="#4CAF50"
          />
        ))}

        {/* Route Polyline */}
        {route && route.polyline.length > 1 && (
          <Polyline
            coordinates={route.polyline}
            strokeWidth={4}
            strokeColor="#6a1b9a"
            lineDashPattern={[1]}
          />
        )}
      </MapView>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <LinearGradient
          colors={['#6a1b9a', '#6a1b9a']}
          style={styles.searchBar}
        >
          <View style={styles.searchInputContainer}>
            <Search size={20} color="#fff" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Where do you want to go?"
              placeholderTextColor="#ccc"
              value={destination}
              onChangeText={setDestination}
              onSubmitEditing={searchDestination}
            />
            {destination && (
              <TouchableOpacity onPress={clearRoute} style={styles.clearButton}>
                <X size={20} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={searchDestination}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Navigation size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </LinearGradient>
      </View>

      {/* Control Buttons */}
      <View style={styles.controlButtons}>
        <TouchableOpacity
          style={[styles.controlButton, isTrackingLocation && styles.activeButton]}
          onPress={isTrackingLocation ? stopLocationTracking : startLocationTracking}
        >
          {isTrackingLocation ? (
            <Pause size={20} color="#fff" />
          ) : (
            <Play size={20} color="#fff" />
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.controlButton}
          onPress={centerOnCurrentLocation}
        >
          <Crosshair size={20} color="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => setShowNearbyPlaces(true)}
        >
          <List size={20} color="#fff" />
        </TouchableOpacity>
        
        {route && (
          <TouchableOpacity
            style={styles.controlButton}
            onPress={() => setShowNavigationSteps(true)}
          >
            <Info size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      {/* Route Info Card */}
      {route && (
        <View style={styles.routeCard}>
          <LinearGradient
            colors={['#6a1b9a', '#6a1b9a']}
            style={styles.routeCardGradient}
          >
            <View style={styles.routeInfo}>
              <View style={styles.routeItem}>
                <Car size={20} color="#fff" />
                <Text style={styles.routeText}>
                  {route.distance.toFixed(1)} km
                </Text>
              </View>
              <ArrowRight size={20} color="#fff" />
              <View style={styles.routeItem}>
                <Clock size={20} color="#fff" />
                <Text style={styles.routeText}>
                  {route.duration} min
                </Text>
              </View>
            </View>
            <Text style={styles.destinationText}>{destination}</Text>
          </LinearGradient>
        </View>
      )}

      {/* Navigation Steps Modal */}
      <Modal
        visible={showNavigationSteps}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowNavigationSteps(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient
              colors={['#6a1b9a', '#6a1b9a']}
              style={styles.modalHeader}
            >
              <Text style={styles.modalTitle}>Navigation Steps</Text>
              <TouchableOpacity
                onPress={() => setShowNavigationSteps(false)}
                style={styles.closeButton}
              >
                <X size={20} color="#fff" />
              </TouchableOpacity>
            </LinearGradient>
            
            <ScrollView style={styles.stepsContainer}>
              {route?.steps.map((step, index) => (
                <View key={index} style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Nearby Places Modal */}
      <Modal
        visible={showNearbyPlaces}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowNearbyPlaces(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient
              colors={['#6a1b9a', '#6a1b9a']}
              style={styles.modalHeader}
            >
              <Text style={styles.modalTitle}>Nearby Places</Text>
              <TouchableOpacity
                onPress={() => setShowNearbyPlaces(false)}
                style={styles.closeButton}
              >
                <X size={20} color="#fff" />
              </TouchableOpacity>
            </LinearGradient>
            
            <ScrollView style={styles.placesContainer}>
              {nearbyPlaces.map((place, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.placeItem}
                  onPress={() => selectNearbyPlace(place)}
                >
                  <MapPin size={20} color="#6a1b9a" />
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeName}>{place.name}</Text>
                    <Text style={styles.placeAddress}>{place.address}</Text>
                    <Text style={styles.placeDistance}>{place.distance.toFixed(1)} km away</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Location Permission Warning */}
      {!locationPermission && (
        <View style={styles.permissionWarning}>
          <Text style={styles.permissionText}>
            Location access is required for directions
          </Text>
          <TouchableOpacity
            style={styles.permissionButton}
            onPress={requestLocationPermission}
          >
            <Text style={styles.permissionButtonText}>Enable Location</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  map: {
    flex: 1,
  },
  searchContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30,
    left: 20,
    right: 20,
    zIndex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    paddingVertical: 5,
  },
  clearButton: {
    padding: 5,
  },
  searchButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    padding: 10,
    marginLeft: 10,
  },
  controlButtons: {
    position: 'absolute',
    right: 20,
    top: Platform.OS === 'ios' ? 120 : 100,
    zIndex: 1,
  },
  controlButton: {
    backgroundColor: '#6a1b9a',
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  activeButton: {
    backgroundColor: '#ff6b6b',
  },
  routeCard: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  routeCardGradient: {
    borderRadius: 15,
    padding: 20,
  },
  routeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  routeItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  destinationText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.9,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 5,
  },
  stepsContainer: {
    padding: 20,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  stepNumber: {
    backgroundColor: '#6a1b9a',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  stepNumberText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  stepText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
  },
  placesContainer: {
    padding: 20,
  },
  placeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  placeInfo: {
    flex: 1,
    marginLeft: 15,
  },
  placeName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  placeAddress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  placeDistance: {
    fontSize: 12,
    color: '#6a1b9a',
    fontWeight: 'bold',
  },
  permissionWarning: {
    position: 'absolute',
    top: '50%',
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
  },
  permissionText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 15,
  },
  permissionButton: {
    backgroundColor: '#6a1b9a',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});