# FrameCraft Studio

FrameCraft Studio is a premium, production-ready web application for a high-end video editing agency. Built with HTML5, CSS3, and ES6 Javascript on the frontend, and backed by Firebase Authentication, Cloud Firestore, and Firebase Storage on the backend.

It features role-based client, editor, and administrator interfaces wrapped in a luxury dark-theme design with responsive glassmorphism, glowing micro-animations, statistics counters, and custom charts.

## Directory Structure

```
framecraft-studio/
├── index.html               # Landing Hero page
├── about.html               # About & Team
├── services.html            # Video editing packages
├── portfolio.html           # Interactive video filter grid
├── pricing.html             # Tiers & calculator
├── contact.html             # Client briefing intake
├── login.html               # Unified auth page
├── register.html            # Sign-up page (Client/Editor)
├── forgot-password.html     # Auth recovery
├── admin/                   # Admin pages
│   ├── dashboard.html       # Metrics & assignment
│   ├── projects.html        # Status tracker
│   ├── clients.html         # Client database
│   ├── editors.html         # Editor roster
│   └── settings.html        # App content CMS manager
├── client/                  # Client pages
│   ├── dashboard.html       # Overview & project upload
│   ├── projects.html        # Submissions list
│   ├── payments.html        # Billing tracker
│   └── profile.html         # Settings & company details
├── editor/                  # Editor pages
│   ├── dashboard.html       # Availability & metrics
│   ├── assigned-projects.html # Delivery workbench
│   ├── earnings.html        # Payout history
│   └── portfolio.html       # Editor self-showcase
├── css/                     # Styling
│   ├── style.css            # Base design, variables
│   ├── dashboard.css        # Card grids, workflows, tables
│   ├── animations.css       # Glows, parallax, fade-ins
│   ├── responsive.css       # Mobile adapters
│   └── login.css            # Portal form layouts
├── js/                      # Scripting modules
│   ├── firebase.js          # DB client initialization
│   ├── auth.js              # State changes, roles redirects
│   ├── script.js            # Shared UI, headers, loaders
│   ├── animations.js        # Counters, dynamic parallax
│   ├── portfolio.js         # Lazy loads, filters, modal players
│   ├── client.js            # Client-side submissions logic
│   ├── editor.js            # Editor workflows logic
│   └── admin.js             # Analytics, user grids, system configs
├── firebase.json            # Hosting routing configurations
└── .firestore.rules         # Security access rules
```

## Setup Instructions

### 1. Firebase Project Setup
1. Create a Firebase project at the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** and activate the **Email/Password** and **Google** sign-in providers.
3. Enable **Cloud Firestore** in test or production mode (the security rules are provided in `.firestore.rules`).
4. Enable **Firebase Storage** to store final deliverables.
5. Create a Web App within your Firebase project and copy the configuration snippet.

### 2. Configure Credentials
Update the Firebase configuration in `js/firebase.js`:
```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Deploy
Install Firebase CLI tools:
```bash
npm install -g firebase-tools
```
Login and select your project:
```bash
firebase login
firebase use --add
```
Deploy the project hosting and database rules:
```bash
firebase deploy
```
*Note: Firestore requires composite indexes for sorting operations on complex filters (e.g. tracking projects by client and status sorted by creation date). Check your browser console when querying to copy the automatically generated link to create these indexes.*
