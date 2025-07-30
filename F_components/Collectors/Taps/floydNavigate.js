import React from 'react';
import { View, Text } from 'react-native';

const App = () => {
  return (
    <View>
      <Text style={styles.container} >NEW PAGE</Text>
    </View>
  );
};

export default App;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
})


// App.js or your main navigation component