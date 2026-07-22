// Firebase Initialization & Modular Service Config - FrameCraft Studio
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
  getStorage, 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

// Firebase Configuration Block
// Replace these placeholders with your actual Firebase project settings.
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Check if credentials are still placeholder values to decide fallback mode
const isMockMode = !firebaseConfig.apiKey || firebaseConfig.apiKey.includes("YOUR_");

let app, auth, db, storage;

if (!isMockMode) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
    console.log("FrameCraft Studio: Firebase Services Initialized Successfully.");
  } catch (error) {
    console.error("Firebase initialization failed. Falling back to local sandbox storage.", error);
  }
} else {
  console.log("FrameCraft Studio: Running in Mock Sandbox Mode. Data persisted in LocalStorage.");
}

// === Sandbox Mock Database Implementation ===
const mockAuth = {
  currentUser: JSON.parse(localStorage.getItem('fc_current_user') || 'null'),
  onAuthStateChangedCallbacks: [],
  onAuthStateChanged(callback) {
    this.onAuthStateChangedCallbacks.push(callback);
    callback(this.currentUser);
    return () => {
      this.onAuthStateChangedCallbacks = this.onAuthStateChangedCallbacks.filter(cb => cb !== callback);
    };
  },
  async signIn(email, password) {
    const users = JSON.parse(localStorage.getItem('fc_users') || '[]');
    const user = users.find(u => u.email === email);
    if (!user) throw new Error("User not found.");
    if (user.password && user.password !== password) throw new Error("Incorrect password.");
    this.currentUser = { uid: user.uid, email: user.email, displayName: user.displayName, role: user.role };
    localStorage.setItem('fc_current_user', JSON.stringify(this.currentUser));
    this.onAuthStateChangedCallbacks.forEach(cb => cb(this.currentUser));
    return { user: this.currentUser };
  },
  async signUp(email, password, displayName, role) {
    const users = JSON.parse(localStorage.getItem('fc_users') || '[]');
    if (users.find(u => u.email === email)) throw new Error("Email already registered.");
    const uid = 'usr_' + Math.random().toString(36).substr(2, 9);
    const newUser = { uid, email, displayName, role, password, createdAt: new Date().toISOString() };
    users.push(newUser);
    localStorage.setItem('fc_users', JSON.stringify(users));
    
    // Save to users collection
    mockDb.setDoc('users', uid, { uid, email, displayName, role, createdAt: newUser.createdAt });
    
    // Setup role specific profiles
    if (role === 'client') {
      mockDb.setDoc('clients', uid, { uid, companyName: displayName + " Corp", phone: "", avatarUrl: "" });
    } else if (role === 'editor') {
      mockDb.setDoc('editors', uid, { uid, skills: ["General Editing"], availability: true, rating: 5.0, earningsTotal: 0 });
    }
    
    this.currentUser = { uid, email, displayName, role };
    localStorage.setItem('fc_current_user', JSON.stringify(this.currentUser));
    this.onAuthStateChangedCallbacks.forEach(cb => cb(this.currentUser));
    return { user: this.currentUser };
  },
  async signOut() {
    this.currentUser = null;
    localStorage.removeItem('fc_current_user');
    this.onAuthStateChangedCallbacks.forEach(cb => cb(null));
  },
  async sendPasswordReset(email) {
    const users = JSON.parse(localStorage.getItem('fc_users') || '[]');
    const user = users.find(u => u.email === email);
    if (!user) throw new Error("Email not found.");
    console.log(`Mock reset password email sent to ${email}`);
    return true;
  }
};

const mockDb = {
  getCollection(collName) {
    return JSON.parse(localStorage.getItem(`fc_coll_${collName}`) || '[]');
  },
  saveCollection(collName, data) {
    localStorage.setItem(`fc_coll_${collName}`, JSON.stringify(data));
  },
  async getDoc(collName, docId) {
    const coll = this.getCollection(collName);
    const doc = coll.find(d => d.id === docId);
    return {
      exists: () => !!doc,
      data: () => doc ? doc.data : null
    };
  },
  async setDoc(collName, docId, data) {
    const coll = this.getCollection(collName);
    const existingIndex = coll.findIndex(d => d.id === docId);
    if (existingIndex > -1) {
      coll[existingIndex].data = { ...coll[existingIndex].data, ...data };
    } else {
      coll.push({ id: docId, data });
    }
    this.saveCollection(collName, coll);
  },
  async addDoc(collName, data) {
    const id = collName.substr(0, 3) + '_' + Math.random().toString(36).substr(2, 9);
    await this.setDoc(collName, id, { ...data, id });
    return { id };
  },
  async updateDoc(collName, docId, data) {
    await this.setDoc(collName, docId, data);
  },
  async getDocs(collName, queryConstraints = []) {
    let coll = this.getCollection(collName).map(d => ({ id: d.id, ...d.data }));
    
    // Apply mock where queries
    queryConstraints.forEach(constraint => {
      if (constraint.type === 'where') {
        const { field, op, value } = constraint;
        coll = coll.filter(item => {
          if (op === '==') return item[field] === value;
          if (op === '!=') return item[field] !== value;
          if (op === 'array-contains') return Array.isArray(item[field]) && item[field].includes(value);
          return true;
        });
      }
    });
    
    return {
      docs: coll.map(doc => ({
        id: doc.id,
        data: () => doc
      }))
    };
  }
};

const mockStorage = {
  async upload(file) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(`https://example.com/mock-storage/${file.name}`);
      }, 800);
    });
  }
};

// Seed mock database if empty
function seedMockDatabase() {
  if (localStorage.getItem('fc_db_seeded')) return;
  
  // Seed Users
  const users = [
    { uid: "admin_1", email: "admin@framecraft.com", displayName: "Alex Admin", role: "admin", password: "password123" },
    { uid: "client_1", email: "client@framecraft.com", displayName: "John Client", role: "client", password: "password123" },
    { uid: "editor_1", email: "editor@framecraft.com", displayName: "Sarah Editor", role: "editor", password: "password123" }
  ];
  localStorage.setItem('fc_users', JSON.stringify(users));
  
  // Set in Collections
  users.forEach(u => {
    mockDb.setDoc('users', u.uid, { uid: u.uid, email: u.email, displayName: u.displayName, role: u.role, createdAt: new Date().toISOString() });
  });
  
  mockDb.setDoc('clients', 'client_1', { uid: 'client_1', companyName: "TechVibe Media", phone: "+1 (555) 019-2834", avatarUrl: "" });
  mockDb.setDoc('editors', 'editor_1', { uid: 'editor_1', skills: ["YouTube Editing", "Color Grading", "Motion Graphics"], availability: true, rating: 4.8, earningsTotal: 1250 });
  
  // Seed Projects
  mockDb.setDoc('projects', 'proj_1', {
    projectId: 'proj_1',
    clientId: 'client_1',
    editorId: 'editor_1',
    title: 'Cinematic Tech Review',
    description: 'A 10-minute cinematic overview of the latest VR hardware. Needs color grading and fast pacing.',
    serviceType: 'YouTube Editing',
    budget: 450,
    deadline: new Date(Date.now() + 86400000 * 3).toISOString(),
    driveLink: 'https://drive.google.com/drive/folders/mock',
    dropboxLink: '',
    status: 'in_progress',
    previewUrl: null,
    finalUrl: null,
    createdAt: new Date().toISOString()
  });

  mockDb.setDoc('projects', 'proj_2', {
    projectId: 'proj_2',
    clientId: 'client_1',
    editorId: null,
    title: 'Instagram Reels Campaign',
    description: 'Batch of 5 cinematic promotional reels for SaaS landing page onboarding.',
    serviceType: 'Instagram Reels',
    budget: 250,
    deadline: new Date(Date.now() + 86400000 * 5).toISOString(),
    driveLink: '',
    dropboxLink: 'https://dropbox.com/sh/mock',
    status: 'pending',
    previewUrl: null,
    finalUrl: null,
    createdAt: new Date().toISOString()
  });
  
  // Seed Payments
  mockDb.setDoc('payments', 'pay_1', { paymentId: 'pay_1', projectId: 'proj_1', clientId: 'client_1', amount: 450, status: 'paid', createdAt: new Date().toISOString() });
  mockDb.setDoc('payments', 'pay_2', { paymentId: 'pay_2', projectId: 'proj_2', clientId: 'client_1', amount: 250, status: 'pending', createdAt: new Date().toISOString() });

  // Seed Notifications
  mockDb.setDoc('notifications', 'notif_1', { notificationId: 'notif_1', userId: 'client_1', title: 'Project Assigned', message: 'Your project "Cinematic Tech Review" has been assigned to Sarah Editor.', read: false, createdAt: new Date().toISOString() });
  mockDb.setDoc('notifications', 'notif_2', { notificationId: 'notif_2', userId: 'editor_1', title: 'New Job Assigned', message: 'You have been assigned to edit "Cinematic Tech Review". Check your project portal.', read: false, createdAt: new Date().toISOString() });

  // Seed Settings
  mockDb.setDoc('settings', 'homepage', { heroTitle: "Cinematic Editing.", heroSub: "We transform raw footages into masterpieces. Partner with premium editors built for professional brands." });

  // Seed Portfolio
  const portfolioSeed = [
    { id: 'port_1', title: 'Apex Legend Motion Graphics', category: 'Motion Graphics', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-gaming-video-trailer-cinematic-intro-41484-large.mp4', likes: 142, shares: 32 },
    { id: 'port_2', title: 'Luxury Travel Vlog - Bali', category: 'Color Grading', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-summer-travel-vlog-cinematic-shots-41477-large.mp4', likes: 255, shares: 89 },
    { id: 'port_3', title: 'Product Launch Reveal', category: 'Corporate Videos', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-minimalistic-technology-product-promo-41481-large.mp4', likes: 98, shares: 14 }
  ];
  portfolioSeed.forEach(p => {
    mockDb.setDoc('portfolio', p.id, p);
  });
  
  localStorage.setItem('fc_db_seeded', 'true');
}

if (isMockMode) {
  seedMockDatabase();
}

// === Consolidated SDK Exports ===
export const fAuth = isMockMode ? mockAuth : {
  currentUser: null,
  onAuthStateChanged(callback) {
    return onAuthStateChanged(auth, (user) => {
      this.currentUser = user;
      callback(user);
    });
  },
  async signIn(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  },
  async signUp(email, password, displayName, role) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;
    // Set Firestore user node
    await setDoc(doc(db, "users", uid), { uid, email, displayName, role, createdAt: new Date().toISOString() });
    
    if (role === 'client') {
      await setDoc(doc(db, "clients", uid), { uid, companyName: displayName + " Corp", phone: "", avatarUrl: "" });
    } else if (role === 'editor') {
      await setDoc(doc(db, "editors", uid), { uid, skills: ["General Editing"], availability: true, rating: 5.0, earningsTotal: 0 });
    }
    return cred;
  },
  async signOut() {
    return signOut(auth);
  },
  async sendPasswordReset(email) {
    return sendPasswordResetEmail(auth, email);
  }
};

export const fDb = isMockMode ? mockDb : {
  async getDoc(collName, docId) {
    return getDoc(doc(db, collName, docId));
  },
  async setDoc(collName, docId, data) {
    return setDoc(doc(db, collName, docId), data, { merge: true });
  },
  async addDoc(collName, data) {
    return addDoc(collection(db, collName), data);
  },
  async updateDoc(collName, docId, data) {
    return updateDoc(doc(db, collName, docId), data);
  },
  async getDocs(collName, queryConstraints = []) {
    let q = collection(db, collName);
    const firestoreConstraints = [];
    queryConstraints.forEach(c => {
      if (c.type === 'where') {
        firestoreConstraints.push(where(c.field, c.op, c.value));
      } else if (c.type === 'orderBy') {
        firestoreConstraints.push(orderBy(c.field, c.direction));
      }
    });
    if (firestoreConstraints.length > 0) {
      q = query(q, ...firestoreConstraints);
    }
    return getDocs(q);
  }
};

export const fStorage = isMockMode ? mockStorage : {
  async upload(file) {
    const pathRef = ref(storage, `uploads/${Date.now()}_${file.name}`);
    await uploadBytes(pathRef, file);
    return getDownloadURL(pathRef);
  }
};

export { isMockMode };
