import React, { useState } from 'react';
import { Modal, Text, View, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { scale, verticalScale } from 'react-native-size-matters';
import AsyncStorage from '@react-native-async-storage/async-storage';
import GuestHome from '../Guests/guestHome';

const WelcomeModal = ({ visible, onClose }) => {
    const [currentPage, setCurrentPage] = useState('start');
    const [user, setUser] = useState(null);


    const handleAuthSuccess = (userData) => {
    console.log('User authenticated:', userData);
    setUser(userData);
  };
    
    const markAsSeen = async () => {
        try {
            await AsyncStorage.setItem('seenModal', 'true');
        } catch (error) {
            console.error('Error saving modal status:', error);
        }
    };

    const handleGuest = async () => {
        console.log('Next button pressed');
        setCurrentPage('nextPage');
        console.log('Current page: nextPage');
        await markAsSeen();
    };

    const handleContinue = async () => {
        console.log('Continue as guest pressed');
        await markAsSeen();
        onClose();
    };

    // If we're on the next page, render GuestHome
    if (currentPage !== 'start') {
        return (
            <Modal visible={visible} animationType='slide' presentationStyle='pageSheet'>
                <GuestHome onAuthSuccess={handleAuthSuccess} />
            </Modal>
        );
    }

    // Default welcome screen
    return (
        <Modal visible={visible} animationType='slide' presentationStyle='pageSheet'>
            <View style={styles.overlay}>
                <StatusBar barStyle={"light-content"} />
                <FontAwesome5 name="recycle" size={60} color="#00D084" />
                <Text style={styles.title}>Welcome to the oSENSE APP</Text>
                <Text style={styles.subtitle}>
                    Smart waste management solutions for efficient collection and environmental sustainability
                </Text>

                <View style={styles.features}>
                    <View style={styles.featureItem}>
                        <MaterialIcons name="route" size={24} color={"#00D084"} />
                        <Text style={styles.featureText}>Smart Routing</Text>
                    </View>
                    <View style={styles.featureItem}>
                        <MaterialIcons name="monitor" size={24} color={"#00D084"} />
                        <Text style={styles.featureText}>Real-time Monitoring</Text>
                    </View>
                    <View style={styles.featureItem}>
                        <FontAwesome5 name="leaf" size={24} color={"#00D084"} />
                        <Text style={styles.featureText}>Eco-friendly</Text>
                    </View>
                </View>

                <TouchableOpacity style={styles.button} onPress={handleContinue}>
                    <Text style={styles.buttonText}>Get Started</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handleGuest}>
                    <Text style={styles.guestText}>Continue as Guest</Text>
                </TouchableOpacity>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: '#fffff0',
        justifyContent: "center",
        alignItems: 'center',
        padding: scale(10)
    },
    title: {
        color: '#000',
        fontSize: scale(30),
        fontWeight: 'bold',
        marginVertical: verticalScale(10),
        textAlign: "center"
    },
    subtitle: {
        color: '#000',
        fontSize: scale(15),
        textAlign: 'center',
        marginBottom: verticalScale(200)
    },
    features: {
        flexDirection: "row",
        justifyContent: "space-between",
        width: '100%',
        marginBottom: verticalScale(25)
    },
    featureItem: {
        alignItems: 'center',
        flex: 1,
    },
    featureText: {
        color: '#000',
        fontSize: scale(11),
        marginTop: verticalScale(5),
        textAlign: 'center',
    },
    button: {
        backgroundColor: '#00D084',
        paddingVertical: verticalScale(12),
        paddingHorizontal: scale(100),
        borderRadius: scale(8),
        marginBottom: verticalScale(10),
    },
    guestText: {
        color: '#888',
        textDecorationLine: 'underline',
        fontSize: scale(14)
    },
    buttonText: {
        color: '#000',
        fontWeight: "bold",
        textAlign: 'center',
        fontSize: scale(16)
    }
});

export default WelcomeModal;