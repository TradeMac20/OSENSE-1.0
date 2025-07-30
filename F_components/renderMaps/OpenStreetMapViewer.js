import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  PermissionsAndroid,
  Platform,
  ActivityIndicator
} from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const OpenStreetMapComponent = () => {
  const mapRef = useRef(null);

  const [region, setRegion] = useState({
    latitude: 6.6885,
    longitude: -1.6244,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  const [currentLocation, setCurrentLocation] = useState(null);
  const [isTrackingLocation, setIsTrackingLocation] = useState(false);
  const [watchId, setWatchId] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);

  const [markers, setMarkers] = useState([
    {
      id: 1,
      coordinate: { latitude: 6.6885, longitude: -1.6244 },
      title: 'Kumasi City Center',
      description: 'Central Kumasi, Ashanti Region',
    },
  ]);

  useEffect(() => {
    requestLocationPermission();
    return () => {
      Geolocation.clearWatch(watchId);
    };
  }, []);

  const requestLocationPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'This app needs access to your location.',
            buttonPositive: 'OK',
          }
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setLocationError('Location permission denied');
        }
      } catch (err) {
        console.warn(err);
        setLocationError('Permission request failed');
      }
    }
  };

  const getCurrentLocation = () => {
    setIsLoadingLocation(true);
    setLocationError(null);

    Geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const location = {
          latitude,
          longitude,
        };
        setCurrentLocation(location);
        setRegion({
          latitude,
          longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });
        setIsLoadingLocation(false);
      },
      (error) => {
        setIsLoadingLocation(false);
        let message = 'Failed to get location.';
        switch (error.code) {
          case 1: message = 'Permission denied.'; break;
          case 2: message = 'Location unavailable.'; break;
          case 3: message = 'Location timeout.'; break;
        }
        setLocationError(message);
        Alert.alert('Location Error', message);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 1000,
        forceRequestLocation: true,
        showLocationDialog: true,
      }
    );
  };

  const toggleLocationTracking = () => {
    if (isTrackingLocation) {
      Geolocation.clearWatch(watchId);
      setIsTrackingLocation(false);
    } else {
      const id = Geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const loc = { latitude, longitude };
          setCurrentLocation(loc);
        },
        (error) => {
          console.warn('Tracking error:', error);
          setLocationError('Tracking failed');
          setIsTrackingLocation(false);
        },
        {
          enableHighAccuracy: true,
          distanceFilter: 10,
          interval: 5000,
        }
      );
      setWatchId(id);
      setIsTrackingLocation(true);
    }
  };

  const zoomIn = () => {
    const newRegion = {
      ...region,
      latitudeDelta: Math.max(region.latitudeDelta * 0.5, 0.001),
      longitudeDelta: Math.max(region.longitudeDelta * 0.5, 0.001),
    };
    setRegion(newRegion);
  };

  const zoomOut = () => {
    const newRegion = {
      ...region,
      latitudeDelta: Math.min(region.latitudeDelta * 2, 10),
      longitudeDelta: Math.min(region.longitudeDelta * 2, 10),
    };
    setRegion(newRegion);
  };

  const focusOnKumasi = () => {
    const kumasi = {
      latitude: 6.6885,
      longitude: -1.6244,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
    setRegion(kumasi);
  };

  const handleMapPress = (event) => {
    const { coordinate } = event.nativeEvent;
    const newMarker = {
      id: Date.now(),
      coordinate,
      title: 'New Location',
      description: `Lat: ${coordinate.latitude.toFixed(4)}, Lng: ${coordinate.longitude.toFixed(4)}`,
    };
    setMarkers([...markers, newMarker]);
  };

  const clearMarkers = () => {
    setMarkers(markers.filter(marker => marker.id === 1));
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        region={region}
        onPress={handleMapPress}
        showsUserLocation={true}
        showsCompass={true}
        showsMyLocationButton={false}
        zoomEnabled={true}
        scrollEnabled={true}
        pitchEnabled={true}
        rotateEnabled={true}
      >
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            coordinate={marker.coordinate}
            title={marker.title}
            description={marker.description}
          />
        ))}
        {currentLocation && (
          <Marker
            coordinate={currentLocation}
            title="Your Location"
            pinColor="blue"
          />
        )}
      </MapView>

      {/* Zoom Controls */}
      <View style={styles.zoomControls}>
        <TouchableOpacity style={styles.zoomButton} onPress={zoomIn}>
          <MaterialIcons name="zoom-in" size={24} color="#333" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={zoomOut}>
          <MaterialIcons name="zoom-out" size={24} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Location Buttons */}
      <View style={styles.locationControls}>
        <TouchableOpacity
          style={[styles.locationButton, isLoadingLocation && styles.disabledButton]}
          onPress={getCurrentLocation}
          disabled={isLoadingLocation}
        >
          {isLoadingLocation ? (
            <ActivityIndicator size="small" color="#007AFF" />
          ) : (
            <MaterialIcons name="my-location" size={24} color="#007AFF" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.locationButton, isTrackingLocation && styles.activeButton]}
          onPress={toggleLocationTracking}
        >
          <MaterialCommunityIcons
            name={isTrackingLocation ? "crosshairs-gps" : "crosshairs"}
            size={24}
            color={isTrackingLocation ? "#fff" : "#007AFF"}
          />
        </TouchableOpacity>

        <TouchableOpacity style={styles.locationButton} onPress={focusOnKumasi}>
          <MaterialCommunityIcons name="home-map-marker" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {/* Clear Markers */}
      <View style={styles.clearButtonContainer}>
        <TouchableOpacity style={styles.button} onPress={clearMarkers}>
          <MaterialIcons name="clear" size={16} color="white" />
          <Text style={styles.buttonText}>Clear</Text>
        </TouchableOpacity>
      </View>

      {/* Info */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>📍 Tap to add markers</Text>
        <Text style={styles.infoText}>🗺️ Markers: {markers.length}</Text>
        {currentLocation && (
          <Text style={styles.infoText}>
            📍 Current: {currentLocation.latitude.toFixed(4)}, {currentLocation.longitude.toFixed(4)}
          </Text>
        )}
        {locationError && (
          <Text style={[styles.infoText, styles.errorText]}>⚠️ {locationError}</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },

  zoomControls: {
    position: 'absolute',
    top: '45%',
    right: 20,
    backgroundColor: '#fff',
    borderRadius: 8,
    zIndex: 10,
    elevation: 4,
  },
  zoomButton: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },

  locationControls: {
    position: 'absolute',
    right: 20,
    bottom: 200,
    backgroundColor: '#fff',
    borderRadius: 8,
    zIndex: 10,
    elevation: 4,
  },
  locationButton: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
    alignItems: 'center',
  },
  activeButton: {
    backgroundColor: '#007AFF',
  },
  disabledButton: {
    opacity: 0.5,
  },

  clearButtonContainer: {
    position: 'absolute',
    top: 50,
    right: 20,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 5,
    elevation: 5,
  },
  button: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  buttonText: {
    color: '#fff',
    marginLeft: 6,
    fontWeight: 'bold',
  },

  infoBox: {
    position: 'absolute',
    bottom: 50,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 8,
    elevation: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#333',
    marginBottom: 2,
  },
  errorText: {
    color: '#e74c3c',
  },
});

export default OpenStreetMapComponent;
