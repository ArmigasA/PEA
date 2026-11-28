import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
const firebaseConfig={apiKey:'AIzaSyBwh0Q33XOipGmxwK1mAHLeOt97Z5ehYT8',authDomain:'registro-pea.firebaseapp.com',projectId:'registro-pea',messagingSenderId:'203315680971',appId:'1:203315680971:web:afd8cf1ff367b5bb0d2d4e',measurementId:'G-BE4V80Z3ZF'};
export const app=initializeApp(firebaseConfig);
// Add the public reCAPTCHA Enterprise site key from Firebase App Check to enable attestation.
// App Check enforcement must also be enabled for Authentication/Firestore in Firebase Console.
const appCheckSiteKey='';
export const appCheck=appCheckSiteKey?initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(appCheckSiteKey),isTokenAutoRefreshEnabled:true}):null;
export const auth=getAuth(app);
export const db=getFirestore(app);
export const fcmVapidKey='BOYWlLt8T-0oWZSSJBqYVGIi2k-IXJOJeHn69U9giVF-K433F-zhWCCDkcISfYSu26UYz_Rsv2GATnNd2Lde8JE';


