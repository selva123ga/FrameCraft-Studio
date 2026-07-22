// Administrator Dashboard Controls - FrameCraft Studio
import { fAuth, fDb } from './firebase.js';

document.addEventListener("DOMContentLoaded", () => {
  fAuth.onAuthStateChanged(user => {
    if (!user) return;
    const role = localStorage.getItem('fc_user_role');
    if (role !== 'admin') {
      window.location.href = "../login.html";
      return;
    }
    
    initAdminDashboard();
  });
});

async function initAdminDashboard() {
  // Update header titles
  const nameEl = document.getElementById("admin-display-name");
  if (nameEl) nameEl.textContent = localStorage.getItem('fc_user_name') || "Administrator";
  
  const avatarEl = document.getElementById("admin-avatar");
  if (avatarEl) {
    const name = localStorage.getItem('fc_user_name') || "Administrator";
    avatarEl.textContent = name.charAt(0).toUpperCase();
  }

  const path = window.location.pathname;

  if (path.includes("dashboard.html")) {
    loadAnalyticsMetrics();
  } else if (path.includes("projects.html")) {
    loadAdminProjectsList();
  } else if (path.includes("clients.html")) {
    loadAdminClientsList();
  } else if (path.includes("editors.html")) {
    loadAdminEditorsList();
  } else if (path.includes("settings.html")) {
    loadAdminCMSSettings();
  }
}

// 1. Dashboard Metrics Loader
async function loadAnalyticsMetrics() {
  try {
    // Read all projects
    const projSnap = await fDb.getDocs('projects');
    const projects = projSnap.docs.map(d => d.data());

    // Read all clients
    const clientSnap = await fDb.getDocs('clients');
    const clientsCount = clientSnap.docs.length;

    // Read all editors
    const editorSnap = await fDb.getDocs('editors');
    const editorsCount = editorSnap.docs.length;

    // Revenue calculations
    const paymentsSnap = await fDb.getDocs('payments', [{ type: 'where', field: 'status', op: '==', value: 'paid' }]);
    const totalRevenue = paymentsSnap.docs.reduce((acc, d) => acc + d.data().amount, 0);

    const activeProjectsCount = projects.filter(p => p.status !== 'completed' && p.status !== 'pending').length;

    const elRev = document.getElementById("metric-admin-revenue");
    const elProj = document.getElementById("metric-admin-active-projects");
    const elClient = document.getElementById("metric-admin-clients");
    const elEditor = document.getElementById("metric-admin-editors");

    if (elRev) elRev.textContent = `$${totalRevenue.toLocaleString()}`;
    if (elProj) elProj.textContent = activeProjectsCount;
    if (elClient) elClient.textContent = clientsCount;
    if (elEditor) elEditor.textContent = editorsCount;

    // Load recent projects
    renderRecentProjectsTable(projects.slice(0, 5));
  } catch (err) {
    console.error("Analytics load error:", err);
  }
}

function renderRecentProjectsTable(projects) {
  const container = document.getElementById("admin-recent-projects-table");
  if (!container) return;

  if (projects.length === 0) {
    container.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No system projects found.</td></tr>`;
    return;
  }

  container.innerHTML = projects.map(p => `
    <tr>
      <td><strong>${p.title}</strong></td>
      <td>${p.serviceType}</td>
      <td><span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span></td>
      <td>$${p.budget}</td>
      <td>${new Date(p.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

// 2. Global Projects Tracker with Editor Assignments
async function loadAdminProjectsList() {
  const container = document.getElementById("admin-projects-list-table");
  if (!container) return;

  try {
    const projSnap = await fDb.getDocs('projects');
    const projects = projSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    const editorSnap = await fDb.getDocs('editors');
    const editors = editorSnap.docs.map(d => ({ id: d.id, displayName: d.data().uid })); // Simplified mock mapping
    
    // Resolve editor display names mapping
    const usersSnap = await fDb.getDocs('users', [{ type: 'where', field: 'role', op: '==', value: 'editor' }]);
    const usersList = usersSnap.docs.map(d => d.data());

    if (projects.length === 0) {
      container.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No projects found.</td></tr>`;
      return;
    }

    container.innerHTML = projects.map(p => {
      const editorAssigned = usersList.find(u => u.uid === p.editorId);
      const editorName = editorAssigned ? editorAssigned.displayName : "Unassigned";

      // Render assign dropdown option lists
      const dropdownOptions = usersList.map(ed => `
        <option value="${ed.uid}" ${p.editorId === ed.uid ? 'selected' : ''}>${ed.displayName}</option>
      `).join('');

      return `
        <tr>
          <td><strong>${p.title}</strong></td>
          <td>$${p.budget}</td>
          <td><span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span></td>
          <td>
            <select class="form-control assign-editor-dropdown" data-id="${p.id}" style="padding: 6px 12px; font-size: 13px; width: 180px; height: auto;">
              <option value="">-- Assign Editor --</option>
              ${dropdownOptions}
            </select>
          </td>
          <td>${new Date(p.deadline).toLocaleDateString()}</td>
          <td>
            <button class="btn btn-secondary btn-delete-project" data-id="${p.id}" style="padding: 5px 10px; font-size: 12px; border-color: rgba(239, 68, 68, 0.3); color: #ef4444;"><i class="fas fa-trash-alt"></i></button>
          </td>
        </tr>
      `;
    }).join('');

    // Attach listeners
    setupProjectAdminActions();
  } catch (err) {
    console.error(err);
  }
}

function setupProjectAdminActions() {
  // Update assignments
  document.querySelectorAll(".assign-editor-dropdown").forEach(dropdown => {
    dropdown.addEventListener("change", async () => {
      const projectId = dropdown.dataset.id;
      const editorId = dropdown.value;

      try {
        const updates = { editorId };
        if (editorId) {
          updates.status = 'assigned';
        } else {
          updates.status = 'pending';
        }

        await fDb.updateDoc('projects', projectId, updates);
        
        // Trigger notification to Editor
        if (editorId) {
          await fDb.addDoc('notifications', {
            userId: editorId,
            title: 'New Project Assigned',
            message: 'You have been assigned to edit a new project. Check your assigned list.',
            read: false,
            createdAt: new Date().toISOString()
          });
        }

        alert("Project assignment updated successfully!");
        loadAdminProjectsList();
      } catch (err) {
        console.error(err);
      }
    });
  });

  // Delete project
  document.querySelectorAll(".btn-delete-project").forEach(btn => {
    btn.addEventListener("click", async () => {
      if (!confirm("Are you sure you want to delete this project permanently?")) return;
      const id = btn.dataset.id;
      try {
        // Mock db delete or delete update
        const coll = JSON.parse(localStorage.getItem('fc_coll_projects') || '[]');
        const filtered = coll.filter(item => item.id !== id);
        localStorage.setItem('fc_coll_projects', JSON.stringify(filtered));
        alert("Project deleted successfully!");
        loadAdminProjectsList();
      } catch (err) {
        console.error(err);
      }
    });
  });
}

// 3. Clients database list load
async function loadAdminClientsList() {
  const container = document.getElementById("admin-clients-table-body");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('users', [{ type: 'where', field: 'role', op: '==', value: 'client' }]);
    const clients = snap.docs.map(d => d.data());

    if (clients.length === 0) {
      container.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No client records found.</td></tr>`;
      return;
    }

    container.innerHTML = clients.map(c => `
      <tr>
        <td><strong>${c.displayName}</strong></td>
        <td>${c.email}</td>
        <td>Client</td>
        <td>${new Date(c.createdAt || Date.now()).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 4. Editor Roster database list load
async function loadAdminEditorsList() {
  const container = document.getElementById("admin-editors-table-body");
  if (!container) return;

  try {
    const usersSnap = await fDb.getDocs('users', [{ type: 'where', field: 'role', op: '==', value: 'editor' }]);
    const editorsList = usersSnap.docs.map(d => d.data());

    if (editorsList.length === 0) {
      container.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No editor records found.</td></tr>`;
      return;
    }

    container.innerHTML = editorsList.map(e => `
      <tr>
        <td><strong>${e.displayName}</strong></td>
        <td>${e.email}</td>
        <td>Editor</td>
        <td>${new Date(e.createdAt || Date.now()).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 5. Landing Page CMS settings
async function loadAdminCMSSettings() {
  const form = document.getElementById("cms-settings-form");
  if (!form) return;

  try {
    const cmsSnap = await fDb.getDoc('settings', 'homepage');
    if (cmsSnap.exists()) {
      const data = cmsSnap.data();
      document.getElementById("cms-hero-title").value = data.heroTitle || "";
      document.getElementById("cms-hero-subtitle").value = data.heroSub || "";
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const feedback = document.getElementById("form-feedback-cms");
      const heroTitle = document.getElementById("cms-hero-title").value;
      const heroSub = document.getElementById("cms-hero-subtitle").value;

      try {
        await fDb.setDoc('settings', 'homepage', { heroTitle, heroSub });
        
        if (feedback) {
          feedback.className = "form-feedback success";
          feedback.innerHTML = `<i class="fas fa-check-circle"></i> CMS updated. Homepage settings modified successfully!`;
          feedback.style.display = "flex";
        }
      } catch (err) {
        if (feedback) {
          feedback.className = "form-feedback error";
          feedback.innerHTML = `<i class="fas fa-exclamation-triangle"></i> CMS update failed: ${err.message}`;
          feedback.style.display = "flex";
        }
      }
    });
  } catch (err) {
    console.error(err);
  }
}
export { initAdminDashboard };
