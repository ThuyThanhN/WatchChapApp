import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  databaseURL: "https://app-chat-b2a19-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "app-chat-b2a19",
  storageBucket: "app-chat-b2a19.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
