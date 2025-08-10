import 'dotenv/config';

export default {
  expo: {
    name: "ONT",
    slug: "binApp",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/ONT.png",
    userInterfaceStyle: "light",
    newArchEnabled: false,
    splash: {
      image: "./assets/ONT_1.png",
      resizeMode: "contain",
      backgroundColor: "#fffff0"
    },
    ios: {
      supportsTablet: true,
      //googleServicesFile: "./GoogleService-Info.plist",
      bundleIdentifier: "oSense",
      config: {
        googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/ONT.png",
        backgroundColor: "#ffffff",
        resizeMode: "contain"
      },
      edgeToEdgeEnabled: true,
      package: "oSense.app",
      googleServicesFile: "./google-services.json",
      config: {
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_API_KEY
        }
      },
      permissions: [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "INTERNET",
        "ACCESS_NETWORK_STATE",
        "POST_NOTIFICATIONS",
        "FOREGROUND_SERVICE",
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE",
        "RECEIVE_BOOT_COMPLETED",
        "VIBRATE",
        "WAKE_LOCK",
        "RECEIVE_BOOT_COMPLETED"
      ],
      extraMavenRepos: [
        {
          url: "https://api.mapbox.com/downloads/v2/releases/maven",
          credentials: {
            username: "mapbox",
            password: process.env.MAPBOX_DOWNLOAD_TOKEN
          }
        }
      ],
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      eas: {
        projectId: "047377ed-c25d-4949-9a0e-225139e75108"
      },
      firebase: {
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID,
        measurementId: process.env.FIREBASE_MEASUREMENT_ID
      }
    },
    plugins: [
      "@react-native-firebase/app",
      "@react-native-firebase/auth",
       [
        "@rnmapbox/maps",
        {
          "RNMapboxMapsDownloadToken": process.env.MAPBOX_DOWNLOAD_TOKEN        
        }
      ],
      [
        "expo-location",
        {
          "locationWhenInUsePermission": "Allow ONT to use your location."
        }
      ],
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#ffffff",
          "sounds": [
            "./assets/sounds/notification.mp3"
          ]
        }
      ],
      [
        "expo-build-properties",
        {
          "android": {
            "compileSdkVersion": 35,
            "targetSdkVersion": 35,
            "buildToolsVersion": "35.0.0",
            "kotlinVersion": "2.0.21"
          }
        }
      ]
    ]
  }
};