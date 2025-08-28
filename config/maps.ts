// Google Maps Configuration
// Replace YOUR_GOOGLE_MAPS_API_KEY with your actual API key

export const GOOGLE_MAPS_CONFIG = {
  API_KEY: 'AIzaSyAK997Wcx16IdqBNTuQ-YoUZdrZT48L8ug', // Your Google Maps API key
  
  // Default location (Bangalore, India)
  DEFAULT_LOCATION: {
    latitude: 12.9716,
    longitude: 77.5946,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  },
  
  // Geocoding API endpoints
  GEOCODING_API: {
    BASE_URL: 'https://maps.googleapis.com/maps/api/geocode/json',
    REVERSE_GEOCODING: (lat: number, lng: number, apiKey: string) => 
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`,
    FORWARD_GEOCODING: (address: string, apiKey: string) => 
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`,
  },
  
  // Map settings
  MAP_SETTINGS: {
    ZOOM_LEVEL: 0.01,
    ANIMATION_DURATION: 1000,
  },
};

// Helper function to get API key
export const getGoogleMapsApiKey = (): string => {
  return GOOGLE_MAPS_CONFIG.API_KEY;
};

// Helper function to validate API key
export const isGoogleMapsApiKeyValid = (): boolean => {
  const apiKey = getGoogleMapsApiKey();
  return apiKey !== 'YOUR_GOOGLE_MAPS_API_KEY' && apiKey.length > 0;
}; 