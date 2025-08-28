import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Chrome as Home, Map, User, Settings, Car, Users, ChartBar as BarChart3, Navigation, Clock, Compass, Route, TrendingUp, Gauge } from 'lucide-react-native';

export default function TabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <Redirect href="/auth" />;
  }

  // Tab configuration based on user role
  const getTabsForRole = () => {
    switch (user.role) {
      case 'admin':
        return (
          <Tabs
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: '#2563eb',
              tabBarInactiveTintColor: '#6b7280',
              tabBarStyle: {
                backgroundColor: 'white',
                borderTopWidth: 1,
                borderTopColor: '#e5e7eb',
                paddingBottom: 16,
                paddingTop: 16,
                height: 110,
                paddingHorizontal: 12,
              },
              tabBarLabelStyle: {
                fontSize: 10,
                fontWeight: '500',
              },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Dashboard',
                tabBarIcon: ({ size, color }) => (
                  <Home size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="drivers"
              options={{
                title: 'Users',
                tabBarIcon: ({ size, color }) => (
                  <Users size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="rides"
              options={{
                title: 'Rides',
                tabBarIcon: ({ size, color }) => (
                  <Route size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="cars"
              options={{
                title: 'Cars',
                tabBarIcon: ({ size, color }) => (
                  <Car size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="fuel"
              options={{
                title: 'Fuel',
                tabBarIcon: ({ size, color }) => (
                  <Gauge size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                title: 'Profile',
                tabBarIcon: ({ size, color }) => (
                  <Settings size={size} color={color} />
                ),
              }}
            />
          </Tabs>
        );

      case 'driver':
        return (
          <Tabs
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: '#059669',
              tabBarInactiveTintColor: '#6b7280',
              tabBarStyle: {
                backgroundColor: 'white',
                borderTopWidth: 1,
                borderTopColor: '#e5e7eb',
                paddingBottom: 16,
                paddingTop: 16,
                height: 110,
                paddingHorizontal: 12,
              },
              tabBarLabelStyle: {
                fontSize: 10,
                fontWeight: '500',
              },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Home',
                tabBarIcon: ({ size, color }) => (
                  <Home size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="map"
              options={{
                title: 'Map',
                tabBarIcon: ({ size, color }) => (
                  <Compass size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="rides"
              options={{
                title: 'Rides',
                tabBarIcon: ({ size, color }) => (
                  <Route size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                title: 'Profile',
                tabBarIcon: ({ size, color }) => (
                  <User size={size} color={color} />
                ),
              }}
            />
          </Tabs>
        );

      case 'passenger':
        return (
          <Tabs
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: '#a855f7',
              tabBarInactiveTintColor: '#6b7280',
              tabBarStyle: {
                backgroundColor: 'white',
                borderTopWidth: 1,
                borderTopColor: '#e5e7eb',
                paddingBottom: 16,
                paddingTop: 16,
                height: 110,
                paddingHorizontal: 12,
              },
              tabBarLabelStyle: {
                fontSize: 10,
                fontWeight: '500',
              },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Request',
                tabBarIcon: ({ size, color }) => (
                  <Home size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="rides"
              options={{
                title: 'My Rides',
                tabBarIcon: ({ size, color }) => (
                  <Route size={size} color={color} />
                ),
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                title: 'Profile',
                tabBarIcon: ({ size, color }) => (
                  <User size={size} color={color} />
                ),
              }}
            />
          </Tabs>
        );

      default:
        return null;
    }
  };

  return getTabsForRole();
}