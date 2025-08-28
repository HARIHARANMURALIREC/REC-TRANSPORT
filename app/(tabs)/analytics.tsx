import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  withSpring
} from 'react-native-reanimated';
import {
  TrendingUp,
  DollarSign,
  Users,
  Car,
  Clock,
  MapPin,
  Star,
  Activity
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

export default function AnalyticsScreen() {
  const { user } = useAuth();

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

  if (user?.role !== 'admin') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>Admin access required</Text>
      </View>
    );
  }

  // Real analytics data (to be populated from API)
  const todayStats = {
    revenue: 0,
    rides: 0,
    activeDrivers: 0,
    avgRating: 0,
    peakHours: 'No data',
    popularRoute: 'No data'
  };

  const weeklyData = [
    { day: 'Mon', rides: 0, revenue: 0 },
    { day: 'Tue', rides: 0, revenue: 0 },
    { day: 'Wed', rides: 0, revenue: 0 },
    { day: 'Thu', rides: 0, revenue: 0 },
    { day: 'Fri', rides: 0, revenue: 0 },
    { day: 'Sat', rides: 0, revenue: 0 },
    { day: 'Sun', rides: 0, revenue: 0 }
  ];

  const maxRides = 1; // Avoid division by zero

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6a1b9a', '#6a1b9a']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>Analytics Dashboard</Text>
        <Text style={styles.headerSubtitle}>Real-time business insights</Text>
      </LinearGradient>

      <ScrollView style={styles.content}>
        <Animated.View style={animatedStyle}>
          <View style={styles.todaySection}>
            <Text style={styles.sectionTitle}>Today's Performance</Text>
            
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Car color="#2563eb" size={24} />
                <Text style={styles.statValue}>{todayStats.rides}</Text>
                <Text style={styles.statLabel}>Rides</Text>
                <Text style={styles.statChange}>+8%</Text>
              </View>
              
              <View style={styles.statCard}>
                <Users color="#a855f7" size={24} />
                <Text style={styles.statValue}>{todayStats.activeDrivers}</Text>
                <Text style={styles.statLabel}>Active Drivers</Text>
                <Text style={styles.statChange}>+2%</Text>
              </View>
            </View>
          </View>

          <View style={styles.chartSection}>
            <Text style={styles.sectionTitle}>Weekly Overview</Text>
            <View style={styles.chart}>
              {weeklyData.map((item, index) => (
                <View key={item.day} style={styles.chartBar}>
                  <View style={styles.barContainer}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: (item.rides / maxRides) * 120,
                          backgroundColor: index === 2 ? '#ef4444' : '#e5e7eb'
                        }
                      ]}
                    />
                  </View>
                  <Text style={styles.barLabel}>{item.day}</Text>
                  <Text style={styles.barValue}>{item.rides}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.chartNote}>Daily ride completions this week</Text>
          </View>

          <View style={styles.insightsSection}>
            <Text style={styles.sectionTitle}>Key Insights</Text>
            
            <View style={styles.insightCard}>
              <MapPin color="#2563eb" size={20} />
              <View style={styles.insightContent}>
                <Text style={styles.insightTitle}>Popular Route</Text>
                <Text style={styles.insightText}>
                  {todayStats.popularRoute}
                </Text>
              </View>
            </View>
            
            <View style={styles.insightCard}>
              <Activity color="#a855f7" size={20} />
              <View style={styles.insightContent}>
                <Text style={styles.insightTitle}>Driver Activity</Text>
                <Text style={styles.insightText}>
                  75% of drivers active in last hour
                </Text>
              </View>
            </View>
          </View>


        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  todaySection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: (width - 52) / 2,
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  statChange: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
    marginTop: 2,
  },
  chartSection: {
    marginBottom: 24,
  },
  chart: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 8,
  },
  chartBar: {
    flex: 1,
    alignItems: 'center',
  },
  barContainer: {
    height: 120,
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  bar: {
    width: 24,
    backgroundColor: '#e5e7eb',
    borderRadius: 12,
  },
  barLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  barValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  chartNote: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
  },
  insightsSection: {
    marginBottom: 24,
  },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  insightContent: {
    marginLeft: 16,
    flex: 1,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 2,
  },
  insightText: {
    fontSize: 13,
    color: '#6b7280',
  },
  revenueSection: {
    marginBottom: 24,
  },
  revenueCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  revenueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  revenueTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  revenueTotal: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#059669',
  },
  revenueBreakdown: {
    gap: 12,
  },
  revenueItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  revenueLabel: {
    fontSize: 14,
    color: '#6b7280',
    flex: 1,
  },
  revenueValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginRight: 12,
  },
  revenuePercent: {
    fontSize: 12,
    color: '#9ca3af',
    minWidth: 30,
    textAlign: 'right',
  },
  unauthorizedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  unauthorizedText: {
    fontSize: 18,
    color: '#6b7280',
  },
});