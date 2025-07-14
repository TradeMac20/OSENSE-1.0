import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';

const MapView = () => {
  return (
    <View style={styles.mapArea}>
      <Text style={styles.mapPlaceholder}>Map View</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  mapArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e0e0e0',
  },
  mapPlaceholder: {
    fontSize: moderateScale(18),
    color: '#666',
  },
});

export default MapView;