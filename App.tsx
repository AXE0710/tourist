import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, Platform, SafeAreaView } from 'react-native';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';

// --- Configuration for the Geofenced Zone ---
// Coordinates for the restricted zone (Madan Mahal Fort, Jabalpur)
const RESTRICTED_ZONE_CENTER = { latitude: 23.1686, longitude: 79.9333 };
const RESTRICTED_ZONE_RADIUS_METERS = 200; // Radius for the core restricted area
const WARNING_ZONE_RADIUS_METERS = 500; // Radius for the larger warning area

// --- Configuration for Simulation ---
// Real starting location (GCF Jabalpur)
const STARTING_LOCATION = { latitude: 23.1997, longitude: 79.8847 };
// A simulated point inside the warning zone to trigger the alert
const SIMULATED_WARNING_POINT = { latitude: 23.1715, longitude: 79.9320 }; // Approx. 350m away

/**
 * Calculates the distance between two GPS coordinates in meters using the Haversine formula.
 */
function getDistance(coord1, coord2) {
  if (!coord1 || !coord2) return Infinity;
  const R = 6371e3; // Earth's radius in meters
  const lat1Rad = (coord1.latitude * Math.PI) / 180;
  const lat2Rad = (coord2.latitude * Math.PI) / 180;
  const deltaLatRad = ((coord2.latitude - coord1.latitude) * Math.PI) / 180;
  const deltaLonRad = ((coord2.longitude - coord1.longitude) * Math.PI) / 180;

  const a =
    Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(deltaLonRad / 2) * Math.sin(deltaLonRad / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

// --- Main App Component ---
export default function App() {
  const [location, setLocation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [zoneStatus, setZoneStatus] = useState('safe'); // 'safe', 'warning', or 'restricted'
  const [simulationMessage, setSimulationMessage] = useState('');

  useEffect(() => {
    let loopTimeout: NodeJS.Timeout;

    const runLoop = (current: 'safe' | 'warning') => {
      if (current === 'safe') {
        setLocation({ coords: STARTING_LOCATION });
        setZoneStatus('safe');
        setSimulationMessage('You are in a safe zone. Warning will appear in 10 seconds...');
        loopTimeout = setTimeout(() => runLoop('warning'), 10000); // 10 seconds
      } else {
        setLocation({ coords: SIMULATED_WARNING_POINT });
        setZoneStatus('warning');
        setSimulationMessage('You are in the warning zone. Safe zone will appear in 15 seconds...');
        loopTimeout = setTimeout(() => runLoop('safe'), 15000); // 15 seconds
      }
    };

    const setupAndRunSimulation = async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setErrorMsg('Permission to access location was denied. Showing simulation.');
        }
        setLoading(false);
        runLoop('safe');
      } catch (error) {
        console.error("Error during location setup:", error);
        setErrorMsg('Could not initialize location services.');
        setLoading(false);
      }
    };

    setupAndRunSimulation();

    return () => {
      if (loopTimeout) clearTimeout(loopTimeout);
    };
  }, []);

  // This effect runs whenever the location changes to update the zone status
  useEffect(() => {
    if (!location) return;
    const distance = getDistance(location.coords, RESTRICTED_ZONE_CENTER);
    if (distance <= RESTRICTED_ZONE_RADIUS_METERS) {
      setZoneStatus('restricted');
    } else if (distance <= WARNING_ZONE_RADIUS_METERS) {
      setZoneStatus('warning');
    } else {
      setZoneStatus('safe');
    }
  }, [location]);

  const renderContent = () => {
    if (loading) return <ActivityIndicator size="large" color="#007BFF" />;
    if (errorMsg && !location) return <Text style={styles.errorText}>{errorMsg}</Text>;
    if (location) {
      return (
        <View style={styles.infoContainer}>
          <View style={styles.coordinateRow}>
            <Text style={styles.label}>Latitude:</Text>
            <Text style={styles.value}>{location.coords.latitude.toFixed(6)}</Text>
          </View>
          <View style={styles.separator} />
          <View style={styles.coordinateRow}>
            <Text style={styles.label}>Longitude:</Text>
            <Text style={styles.value}>{location.coords.longitude.toFixed(6)}</Text>
          </View>
        </View>
      );
    }
    return <Text style={styles.infoText}>Waiting for location...</Text>;
  };

  const ZoneAlert = () => {
    const alertConfig = {
      safe: { message: 'You are in a Safe Zone', style: styles.safeBanner },
      warning: { message: 'Approaching High Risk Area!', style: styles.warningBanner },
      restricted: { message: 'ALERT: You have entered a Restricted Area!', style: styles.restrictedBanner },
    };
    const config = alertConfig[zoneStatus];
    if (!config) return null;
    return (
      <View style={[styles.banner, config.style]}>
        <Text style={styles.bannerText}>{config.message}</Text>
      </View>
    );
  };

  const mapHtml = `
    <iframe src="https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d11162.44883805456!2d79.8847878666381!3d23.199747633879714!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e1!3m2!1sen!2sin!4v1757657984534!5m2!1sen!2sin" width="100%" height="100%" style="border:0;" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
  `;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={StyleSheet.absoluteFillObject}>
        <WebView originWhitelist={['*']} source={{ html: mapHtml }} style={styles.webview} />
      </View>
      <View style={styles.locationMarkerContainer}>
          <View style={styles.blinkingDot} />
      </View>
      <View style={styles.uiOverlay}>
        <ZoneAlert />
        <View style={styles.contentContainer}>
          <Text style={styles.title}>Geofence Status</Text>
          <View style={styles.card}>{renderContent()}</View>
          {simulationMessage && <Text style={styles.simulationText}>{simulationMessage}</Text>}
        </View>
      </View>
    </SafeAreaView>
  );
}

// --- Styles for the components ---
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#000' },
  webview: { flex: 1 },
  uiOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent', justifyContent: 'space-between' },
  locationMarkerContainer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  blinkingDot: { height: 20, width: 20, backgroundColor: 'rgba(0, 122, 255, 0.7)', borderRadius: 10, borderWidth: 2, borderColor: 'white' },
  contentContainer: { alignItems: 'center', padding: 20, backgroundColor: 'rgba(240, 244, 248, 0.8)', borderTopLeftRadius: 20, borderTopRightRadius: 20, position: 'absolute', bottom: 0, left: 0, right: 0 },
  banner: { width: '100%', paddingVertical: 15, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  safeBanner: { backgroundColor: 'rgba(4, 120, 87, 0.9)' , paddingTop: 50},
  warningBanner: { backgroundColor: 'rgba(255, 193, 7, 0.9)', paddingTop: 50},
  restrictedBanner: { backgroundColor: 'rgba(220, 38, 38, 0.9)', paddingTop: 50},
  bannerText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1E293B', marginBottom: 16 },
  card: { width: '100%', backgroundColor: 'white', borderRadius: 16, padding: 24, alignItems: 'center', justifyContent: 'center', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, minHeight: 120 },
  infoContainer: { width: '100%' },
  coordinateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingVertical: 12 },
  label: { fontSize: 18, color: '#475569' },
  value: { fontSize: 18, color: '#0F172A', fontWeight: '600', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace' },
  separator: { height: 1, width: '100%', backgroundColor: '#E2E8F0' },
  infoText: { fontSize: 16, color: '#64748B' },
  errorText: { fontSize: 16, color: '#DC2626', textAlign: 'center', padding: 10, backgroundColor: 'white', borderRadius: 8 },
  simulationText: { marginTop: 15, fontSize: 14, color: '#475569', fontStyle: 'italic' }
});