import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Button, Text, StyleSheet } from 'react-native';


const clearAsyncStorage = async () => {
    try {
        await AsyncStorage.clear();
        console.log('AsyncStorage cleared successfully');
    } catch (error) {
        console.error('Error clearing AsyncStorage:', error);
    }
}

export default function App1() {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{fontSize: 20, fontStyle: "italic", fontWeight: "bold"}}>Clear</Text>
            <Button title="Clear Cache" onPress={clearAsyncStorage} style={styles.Button}/>
        </View>
    );
}

const styles = StyleSheet.create({
    "Button": {
        height: 10,
        width: 20,
        textAlign: "center"
    },
})






// You can call this function when needed, for example, on a "Clear Cache" button press
// <Button title="Clear Cache" onPress={clearAsyncStorage} />