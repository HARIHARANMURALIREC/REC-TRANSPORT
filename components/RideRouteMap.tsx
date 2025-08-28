import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Dimensions,
  Alert,
  Linking
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { LinearGradient } from 'expo-linear-gradient';
import { 
  MapPin, 
  Navigation, 
  X,
  Car,
  Clock,
  ArrowRight,
  Info,
  Route
} from 'lucide-react-native';
import { LocationService, LocationCoords } from '@/utils/locationService';
import * as Location from 'expo-location';

const { width, height } = Dimensions.get('window');

interface RideRouteMapProps {
  visible: boolean;
  onClose: () => void;
  ride: {
    id: string;
    pickup_address: string;
    dropoff_address: string;
    pickup_location?: {
      latitude: number;
      longitude: number;
      address: string;
    };
    dropoff_location?: {
      latitude: number;
      longitude: number;
      address: string;
    };
    distance?: number;
    estimated_duration?: number;
    picked_up_at?: string; // Added for new logic
    completed_at?: string; // Added for new logic
    status?: string; // Added for new logic
  } | null;
  origin?: LocationCoords | null; // new prop
}

interface RouteInfo {
  distance: number;
  duration: number;
  polyline: LocationCoords[];
  steps: string[];
}

export default function RideRouteMap({ visible, onClose, ride, origin }: RideRouteMapProps) {
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [region, setRegion] = useState({
    latitude: 12.9716, // Chennai
    longitude: 80.2210,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [currentOrigin, setCurrentOrigin] = useState<LocationCoords | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [watcher, setWatcher] = useState<any>(null);
  const [userHeading, setUserHeading] = useState(0);
  // Track if we've already fit the map to the route
  const hasFitRouteRef = useRef(false);

  const mapRef = useRef<MapView>(null);

  // Helper to strip HTML tags from step instructions
  const stripHtml = (html: string) => html.replace(/<[^>]+>/g, '');

  // Function to open Google Maps with navigation
  const openGoogleMapsNavigation = () => {
    if (!ride) return;

    // Get pickup and dropoff addresses
    const pickupAddress = ride.pickup_address || ride.pickup_location?.address || '';
    const dropoffAddress = ride.dropoff_address || ride.dropoff_location?.address || '';

    if (!pickupAddress || !dropoffAddress) {
      Alert.alert('Error', 'Pickup or dropoff address not available');
      return;
    }

    // Create Google Maps URL for navigation
    const encodedPickup = encodeURIComponent(pickupAddress);
    const encodedDropoff = encodeURIComponent(dropoffAddress);
    
    // Google Maps URL format: https://www.google.com/maps/dir/?api=1&origin=...&destination=...
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodedPickup}&destination=${encodedDropoff}&travelmode=driving`;

    // Open Google Maps
    Linking.openURL(googleMapsUrl).catch(err => {
      console.error('Error opening Google Maps:', err);
      Alert.alert('Error', 'Could not open Google Maps. Please install Google Maps app.');
    });
  };

  // Compose location objects if not present
  const getLocationObj = (lat: any, lng: any, address: any) =>
    (typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0)
      ? { latitude: lat, longitude: lng, address }
      : null;

  // Use 'as any' to access possible backend fields
  const rideAny = ride as any;
  const pickup_location = rideAny?.pickup_location || getLocationObj(rideAny?.pickup_latitude ?? 0, rideAny?.pickup_longitude ?? 0, rideAny?.pickup_address);
  const dropoff_location = rideAny?.dropoff_location || getLocationObj(rideAny?.dropoff_latitude ?? 0, rideAny?.dropoff_longitude ?? 0, rideAny?.dropoff_address);

  // Helper: Find the next step index based on proximity to step polyline
  function getNextStepIndex(user: LocationCoords, polyline: LocationCoords[], currentIdx: number) {
    // If close to the next step's polyline point, advance
    const threshold = 0.0005; // ~50m
    for (let i = currentIdx + 1; i < polyline.length; i++) {
      const d = Math.sqrt(
        Math.pow(user.latitude - polyline[i].latitude, 2) +
        Math.pow(user.longitude - polyline[i].longitude, 2)
      );
      if (d < threshold) return i;
    }
    return currentIdx;
  }

  // Helper: Find the nearest point on the polyline to the driver's current location
  function findNearestPointIndex(user: LocationCoords, polyline: LocationCoords[]): number {
    let minDist = Infinity;
    let minIdx = 0;
    for (let i = 0; i < polyline.length; i++) {
      const d = Math.sqrt(
        Math.pow(user.latitude - polyline[i].latitude, 2) +
        Math.pow(user.longitude - polyline[i].longitude, 2)
      );
      if (d < minDist) {
        minDist = d;
        minIdx = i;
      }
    }
    return minIdx;
  }

  const isValidCoord = (coord: any) => {
    return coord && typeof coord.latitude === 'number' && typeof coord.longitude === 'number' &&
      !isNaN(coord.latitude) && !isNaN(coord.longitude) &&
      coord.latitude !== 0 && coord.longitude !== 0;
  };

  const getRoute = async () => {
    // Extra logging for debugging
    console.log('Ride object:', ride);
    console.log('Directions API pickup_location:', pickup_location);
    console.log('Directions API dropoff_location:', dropoff_location);
    if (!pickup_location || !dropoff_location) {
      console.log('Missing pickup or dropoff location:', ride);
      Alert.alert('Error', 'Route coordinates not available (missing pickup or dropoff location)');
      return;
    }
    // Always use pickup as origin and dropoff as destination
    let origin = pickup_location;
    let destination = dropoff_location;
    // Auto-geocode if coordinates are missing
    if (!isValidCoord(origin)) {
      console.log('Origin missing coordinates, geocoding address:', origin?.address);
      const geocoded = await LocationService.geocodeAddress(origin?.address || '');
      if (geocoded) {
        origin = { ...geocoded, address: origin?.address };
        rideAny.pickup_location = origin;
        console.log('Geocoded origin:', origin);
      } else {
        Alert.alert('Error', 'Could not geocode pickup address.');
        return;
      }
    }
    if (!isValidCoord(destination)) {
      console.log('Destination missing coordinates, geocoding address:', destination?.address);
      const geocoded = await LocationService.geocodeAddress(destination?.address || '');
      if (geocoded) {
        destination = { ...geocoded, address: destination?.address };
        rideAny.dropoff_location = destination;
        console.log('Geocoded destination:', destination);
      } else {
        Alert.alert('Error', 'Could not geocode dropoff address.');
        return;
      }
    }
    // Log origin and destination
    console.log('Route origin:', origin);
    console.log('Route destination:', destination);
    if (!isValidCoord(origin) || !isValidCoord(destination)) {
      Alert.alert('Error', 'Route coordinates not available (invalid or missing coordinates). Please check ride data.');
      console.log('Invalid origin or destination:', origin, destination);
      return;
    }
    try {
      setLoading(true);
      // Use Google Directions API for real navigation
      const apiKey = require('@/config/maps').getGoogleMapsApiKey();
      const routeData = await LocationService.getGoogleDirections(origin, destination, apiKey);
      if (routeData) {
        setRoute(routeData);
        // Debug: log polyline coordinates
        console.log('Polyline coordinates:', routeData.polyline);
        // Fit map to polyline ONCE
        hasFitRouteRef.current = false;
        if (routeData.polyline && routeData.polyline.length > 1) {
          setTimeout(() => {
            if (!hasFitRouteRef.current) {
              mapRef.current?.fitToCoordinates(routeData.polyline, {
                edgePadding: { top: 100, right: 100, bottom: 100, left: 100 },
                animated: true,
              });
              hasFitRouteRef.current = true;
            }
          }, 500);
        }
        // Calculate region to fit both markers
        const minLat = Math.min(origin.latitude, destination.latitude);
        const maxLat = Math.max(origin.latitude, destination.latitude);
        const minLng = Math.min(origin.longitude, destination.longitude);
        const maxLng = Math.max(origin.longitude, destination.longitude);
        const newRegion = {
          latitude: (minLat + maxLat) / 2,
          longitude: (minLng + maxLng) / 2,
          latitudeDelta: Math.abs(maxLat - minLat) * 1.5,
          longitudeDelta: Math.abs(maxLng - minLng) * 1.5,
        };
        setRegion(newRegion);
        mapRef.current?.animateToRegion(newRegion, 1000);
        // If route is too short, show info message
        if (!routeData.polyline || routeData.polyline.length < 2 || routeData.distance < 0.05) {
          Alert.alert('Info', 'You are already at the pickup location. Start moving to see directions.');
        }
      } else {
        Alert.alert('Error', 'Could not get route directions');
      }
    } catch (error) {
      console.error('Error getting route:', error);
      Alert.alert('Error', 'Failed to get route directions');
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const formatDistance = (meters: number) => {
    const km = meters / 1000;
    return km >= 1 ? `${km.toFixed(1)} km` : `${Math.round(meters)} m`;
  };

  // In useEffect, call getRoute() with no arguments instead of getRoute(currentOrigin)
  useEffect(() => {
    if (visible && ride) {
      getRoute();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, ride, origin]);

  // Real-time location tracking for turn-by-turn navigation
  useEffect(() => {
    let subscription: any = null;
    if (visible && route) {
      (async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 2000,
            distanceInterval: 5,
          },
          (loc) => {
            const coords = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setCurrentOrigin(coords);
            setUserHeading(loc.coords.heading || 0);
            // Move map to user and follow heading (do NOT fit to route here)
            mapRef.current?.animateCamera({
              center: {
                latitude: coords.latitude,
                longitude: coords.longitude,
              },
              heading: loc.coords.heading || 0,
              pitch: 0,
              zoom: 17,
            }, { duration: 500 });
            // Step advancement logic
            if (route.steps && route.polyline && route.polyline.length > 0) {
              const nextStepIdx = getNextStepIndex(coords, route.polyline, currentStepIndex);
              if (nextStepIdx !== currentStepIndex) {
                setCurrentStepIndex(nextStepIdx);
              }
            }
          }
        );
        setWatcher(subscription);
      })();
    }
    return () => {
      if (subscription) subscription.remove();
      if (watcher) watcher.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, route]);

  // In the render, split the polyline and draw two polylines: gray (traveled), blue (remaining)
  let traveledPolyline: LocationCoords[] = [];
  let remainingPolyline: LocationCoords[] = [];
  if (route?.polyline && currentOrigin) {
    const nearestIdx = findNearestPointIndex(currentOrigin, route.polyline);
    traveledPolyline = route.polyline.slice(0, nearestIdx + 1);
    remainingPolyline = route.polyline.slice(nearestIdx);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Navigation Banner */}
        {route && route.steps && route.steps.length > 0 && (
          <View style={styles.navigationBanner}>
            <Text style={styles.bannerInstruction}>
              {stripHtml(route.steps[currentStepIndex] || 'Continue')}
            </Text>
            {currentStepIndex + 1 < route.steps.length && (
              <Text style={styles.bannerNext}>
                Then: {stripHtml(route.steps[currentStepIndex + 1])}
              </Text>
            )}
          </View>
        )}
        <LinearGradient
          colors={['#6a1b9a', '#6a1b9a']}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Ride Route</Text>
            <TouchableOpacity onPress={openGoogleMapsNavigation} style={styles.googleMapsButton}>
              <MapPin size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.mapContainer}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#6a1b9a" />
              <Text style={styles.loadingText}>Loading route...</Text>
            </View>
          ) : (
            <MapView
              ref={mapRef}
              style={styles.map}
              provider={PROVIDER_GOOGLE}
              region={region}
              showsUserLocation={true}
              showsMyLocationButton={true}
            >
              {/* Origin Marker (driver location) */}
              {currentOrigin && (
                <Marker
                  coordinate={currentOrigin}
                  anchor={{ x: 0.5, y: 0.5 }}
                  flat={true}
                  rotation={userHeading}
                  title="Your Location"
                >
                  <View style={styles.arrowMarkerContainer}>
                    <Text style={{
                      fontSize: 36,
                      color: '#1976D2',
                      transform: [{ rotate: `${userHeading}deg` }],
                      fontWeight: 'bold',
                      textShadowColor: '#fff',
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 2,
                    }}>
                      ▲
                    </Text>
                  </View>
                </Marker>
              )}
              {/* Pickup Marker */}
              {pickup_location && (
                <Marker
                  coordinate={{
                    latitude: pickup_location.latitude,
                    longitude: pickup_location.longitude,
                  }}
                  title="Pickup Location"
                  description={pickup_location.address}
                  pinColor="#6a1b9a"
                >
                  <View style={styles.markerContainer}>
                    <MapPin size={24} color="#6a1b9a" />
                  </View>
                </Marker>
              )}
              {/* Dropoff Marker */}
              {dropoff_location && (
                <Marker
                  coordinate={{
                    latitude: dropoff_location.latitude,
                    longitude: dropoff_location.longitude,
                  }}
                  title="Dropoff Location"
                  description={dropoff_location.address}
                  pinColor="#FF6B6B"
                >
                  <View style={styles.markerContainer}>
                    <Navigation size={24} color="#FF6B6B" />
                  </View>
                </Marker>
              )}
              {/* Route Polyline (Google Maps-style: gray for traveled, blue for remaining) */}
              {traveledPolyline.length > 1 && (
                <Polyline
                  coordinates={traveledPolyline}
                  strokeColor="#B0B0B0"
                  strokeWidth={8}
                  lineDashPattern={undefined}
                />
              )}
              {remainingPolyline.length > 1 && (
                <Polyline
                  coordinates={remainingPolyline}
                  strokeColor="#1976D2"
                  strokeWidth={8}
                  lineDashPattern={undefined}
                />
              )}
            </MapView>
          )}
        </View>

        {/* Route Info Panel */}
        {route && (
          <View style={styles.routeInfoPanel}>
            <View style={styles.routeInfoHeader}>
              <Route size={20} color="#FFFFFF" />
              <Text style={styles.routeInfoTitle}>Route Information</Text>
            </View>
            
            <View style={styles.routeDetails}>
              <View style={styles.routeDetail}>
                <Clock size={16} color="#FFFFFF" />
                <Text style={styles.routeDetailText}>
                  Duration: {formatDuration(route.duration)}
                </Text>
              </View>
              
              <View style={styles.routeDetail}>
                <Car size={16} color="#FFFFFF" />
                <Text style={styles.routeDetailText}>
                  Distance: {formatDistance(route.distance)}
                </Text>
              </View>
            </View>

            {/* Route Steps */}
            <View style={styles.stepsContainer}>
              <Text style={styles.stepsTitle}>Directions:</Text>
              {route.steps.slice(0, 5).map((step, index) => (
                <View key={index} style={styles.stepItem}>
                  <Text style={styles.stepNumber}>{index + 1}</Text>
                  <Text style={styles.stepText}>{stripHtml(step)}</Text>
                </View>
              ))}
              {route.steps.length > 5 && (
                <Text style={styles.moreStepsText}>
                  ... and {route.steps.length - 5} more steps
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Ride Details Panel */}
        {ride && (
          <View style={styles.rideDetailsPanel}>
            <View style={styles.rideDetail}>
              <MapPin size={16} color="#FFFFFF" />
              <Text style={styles.rideDetailText}>
                <Text style={styles.rideDetailLabel}>From: </Text>
                {pickup_location?.address || rideAny.pickup_address}
              </Text>
            </View>
            
            <View style={styles.rideDetail}>
              <Navigation size={16} color="#FFFFFF" />
              <Text style={styles.rideDetailText}>
                <Text style={styles.rideDetailLabel}>To: </Text>
                {dropoff_location?.address || rideAny.dropoff_address}
              </Text>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSpacer: {
    width: 40,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 10,
    fontSize: 16,
  },
  markerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  arrowMarkerContainer: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 30,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  routeInfoPanel: {
    backgroundColor: '#6a1b9a',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  routeInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  routeInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 10,
  },
  routeDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 15,
  },
  routeDetail: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeDetailText: {
    color: '#FFFFFF',
    marginLeft: 8,
    fontSize: 14,
  },
  stepsContainer: {
    marginTop: 10,
  },
  stepsTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  stepNumber: {
    backgroundColor: '#FFFFFF',
    color: '#6a1b9a',
    borderRadius: 12,
    width: 24,
    height: 24,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 10,
  },
  stepText: {
    color: '#FFFFFF',
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  moreStepsText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 5,
  },
  rideDetailsPanel: {
    backgroundColor: '#2a2a2a',
    padding: 15,
  },
  rideDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  rideDetailText: {
    color: '#FFFFFF',
    marginLeft: 10,
    fontSize: 14,
    flex: 1,
  },
  rideDetailLabel: {
    fontWeight: 'bold',
  },
  navigationBanner: {
    backgroundColor: '#232d36',
    paddingTop: 40,
    paddingBottom: 16,
    paddingHorizontal: 20,
    alignItems: 'flex-start',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    zIndex: 10,
  },
  bannerInstruction: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  bannerNext: {
    color: '#bdbdbd',
    fontSize: 16,
  },
  googleMapsButton: {
    padding: 8,
  },
}); 