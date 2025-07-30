import AsyncStorage from '@react-native-async-storage/async-storage';

// Method 1: Clear ALL AsyncStorage data
export const clearAllAsyncStorage = async () => {
  try {
    await AsyncStorage.clear();
    console.log('All AsyncStorage data cleared successfully');
  } catch (error) {
    console.error('Failed to clear AsyncStorage:', error);
  }
};

// Method 2: Remove specific keys
export const removeSpecificKeys = async (keysToRemove) => {
  try {
    await AsyncStorage.multiRemove(keysToRemove);
    console.log('Specific keys removed successfully:', keysToRemove);
  } catch (error) {
    console.error('Failed to remove specific keys:', error);
  }
};

// Method 3: Remove a single key
export const removeSingleKey = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
    console.log(`Key "${key}" removed successfully`);
  } catch (error) {
    console.error(`Failed to remove key "${key}":`, error);
  }
};

// Method 4: Clear and reset specific data (useful for logout)
export const clearUserData = async () => {
  try {
    const keysToKeep = ['seenModal']; // Keys you want to preserve
    const allKeys = await AsyncStorage.getAllKeys();
    const keysToRemove = allKeys.filter(key => !keysToKeep.includes(key));
    
    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
      console.log('User data cleared, preserved keys:', keysToKeep);
    }
  } catch (error) {
    console.error('Failed to clear user data:', error);
  }
};

// Method 5: Reset specific modal/onboarding flags
export const resetOnboardingFlags = async () => {
  try {
    const flagsToReset = ['seenModal'];
    await AsyncStorage.multiRemove(flagsToReset);
    console.log('Onboarding flags reset successfully');
  } catch (error) {
    console.error('Failed to reset onboarding flags:', error);
  }
};

// Method 6: Debug method to see all stored data
export const getAllAsyncStorageData = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const result = await AsyncStorage.multiGet(keys);
    
    console.log('All AsyncStorage data:');
    result.forEach(([key, value]) => {
      console.log(`${key}: ${value}`);
    });
    
    return result;
  } catch (error) {
    console.error('Failed to get AsyncStorage data:', error);
    return [];
  }
};

// Usage Examples:

// Example 1: Clear everything (use carefully!)
// clearAllAsyncStorage();

// Example 2: Remove specific keys
// removeSpecificKeys(['seenModal', 'userToken']);

// Example 3: Remove just the modal flag
// removeSingleKey('seenModal');

// Example 4: Clear user data but keep app settings
// clearUserData();

// Example 5: Reset onboarding to show modals again
// resetOnboardingFlags();

// Example 6: Debug - see what's stored
// getAllAsyncStorageData();