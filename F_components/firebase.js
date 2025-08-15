

import firebase from '@react-native-firebase/app'; // Import the core app instance
import firestore from '@react-native-firebase/firestore'; // Import the Firestore service
import '@react-native-firebase/auth'; // Import for side effects (registers the auth service)


// Get the default Firebase app instance (which is auto-initialized by the Expo plugin)
export const firebaseApp = firebase.app();




// Get the Firebase Auth instance from the default app
export const auth = firebaseApp.auth();
export const db = firebaseApp.firestore();



// You can export other Firebase services similarly if you use them:
// export const firestore = firebaseApp.firestore();
// export const storage = firebaseApp.storage();
// export const analytics = firebaseApp.analytics();


