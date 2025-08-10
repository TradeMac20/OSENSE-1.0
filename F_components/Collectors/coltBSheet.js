import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const BOTTOM_SHEET_MIN_HEIGHT = verticalScale(80);
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.5;

const CollectorBSheet = ({ isVisible = true, onVisibilityChange }) => {
  const translateY = useRef(new Animated.Value(BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const quickActions = [
    { icon: 'navigation', label: 'Navigate' },
    { icon: 'phone', label: 'Call' },
    { icon: 'share', label: 'Share' },
    { icon: 'bookmark', label: 'Save' },
  ];

  // Handle visibility changes
  useEffect(() => {
    if (isVisible) {
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [isVisible]);

  // Toggle visibility method
  const toggleVisibility = () => {
    if (onVisibilityChange) {
      onVisibilityChange(!isVisible);
    }
  };

  // Bottom sheet gesture handling
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: (evt, gestureState) => isVisible,
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      return isVisible && Math.abs(gestureState.dy) > 5;
    },
    onPanResponderGrant: () => {
      translateY.setOffset(translateY._value);
    },
    onPanResponderMove: (evt, gestureState) => {
      // Calculate bounds correctly
      const maxTranslate = BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT; // Collapsed state
      const minTranslate = 0; // Expanded state
      
      let newValue = gestureState.dy;
      
      // Constrain movement within bounds
      if (newValue < minTranslate) {
        newValue = minTranslate;
      } else if (newValue > maxTranslate) {
        newValue = maxTranslate;
      }
      
      translateY.setValue(newValue);
    },
    onPanResponderRelease: (evt, gestureState) => {
      translateY.flattenOffset();
      
      const currentValue = translateY._value;
      const threshold = (BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT) / 2;
      const velocity = gestureState.vy;
      
      // Determine snap direction based on gesture and current position
      if (velocity < -0.5 || (velocity > -0.5 && velocity < 0.5 && currentValue < threshold)) {
        // Snap to expanded (up)
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: false,
          tension: 100,
          friction: 8,
        }).start();
      } else {
        // Snap to collapsed (down)
        Animated.spring(translateY, {
          toValue: BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT,
          useNativeDriver: false,
          tension: 100,
          friction: 8,
        }).start();
      }
    },
  });

  if (!isVisible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.bottomSheet,
        {
          transform: [{ translateY }],
          opacity,
        },
      ]}
      {...panResponder.panHandlers}
    >
      <View style={styles.bottomSheetHandle} />
      <View style={styles.bottomSheetContent}>
        <View style={styles.headerRow}>
          <Text style={styles.bottomSheetTitle}>Bin OSN-7865462</Text>
          <TouchableOpacity onPress={toggleVisibility} style={styles.closeButton}>
            <Icon name="close" size={moderateScale(20)} color="#666" />
          </TouchableOpacity>
        </View>
        <View style={styles.quickActions}>
          {quickActions.map((action, index) => (
            <TouchableOpacity key={index} style={styles.quickAction}>
              <Icon name={action.icon} size={moderateScale(24)} color="#00C853" />
              <Text style={styles.quickActionText}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BOTTOM_SHEET_MAX_HEIGHT,
    backgroundColor: '#fffff0',
    borderTopLeftRadius: scale(16),
    borderTopRightRadius: scale(16),
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  bottomSheetHandle: {
    width: scale(40),
    height: verticalScale(4),
    backgroundColor: '#666',
    borderRadius: scale(2),
    alignSelf: 'center',
    marginTop: verticalScale(8),
  },
  bottomSheetContent: {
    flex: 1,
    padding: scale(16),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  bottomSheetTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: scale(4),
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: verticalScale(16),
  },
  quickAction: {
    alignItems: 'center',
  },
  quickActionText: {
    marginTop: verticalScale(8),
    fontSize: moderateScale(12),
    color: '#333',
  },
});

export default CollectorBSheet;