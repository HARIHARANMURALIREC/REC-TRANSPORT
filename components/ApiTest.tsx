import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import ApiService from '@/utils/apiService';

export default function ApiTest() {
  const [testResults, setTestResults] = useState<any>({});
  const [isLoading, setIsLoading] = useState(false);

  const runTest = async (testName: string, testFunction: () => Promise<any>) => {
    setIsLoading(true);
    try {
      const result = await testFunction();
      setTestResults(prev => ({
        ...prev,
        [testName]: { success: true, data: result }
      }));
      Alert.alert('Success', `${testName} passed!`);
    } catch (error) {
      setTestResults(prev => ({
        ...prev,
        [testName]: { success: false, error: error.message }
      }));
      Alert.alert('Error', `${testName} failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const tests = [
    {
      name: 'Health Check',
      function: () => ApiService.healthCheck()
    },
    {
      name: 'Mobile Test',
      function: () => ApiService.mobileTest()
    },
    {
      name: 'Debug Data',
      function: () => ApiService.getDebugData()
    },
    {
      name: 'Debug Users',
      function: () => ApiService.getDebugUsers()
    },
    {
      name: 'Debug Drivers',
      function: () => ApiService.getDebugDrivers()
    },
    {
      name: 'Debug Vehicles',
      function: () => ApiService.getDebugVehicles()
    },
    {
      name: 'Debug Rides',
      function: () => ApiService.getDebugRides()
    },
    {
      name: 'Debug Fuel Entries',
      function: () => ApiService.getDebugFuelEntries()
    }
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>API Integration Test</Text>
      <Text style={styles.subtitle}>Testing Railway Backend Connection</Text>
      
      {tests.map((test) => (
        <TouchableOpacity
          key={test.name}
          style={[
            styles.testButton,
            testResults[test.name]?.success && styles.successButton,
            testResults[test.name]?.success === false && styles.errorButton
          ]}
          onPress={() => runTest(test.name, test.function)}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>
            {test.name}
          </Text>
          {testResults[test.name] && (
            <Text style={styles.resultText}>
              {testResults[test.name].success ? '✅' : '❌'}
            </Text>
          )}
        </TouchableOpacity>
      ))}

      <View style={styles.resultsContainer}>
        <Text style={styles.resultsTitle}>Test Results:</Text>
        {Object.entries(testResults).map(([testName, result]) => (
          <View key={testName} style={styles.resultItem}>
            <Text style={styles.resultName}>{testName}:</Text>
            <Text style={[
              styles.resultStatus,
              result.success ? styles.successText : styles.errorText
            ]}>
              {result.success ? 'PASSED' : 'FAILED'}
            </Text>
            {!result.success && (
              <Text style={styles.errorMessage}>{result.error}</Text>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    color: '#666',
  },
  testButton: {
    backgroundColor: '#6a1b9a',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  successButton: {
    backgroundColor: '#4caf50',
  },
  errorButton: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  resultText: {
    color: 'white',
    fontSize: 18,
  },
  resultsContainer: {
    marginTop: 30,
    padding: 15,
    backgroundColor: 'white',
    borderRadius: 8,
  },
  resultsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  resultItem: {
    marginBottom: 10,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  resultStatus: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  successText: {
    color: '#4caf50',
  },
  errorText: {
    color: '#f44336',
  },
  errorMessage: {
    fontSize: 12,
    color: '#f44336',
    marginTop: 2,
    fontStyle: 'italic',
  },
}); 