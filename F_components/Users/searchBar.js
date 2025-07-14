import React, { useState, useRef, useEffect, forwardRef } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Text,
  FlatList,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const SEARCH_SUGGESTIONS = [
  'Register bin',
  'Bin details',
  'Account',
  'Pay bill',
  'Settings',
  'About',
  'Help',
  'Transactions',
  'Notifications',
];

const getDynamicSuggestions = (query) => {
  if (!query) return [];

  const lowerQuery = query.toLowerCase();
  const filtered = SEARCH_SUGGESTIONS.filter(suggestion =>
    suggestion.toLowerCase().includes(lowerQuery)
  );

  const exactMatches = filtered.filter(suggestion =>
    suggestion.toLowerCase().startsWith(lowerQuery)
  );

  const partialMatches = filtered.filter(suggestion =>
    !suggestion.toLowerCase().startsWith(lowerQuery)
  );

  return [...exactMatches, ...partialMatches];
};

const SearchBar = forwardRef(({ onNavigate, onSearchStateChange }, ref) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const inputRef = useRef(null);
  const isProcessingNavigation = useRef(false);

  useEffect(() => {
    if (ref) {
      ref.current = inputRef.current;
    }
  }, [ref]);

  useEffect(() => {
    if (onSearchStateChange) {
      onSearchStateChange(searchFocused);
    }
  }, [searchFocused, onSearchStateChange]);

  const filteredSuggestions = getDynamicSuggestions(searchQuery);

  const handleSearchNavigation = (query) => {
    const normalizedQuery = query.toLowerCase().trim();

    let navigationAction = null;

    switch (normalizedQuery) {
      case 'register bin':
        navigationAction = { type: 'menu', action: 'registerBin' };
        break;
      case 'bin details':
        console.log('Navigating to Bin Details');
        break;
      case 'account':
        navigationAction = { type: 'account', action: 'toggle' };
        break;
      case 'pay bill':
        navigationAction = { type: 'menu', action: 'payBill' };
        break;
      case 'settings':
        navigationAction = { type: 'menu', action: 'settings' };
        break;
      case 'about':
        navigationAction = { type: 'menu', action: 'about' };
        break;
      case 'help':
        navigationAction = { type: 'account', action: 'help' };
        break;
      case 'transactions':
        navigationAction = { type: 'account', action: 'transactions' };
        break;
      case 'notifications':
        navigationAction = { type: 'account', action: 'notifications' };
        break;
      default:
        console.log('No match found for:', query);
    }

    if (navigationAction && onNavigate) {
      onNavigate(navigationAction);
    }

    clearSearch();
  };

  const clearSearch = () => {
    setSearchQuery('');
    setShowSuggestions(false);
    setSearchFocused(false);
    Keyboard.dismiss();
  };

  const handleSuggestionPress = (suggestion) => {
    isProcessingNavigation.current = true;
    setSearchQuery(suggestion);
    setShowSuggestions(false);
    if (inputRef.current) inputRef.current.blur();
    Keyboard.dismiss();

    setTimeout(() => {
      setSearchFocused(false);
      handleSearchNavigation(suggestion);
      isProcessingNavigation.current = false;
    }, 100);
  };

  const handleSearchIconPress = () => {
    if (searchQuery.trim()) {
      isProcessingNavigation.current = true;
      if (inputRef.current) inputRef.current.blur();
      Keyboard.dismiss();

      setTimeout(() => {
        setSearchFocused(false);
        handleSearchNavigation(searchQuery);
        isProcessingNavigation.current = false;
      }, 100);
    } else {
      if (inputRef.current) inputRef.current.focus();
    }
  };

  const handleFocus = () => {
    setSearchFocused(true);
    if (searchQuery.length > 0) {
      setShowSuggestions(true);
    }
  };

  const handleBlur = () => {
    if (isProcessingNavigation.current) return;

    setTimeout(() => {
      if (!showSuggestions) {
        setSearchFocused(false);
      }
    }, 100);
  };

  const handleChangeText = (text) => {
    setSearchQuery(text);
    if (text.length > 0 && searchFocused) {
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleSubmitEditing = () => {
    if (searchQuery.trim()) {
      handleSearchNavigation(searchQuery);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={[styles.searchContainer, searchFocused && styles.searchContainerFocused]}>
        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder="Search..."
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onSubmitEditing={handleSubmitEditing}
          returnKeyType="search"
          blurOnSubmit={false}
        />

        {/* Search and close icons */}
        <View style={styles.iconRow}>
          <TouchableOpacity
            onPress={handleSearchIconPress}
            style={styles.searchIconContainer}
            activeOpacity={0.7}
          >
            <Icon
              name="search"
              size={moderateScale(20)}
              color={searchQuery.trim() ? '#00D084' : '#666'}
            />
          </TouchableOpacity>

          {(searchQuery !== '' || searchFocused) && (
            <TouchableOpacity
              onPress={clearSearch}
              style={styles.closeIconContainer}
              activeOpacity={0.7}
            >
              <Icon
                name="close"
                size={moderateScale(18)}
                color="#666"
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {showSuggestions && (
        <TouchableWithoutFeedback
          onPress={() => {
            setShowSuggestions(false);
            setSearchFocused(false);
            Keyboard.dismiss();
          }}
        >
          <View style={styles.fullScreenTouchable} />
        </TouchableWithoutFeedback>
      )}

      {showSuggestions && filteredSuggestions.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <FlatList
            data={filteredSuggestions}
            keyExtractor={(item, index) => index.toString()}
            keyboardShouldPersistTaps="always"
            showsVerticalScrollIndicator
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.suggestionItem}
                onPress={() => handleSuggestionPress(item)}
              >
                <Icon name="search" size={moderateScale(16)} color="#666" />
                <Text style={styles.suggestionText}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    flex: 1,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: scale(8),
    paddingHorizontal: scale(12),
    marginHorizontal: scale(4),
    borderWidth: 1,
    borderColor: 'transparent',
    elevation: 2,
  },
  searchContainerFocused: {
    borderColor: '#00D084',
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    paddingVertical: verticalScale(8),
    fontSize: moderateScale(16),
    color: '#333',
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIconContainer: {
    padding: scale(4),
    marginLeft: scale(4),
  },
  closeIconContainer: {
    padding: scale(4),
    marginLeft: scale(4),
  },
  suggestionsContainer: {
    position: 'absolute',
    top: verticalScale(48),
    left: scale(4),
    right: scale(4),
    backgroundColor: 'white',
    borderRadius: scale(8),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    maxHeight: verticalScale(180),
    elevation: 8,
    zIndex: 999,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  suggestionText: {
    marginLeft: scale(12),
    fontSize: moderateScale(16),
    color: '#333',
    flex: 1,
  },
  fullScreenTouchable: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
  },
});

export default SearchBar;
