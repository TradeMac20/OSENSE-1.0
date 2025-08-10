import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
  Alert,
  ScrollView,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const BOTTOM_SHEET_MIN_HEIGHT = verticalScale(120);
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.7;

const BottomSheet = ({ isVisible = true, onVisibilityChange, selectedBin, onRefresh }) => {
  const translateY = useRef(new Animated.Value(BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const STORAGE_KEY = '@waste_bins';

  // Determine if we have a selected bin
  const hasBinSelected = selectedBin && Object.keys(selectedBin).length > 0;

  const quickActions = hasBinSelected ? [
    { icon: 'phone', label: ' Report ', action: 'call' },
    { icon: 'share', label: ' Share ', action: 'share' },
    { icon: 'navigation', label: ' Navigate ', action: 'navigate' },
    { icon: 'favorite', label: ' Save ', action: 'save' },
  ] : [
    { icon: 'refresh', label: ' Refresh ', action: 'refresh' },
    { icon: 'search', label: ' Search ', action: 'search' },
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

  // Reset to collapsed state when bin selection changes
  useEffect(() => {
    if (!hasBinSelected) {
      // Collapse the sheet when no bin is selected
      Animated.spring(translateY, {
        toValue: BOTTOM_SHEET_MAX_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT,
        useNativeDriver: false,
        tension: 100,
        friction: 8,
      }).start();
    }
  }, [hasBinSelected]);

  // Toggle visibility method
  const toggleVisibility = () => {
    if (onVisibilityChange) {
      onVisibilityChange(!isVisible);
    }
  };

  // Handle action buttons
  const handleAction = async (action) => {
    switch (action) {
      case 'navigate':
        if (!selectedBin) return;
        Alert.alert(
          'Navigation',
          `Navigate to ${selectedBin.name || selectedBin.binId}?\n\nThis would open your navigation app with coordinates:\nLat: ${selectedBin.coordinate?.latitude?.toFixed(4) || 'N/A'}\nLng: ${selectedBin.coordinate?.longitude?.toFixed(4) || 'N/A'}`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Navigate', onPress: () => console.log('Navigate to bin') },
          ]
        );
        break;
      
      case 'call':
        Alert.alert('Call', 'This would initiate a call to the waste management service.');
        break;
      
      case 'share':
        if (!selectedBin) return;
        Alert.alert('Share', `Share details for ${selectedBin.binId || 'selected bin'}.`);
        break;
      
      case 'save':
        if (!selectedBin) return;
        Alert.alert('Save', `Save ${selectedBin.binId || 'this bin'} to your favorites.`);
        break;

      case 'refresh':
        if (onRefresh) {
          onRefresh();
        }
        Alert.alert('Refresh', 'Refreshing bin data...');
        break;

      case 'search':
        Alert.alert('Search', 'This would open the search functionality.');
        break;
    }
  };

  // Get fill level color
  const getFillLevelColor = (fillLevel) => {
    switch (fillLevel) {
      case 'empty':
        return '#22c55e';
      case 'quarter':
        return '#84cc16';
      case 'half':
        return '#eab308';
      case 'three-quarter':
        return '#f97316';
      case 'full':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  // Get fill level text
  const getFillLevelText = (fillLevel) => {
    switch (fillLevel) {
      case 'empty':
        return 'Empty';
      case 'quarter':
        return '25% Full';
      case 'half':
        return '50% Full';
      case 'three-quarter':
        return '75% Full';
      case 'full':
        return 'Full';
      default:
        return 'Unknown';
    }
  };

  // Format Firebase date string
  const formatFirebaseDate = (dateString) => {
    if (!dateString) return 'N/A';
    
    try {
      // Handle Firebase format: "4 August 2025 at 21:40:22"
      if (typeof dateString === 'string' && dateString.includes(' at ')) {
        const [datePart, timePart] = dateString.split(' at ');
        const fullDateString = `${datePart} ${timePart}`;
        const date = new Date(fullDateString);
        
        if (isNaN(date.getTime())) {
          // If direct parsing fails, try manual parsing
          const months = {
            'January': 0, 'February': 1, 'March': 2, 'April': 3,
            'May': 4, 'June': 5, 'July': 6, 'August': 7,
            'September': 8, 'October': 9, 'November': 10, 'December': 11
          };
          
          const dateRegex = /(\d{1,2})\s+(\w+)\s+(\d{4})/;
          const timeRegex = /(\d{1,2}):(\d{2}):(\d{2})/;
          
          const dateMatch = datePart.match(dateRegex);
          const timeMatch = timePart.match(timeRegex);
          
          if (dateMatch && timeMatch) {
            const day = parseInt(dateMatch[1]);
            const month = months[dateMatch[2]];
            const year = parseInt(dateMatch[3]);
            const hour = parseInt(timeMatch[1]);
            const minute = parseInt(timeMatch[2]);
            const second = parseInt(timeMatch[3]);
            
            const parsedDate = new Date(year, month, day, hour, minute, second);
            return parsedDate.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            });
          }
        } else {
          return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
        }
      }
      
      // Handle other date formats
      const date = new Date(dateString);
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      }
      
      return dateString; // Return original if can't parse
    } catch (error) {
      console.error('Error formatting date:', error);
      return dateString || 'N/A';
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

  // Render content based on whether a bin is selected
  const renderBinContent = () => {
    if (hasBinSelected) {
      return (
        <>
          <View style={styles.headerRow}>
            <View style={styles.binMainInfo}>
              <Text style={styles.bottomSheetTitle}>
                {selectedBin.binId}
              </Text>
              {selectedBin.fillLevel && (
                <View style={styles.fillLevelContainer}>
                  <View 
                    style={[
                      styles.fillLevelIndicator, 
                      { backgroundColor: getFillLevelColor(selectedBin.fillLevel) }
                    ]} 
                  />
                  <Text style={styles.fillLevelText}>
                    {getFillLevelText(selectedBin.fillLevel)}
                  </Text>
                </View>
              )}
              {selectedBin.lastEmptied && (
                <Text style={styles.lastEmptied}>Last emptied: {formatFirebaseDate(selectedBin.lastEmptied)}</Text>
              )}
            </View>
            <TouchableOpacity onPress={toggleVisibility} style={styles.closeButton}>
              <Icon name="close" size={moderateScale(20)} color="#666" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.quickActions}>
            {quickActions.map((action, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.quickAction}
                onPress={() => handleAction(action.action)}
              >
                <Icon name={action.icon} size={moderateScale(24)} color="#00C853" />
                <Text style={styles.quickActionText}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Detailed Information (visible when expanded) */}
          <View style={styles.detailsSection}>
            <Text style={styles.sectionTitle}>Bin Details</Text>
            
            {selectedBin.location && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Location:</Text>
                <Text style={styles.detailValue}>{selectedBin.location}</Text>
              </View>
            )}
            
            {selectedBin.capacity && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Capacity:</Text>
                <Text style={styles.detailValue}>{selectedBin.capacity} Liters</Text>
              </View>
            )}
            
            {selectedBin.type && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Type:</Text>
                <Text style={styles.detailValue}>{selectedBin.type}</Text>
              </View>
            )}
            
            {selectedBin.status && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status:</Text>
                <Text style={styles.detailValue}>{selectedBin.status}</Text>
              </View>
            )}
            
            {selectedBin.registeredDate && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Registered:</Text>
                <Text style={styles.detailValue}>{formatFirebaseDate(selectedBin.registeredDate)}</Text>
              </View>
            )}
          </View>
        </>
      );
    } else {
      return (
        <>
          <View style={styles.headerRow}>
            <View style={styles.binMainInfo}>
              <Text style={styles.bottomSheetTitle}>
                Waste Bin Map
              </Text>
              <Text style={styles.noSelectionText}>
                Tap on a bin marker to view details
              </Text>
            </View>
            <TouchableOpacity onPress={toggleVisibility} style={styles.closeButton}>
              <Icon name="close" size={moderateScale(20)} color="#666" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.quickActions}>
            {quickActions.map((action, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.quickAction}
                onPress={() => handleAction(action.action)}
              >
                <Icon name={action.icon} size={moderateScale(24)} color="#00C853" />
                <Text style={styles.quickActionText}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* General information when no bin is selected */}
          <View style={styles.detailsSection}>
            <Text style={styles.sectionTitle}>Map Information</Text>
            <View style={styles.infoCard}>
              <Icon name="info" size={moderateScale(20)} color="#00C853" />
              <Text style={styles.infoText}>
                Select a bin on the map to view its details, fill level, and available actions.
              </Text>
            </View>
            
            <View style={styles.legendSection}>
              <Text style={styles.legendTitle}>Fill Level Legend</Text>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: getFillLevelColor('empty') }]} />
                <Text style={styles.legendText}>Empty (0-10%)</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: getFillLevelColor('quarter') }]} />
                <Text style={styles.legendText}>Quarter (11-35%)</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: getFillLevelColor('half') }]} />
                <Text style={styles.legendText}>Half (36-60%)</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: getFillLevelColor('three-quarter') }]} />
                <Text style={styles.legendText}>Three Quarter (61-85%)</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: getFillLevelColor('full') }]} />
                <Text style={styles.legendText}>Full (86-100%)</Text>
              </View>
            </View>
          </View>
        </>
      );
    }
  };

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
      <ScrollView style={styles.bottomSheetContent} showsVerticalScrollIndicator={false}>
        {renderBinContent()}
      </ScrollView>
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
    alignItems: 'flex-start',
    marginBottom: verticalScale(16),
  },
  binMainInfo: {
    flex: 1,
  },
  bottomSheetTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  noSelectionText: {
    fontSize: moderateScale(14),
    color: '#666',
    fontStyle: 'italic',
    marginTop: verticalScale(4),
  },
  fillLevelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  fillLevelIndicator: {
    width: scale(12),
    height: scale(12),
    borderRadius: scale(6),
    marginRight: scale(8),
  },
  fillLevelText: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  lastEmptied: {
    fontSize: moderateScale(12),
    color: '#888',
    fontStyle: 'italic',
  },
  closeButton: {
    padding: scale(4),
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: verticalScale(16),
    marginBottom: verticalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  quickAction: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionText: {
    marginTop: verticalScale(8),
    fontSize: moderateScale(12),
    color: '#333',
    textAlign: 'center',
  },
  detailsSection: {
    marginBottom: verticalScale(20),
  },
  sectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  detailLabel: {
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  detailValue: {
    fontSize: moderateScale(14),
    color: '#666',
    flex: 1.5,
    textAlign: 'right',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: scale(12),
    borderRadius: scale(8),
    marginBottom: verticalScale(16),
  },
  infoText: {
    fontSize: moderateScale(14),
    color: '#666',
    marginLeft: scale(8),
    flex: 1,
    lineHeight: moderateScale(20),
  },
  legendSection: {
    marginTop: verticalScale(8),
  },
  legendTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(8),
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(6),
  },
  legendDot: {
    width: scale(12),
    height: scale(12),
    borderRadius: scale(6),
    marginRight: scale(12),
  },
  legendText: {
    fontSize: moderateScale(13),
    color: '#666',
  },
});

export default BottomSheet;