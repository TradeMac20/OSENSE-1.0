import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import MapboxGL from '@rnmapbox/maps';
import Geolocation from 'react-native-geolocation-service';

const MAPBOX_ACCESS_TOKEN = 'pk.eyJ1IjoidHJhZGVtYWMyMCIsImEiOiJjbWNneHFlZTQwMG8yMmpwZGxxYW85OWsyIn0.nCWwbAImw8roL1yCq9-Lqg';
MapboxGL.setAccessToken(MAPBOX_ACCESS_TOKEN);

const KUMASI_COORDS = [-1.6244, 6.6885];

const OfflineMapScreen = () => {
  const mapRef = useRef(null);
  const cameraRef = useRef(null);

  const [userLocation, setUserLocation] = useState(null);
  const [locationReady, setLocationReady] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [zoom, setZoom] = useState(13);
  const [offlinePacks, setOfflinePacks] = useState([]);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  useEffect(() => {
    requestLocationPermission();
    loadOfflinePacks();
    setupOfflineListeners();
  }, []);

  const requestLocationPermission = async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Denied', 'Location permission is required.');
          return;
        }
      }

      Geolocation.getCurrentPosition(
        (position) => {
          const coords = [
            position.coords.longitude,
            position.coords.latitude,
          ];
          setUserLocation(coords);
          setLocationReady(true);
        },
        (error) => {
          console.error('Geolocation error:', error);
          Alert.alert('Error', 'Unable to get your location.');
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
      );
    } catch (error) {
      console.error('Permission error:', error);
    }
  };

  const setupOfflineListeners = () => {
    MapboxGL.offlineManager.subscribe('OfflineRegion', (offlineRegion, status) => {
      if (status.state === MapboxGL.OfflinePackDownloadState.Active) {
        setDownloadProgress(status.percentage / 100);
      } else if (status.state === MapboxGL.OfflinePackDownloadState.Complete) {
        setIsDownloading(false);
        setDownloadProgress(0);
        loadOfflinePacks();
        Alert.alert('Success', 'Offline region downloaded!');
      } else if (status.state === MapboxGL.OfflinePackDownloadState.Error) {
        setIsDownloading(false);
        setDownloadProgress(0);
        Alert.alert('Error', 'Failed to download offline region');
      }
    });
  };

  const loadOfflinePacks = async () => {
    try {
      const packs = await MapboxGL.offlineManager.getPacks();
      setOfflinePacks(packs);
    } catch (error) {
      console.error('Failed to load offline packs:', error);
    }
  };

  const getCurrentViewBounds = async () => {
    try {
      const bounds = await mapRef.current?.getVisibleBounds();
      if (bounds) {
        setSelectedRegion({
          sw: bounds[0],
          ne: bounds[1],
        });
        Alert.alert('Region Selected', 'Current map view selected.');
      }
    } catch (error) {
      Alert.alert('Error', 'Could not get map bounds.');
    }
  };

  const downloadOfflineRegion = async () => {
    if (!selectedRegion) {
      Alert.alert('No Region Selected', 'Select a region first.');
      return;
    }

    try {
      setIsDownloading(true);
      setDownloadProgress(0);

      const options = {
        styleURL: MapboxGL.StyleURL.Street,
        bounds: [
          [selectedRegion.sw[0], selectedRegion.sw[1]],
          [selectedRegion.ne[0], selectedRegion.ne[1]],
        ],
        minZoom: 10,
        maxZoom: 16,
        metadata: {
          name: `Offline Region ${Date.now()}`,
          dateCreated: new Date().toISOString(),
        },
      };

      await MapboxGL.offlineManager.createPack(options);
    } catch (error) {
      setIsDownloading(false);
      setDownloadProgress(0);
      Alert.alert('Error', 'Failed to start download: ' + error.message);
    }
  };

  const deleteOfflineRegion = async (packName) => {
    try {
      await MapboxGL.offlineManager.deletePack(packName);
      loadOfflinePacks();
      Alert.alert('Deleted', 'Offline region deleted.');
    } catch (error) {
      Alert.alert('Error', 'Could not delete offline region.');
    }
  };

  const zoomIn = () => setZoom((prev) => Math.min(prev + 1, 20));
  const zoomOut = () => setZoom((prev) => Math.max(prev - 1, 1));

  const goToMyLocation = () => {
    if (!userLocation) {
      Alert.alert('Location Unavailable', 'Trying to get your location...');
      requestLocationPermission();
    } else {
      cameraRef.current?.flyTo(userLocation, 1000);
    }
  };

  return (
    <View style={styles.container}>
      {locationReady && (
        <MapboxGL.MapView
          ref={mapRef}
          style={styles.map}
          styleURL={MapboxGL.StyleURL.Street}
          onDidFinishLoadingMap={() => setMapReady(true)}
          zoomEnabled
          scrollEnabled
          pitchEnabled
          rotateEnabled
          logoEnabled={false}
        >
          <MapboxGL.Camera
            ref={cameraRef}
            centerCoordinate={userLocation || KUMASI_COORDS}
            zoomLevel={zoom}
          />

          {mapReady && (
            <MapboxGL.UserLocation visible={true} androidRenderMode="normal" />
          )}

          {selectedRegion && (
            <MapboxGL.ShapeSource
              id="selectedRegion"
              shape={{
                type: 'Feature',
                geometry: {
                  type: 'Polygon',
                  coordinates: [[
                    [selectedRegion.sw[0], selectedRegion.sw[1]],
                    [selectedRegion.ne[0], selectedRegion.sw[1]],
                    [selectedRegion.ne[0], selectedRegion.ne[1]],
                    [selectedRegion.sw[0], selectedRegion.ne[1]],
                    [selectedRegion.sw[0], selectedRegion.sw[1]],
                  ]],
                },
              }}
            >
              <MapboxGL.FillLayer
                id="selectedRegionFill"
                style={{ fillColor: '#00D084', fillOpacity: 0.2 }}
              />
              <MapboxGL.LineLayer
                id="selectedRegionLine"
                style={{ lineColor: '#00D084', lineWidth: 2 }}
              />
            </MapboxGL.ShapeSource>
          )}
        </MapboxGL.MapView>
      )}

      {/* Zoom Buttons */}
      <View style={styles.zoomButtons}>
        <TouchableOpacity style={styles.zoomButton} onPress={zoomIn}>
          <Text style={styles.zoomText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={zoomOut}>
          <Text style={styles.zoomText}>−</Text>
        </TouchableOpacity>
      </View>

      {/* My Location Button */}
      <TouchableOpacity style={styles.locateButton} onPress={goToMyLocation}>
        <Text style={styles.locateText}>📍</Text>
      </TouchableOpacity>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={getCurrentViewBounds}>
          <Text style={styles.buttonText}>Select Current View</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.controlButton,
            styles.downloadButton,
            (!selectedRegion || isDownloading) && styles.disabledButton,
          ]}
          onPress={downloadOfflineRegion}
          disabled={!selectedRegion || isDownloading}
        >
          <Text style={styles.buttonText}>
            {isDownloading ? 'Downloading...' : 'Download Region'}
          </Text>
        </TouchableOpacity>
        {isDownloading && (
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              Progress: {Math.round(downloadProgress * 100)}%
            </Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${downloadProgress * 100}%` }]} />
            </View>
          </View>
        )}
      </View>

      {/* Offline Regions */}
      <View style={styles.packsList}>
        <Text style={styles.packsTitle}>Offline Regions ({offlinePacks.length})</Text>
        <ScrollView style={styles.packsScrollView}>
          {offlinePacks.map((pack, index) => (
            <View key={index} style={styles.packItem}>
              <View style={styles.packInfo}>
                <Text style={styles.packName}>{pack.metadata?.name || `Region ${index + 1}`}</Text>
                <Text style={styles.packDetails}>Size: {pack.completedResourceSize} bytes</Text>
                <Text style={styles.packDetails}>Tiles: {pack.completedTileCount}</Text>
              </View>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteOfflineRegion(pack.name)}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
          {offlinePacks.length === 0 && (
            <Text style={styles.noPacksText}>No offline regions yet.</Text>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  controls: {
    position: 'absolute',
    top: 40,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 10,
    borderRadius: 10,
  },
  controlButton: {
    backgroundColor: '#007AFF',
    padding: 10,
    borderRadius: 6,
    marginBottom: 10,
    alignItems: 'center',
  },
  downloadButton: {
    backgroundColor: '#34C759',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  progressContainer: {
    marginTop: 10,
  },
  progressText: {
    textAlign: 'center',
    marginBottom: 4,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#eee',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#34C759',
  },
  zoomButtons: {
    position: 'absolute',
    right: 10,
    top: 180,
    backgroundColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
    elevation: 4,
  },
  zoomButton: {
    padding: 10,
    alignItems: 'center',
  },
  zoomText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  locateButton: {
    position: 'absolute',
    bottom: 100,
    right: 10,
    backgroundColor: '#00D084',
    padding: 12,
    borderRadius: 30,
    elevation: 5,
  },
  locateText: {
    fontSize: 20,
    color: '#fff',
  },
  packsList: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    maxHeight: 250,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 15,
  },
  packsTitle: {
    fontWeight: 'bold',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 8,
  },
  packsScrollView: {
    paddingHorizontal: 15,
  },
  packItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  packInfo: { flex: 1 },
  packName: {
    fontWeight: 'bold',
    fontSize: 15,
  },
  packDetails: {
    fontSize: 12,
    color: '#666',
  },
  deleteButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  noPacksText: {
    textAlign: 'center',
    color: '#666',
    fontStyle: 'italic',
    paddingVertical: 20,
  },
});

export default OfflineMapScreen;
