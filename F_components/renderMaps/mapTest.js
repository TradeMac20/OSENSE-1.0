import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapboxGL from '@rnmapbox/maps';



// Set your Mapbox access token
MapboxGL.setAccessToken('pk.eyJ1IjoidHJhZGVtYWMyMCIsImEiOiJjbWNneHFlZTQwMG8yMmpwZGxxYW85OWsyIn0.nCWwbAImw8roL1yCq9-Lqg');

const MapScreen = () => {
  return (
    <View style={styles.container}>
      <MapboxGL.MapView
        style={styles.map}
        styleURL={MapboxGL.StyleURL.Street}
      >
        <MapboxGL.Camera
          zoomLevel={10}
          centerCoordinate={[-0.1276, 51.5074]} // London coordinates
          animationMode="flyTo"
          animationDuration={2000}
        />
        
        {/* Optional: Add a marker */}
        <MapboxGL.PointAnnotation
          id="marker"
          coordinate={[-0.1276, 51.5074]}
        >
          <View style={styles.marker}>
            <View style={styles.markerInner} />
          </View>
        </MapboxGL.PointAnnotation>
      </MapboxGL.MapView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  marker: {
    height: 20,
    width: 20,
    backgroundColor: '#ff0000',
    borderRadius: 10,
    borderColor: '#ffffff',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markerInner: {
    height: 8,
    width: 8,
    backgroundColor: '#ffffff',
    borderRadius: 4,
  },
});

export default MapScreen;