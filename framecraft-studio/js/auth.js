// Authentication & Role-Based Access Control - FrameCraft Studio
import { fAuth, fDb } from './firebase.js';

// Monitor auth status and redirect if necessary
export function initAuthProtection() {
  fAuth.onAuthStateChanged(async (user) => {
    const path = window.location.pathname;
    
    // Check if on portal pages
    const isLoginPage = path.includes("login.html");
    const isRegisterPage = path.includes("register.html");
    const isRecoveryPage = path.includes("forgot-password.html");
    const isPortalPage = isLoginPage || isRegisterPage || isRecoveryPage;
    
    // Check dashboard folders
    const isAdminArea = path.includes("/admin/");
    const isClientArea = path.includes("/client/");
    const isEditorArea = path.includes("/editor/");
    const isDashboardArea = isAdminArea || isClientArea || isEditorArea;

    if (user) {
      // User is logged in, fetch user details
      try {
        const userDoc = await fDb.getDoc('users', user.uid);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const role = userData.role;
          
          // Store user info in session/local storage for synchronous check
          localStorage.setItem('fc_user_role', role);
          localStorage.setItem('fc_user_name', userData.displayName);
          
          if (isPortalPage) {
            // Redirect from login/register to their dashboard
            redirectToDashboard(role);
          } else if (isAdminArea && role !== 'admin') {
            redirectToDashboard(role);
          } else if (isClientArea && role !== 'client') {
            redirectToDashboard(role);
          } else if (isEditorArea && role !== 'editor') {
            redirectToDashboard(role);
          }
        } else {
          console.error("User node not found in database.");
          if (isDashboardArea) {
            window.location.href = "../login.html";
          }
        }
      } catch (err) {
        console.error("Error retrieving user details.", err);
      }
    } else {
      // User is logged out
      localStorage.removeItem('fc_user_role');
      localStorage.removeItem('fc_user_name');
      
      // If user is inside any dashboard folder, redirect to login
      if (isDashboardArea) {
        // Adjust path based on depth
        const prefix = (isAdminArea || isClientArea || isEditorArea) ? "../" : "";
        window.location.href = `${prefix}login.html`;
      }
    }
  });
}

function redirectToDashboard(role) {
  const path = window.location.pathname;
  let prefix = "";
  if (path.includes("/admin/") || path.includes("/client/") || path.includes("/editor/")) {
    prefix = "../";
  }
  
  if (role === 'admin') {
    window.location.href = `${prefix}admin/dashboard.html`;
  } else if (role === 'client') {
    window.location.href = `${prefix}client/dashboard.html`;
  } else if (role === 'editor') {
    window.location.href = `${prefix}editor/dashboard.html`;
  }
}

// Perform Registration
export async function registerUser(email, password, displayName, role) {
  try {
    const cred = await fAuth.signUp(email, password, displayName, role);
    return cred;
  } catch (error) {
    console.error("Registration error:", error);
    throw error;
  }
}

// Perform Login
export async function loginUser(email, password) {
  try {
    const cred = await fAuth.signIn(email, password);
    return cred;
  } catch (error) {
    console.error("Login error:", error);
    throw error;
  }
}

// Perform Sign Out
export async function logoutUser() {
  try {
    await fAuth.signOut();
    const path = window.location.pathname;
    const prefix = (path.includes("/admin/") || path.includes("/client/") || path.includes("/editor/")) ? "../" : "";
    window.location.href = `${prefix}index.html`;
  } catch (error) {
    console.error("Sign out error:", error);
  }
}

// Perform Forgot Password
export async function sendPasswordRecovery(email) {
  try {
    await fAuth.sendPasswordReset(email);
  } catch (error) {
    console.error("Forgot password error:", error);
    throw error;
  }
}

// Auto run auth protection on module load
initAuthProtection();
