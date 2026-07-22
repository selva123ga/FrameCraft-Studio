// Client Portal Dashboard Logic - FrameCraft Studio
import { fAuth, fDb, fStorage } from './firebase.js';

document.addEventListener("DOMContentLoaded", () => {
  // Protect route
  fAuth.onAuthStateChanged(user => {
    if (!user) return;
    const role = localStorage.getItem('fc_user_role');
    if (role !== 'client') {
      window.location.href = "../login.html";
      return;
    }
    
    // Initialize Dashboard UI Components
    initClientDashboard(user.uid);
  });
});

async function initClientDashboard(uid) {
  // Update header UI with user name
  const nameEl = document.getElementById("client-display-name");
  if (nameEl) nameEl.textContent = localStorage.getItem('fc_user_name') || "Client";
  
  const avatarEl = document.getElementById("client-avatar");
  if (avatarEl) {
    const name = localStorage.getItem('fc_user_name') || "Client";
    avatarEl.textContent = name.charAt(0).toUpperCase();
  }

  // Load dashboards based on page context
  const path = window.location.pathname;
  
  if (path.includes("dashboard.html")) {
    loadOverviewStats(uid);
    setupProjectSubmission(uid);
    loadClientNotifications(uid);
  } else if (path.includes("projects.html")) {
    loadClientProjects(uid);
  } else if (path.includes("payments.html")) {
    loadClientPayments(uid);
  } else if (path.includes("profile.html")) {
    loadClientProfile(uid);
  }
}

// 1. Load Overview Metrics
async function loadOverviewStats(uid) {
  try {
    const snap = await fDb.getDocs('projects', [{ type: 'where', field: 'clientId', op: '==', value: uid }]);
    const projects = snap.docs.map(d => d.data());
    
    const countTotal = projects.length;
    const countPending = projects.filter(p => p.status === 'pending').length;
    const countActive = projects.filter(p => p.status === 'assigned' || p.status === 'in_progress' || p.status === 'review').length;
    const countCompleted = projects.filter(p => p.status === 'completed').length;
    
    const elTotal = document.getElementById("metric-total-projects");
    const elPending = document.getElementById("metric-pending-projects");
    const elActive = document.getElementById("metric-active-projects");
    const elCompleted = document.getElementById("metric-completed-projects");
    
    if (elTotal) elTotal.textContent = countTotal;
    if (elPending) elPending.textContent = countPending;
    if (elActive) elActive.textContent = countActive;
    if (elCompleted) elCompleted.textContent = countCompleted;
    
    // Render brief projects list on overview
    renderOverviewProjectList(projects.slice(0, 5));
  } catch (err) {
    console.error("Overview load error:", err);
  }
}

function renderOverviewProjectList(projects) {
  const container = document.getElementById("client-recent-projects-table");
  if (!container) return;
  
  if (projects.length === 0) {
    container.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No projects created yet.</td></tr>`;
    return;
  }
  
  container.innerHTML = projects.map(p => `
    <tr>
      <td><strong>${p.title}</strong></td>
      <td>${p.serviceType}</td>
      <td><span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span></td>
      <td>$${p.budget}</td>
    </tr>
  `).join('');
}

// 2. Project submission form logic
function setupProjectSubmission(uid) {
  const form = document.getElementById("new-project-form");
  const dropzone = document.getElementById("upload-dropzone");
  const fileInput = document.getElementById("file-input");
  let selectedFile = null;

  if (dropzone && fileInput) {
    // Dropzone interaction hooks
    dropzone.addEventListener("click", () => fileInput.click());
    
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("dragover");
    });
    
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      if (e.dataTransfer.files.length > 0) {
        selectedFile = e.dataTransfer.files[0];
        updateDropzoneLabel();
      }
    });

    fileInput.addEventListener("change", () => {
      if (fileInput.files.length > 0) {
        selectedFile = fileInput.files[0];
        updateDropzoneLabel();
      }
    });
  }

  function updateDropzoneLabel() {
    const textEl = dropzone.querySelector(".upload-text");
    if (textEl && selectedFile) {
      textEl.innerHTML = `Selected File: <span>${selectedFile.name}</span>`;
    }
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const feedback = document.getElementById("form-feedback-project");
      if (feedback) {
        feedback.className = "form-feedback";
        feedback.style.display = "none";
      }

      const submitBtn = form.querySelector("button[type='submit']");
      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Submitting...`;

      try {
        const title = document.getElementById("proj-title").value;
        const description = document.getElementById("proj-desc").value;
        const serviceType = document.getElementById("proj-service").value;
        const budget = parseInt(document.getElementById("proj-budget").value);
        const deadline = document.getElementById("proj-deadline").value;
        const driveLink = document.getElementById("proj-drive").value;
        const dropboxLink = document.getElementById("proj-dropbox").value;

        let fileUrl = null;
        if (selectedFile) {
          fileUrl = await fStorage.upload(selectedFile);
        }

        const projectPayload = {
          clientId: uid,
          editorId: null,
          title,
          description,
          serviceType,
          budget,
          deadline: new Date(deadline).toISOString(),
          driveLink,
          dropboxLink,
          fileUrl,
          status: 'pending',
          previewUrl: null,
          finalUrl: null,
          createdAt: new Date().toISOString()
        };

        // Add doc
        const docRef = await fDb.addDoc('projects', projectPayload);
        
        // Add pending payment trigger
        await fDb.addDoc('payments', {
          projectId: docRef.id,
          clientId: uid,
          amount: budget,
          status: 'pending',
          createdAt: new Date().toISOString()
        });

        // Trigger notification
        await fDb.addDoc('notifications', {
          userId: uid,
          title: 'Project Created',
          message: `Your project "${title}" was successfully submitted. Editors will review shortly.`,
          read: false,
          createdAt: new Date().toISOString()
        });

        if (feedback) {
          feedback.className = "form-feedback success";
          feedback.innerHTML = `<i class="fas fa-check-circle"></i> Project submitted successfully!`;
          feedback.style.display = "flex";
        }
        form.reset();
        selectedFile = null;
        if (dropzone) {
          dropzone.querySelector(".upload-text").innerHTML = `Drag & drop project files here or <span>browse</span>`;
        }
        
        // Reload metrics
        loadOverviewStats(uid);
      } catch (err) {
        console.error(err);
        if (feedback) {
          feedback.className = "form-feedback error";
          feedback.innerHTML = `<i class="fas fa-exclamation-triangle"></i> Error: ${err.message}`;
          feedback.style.display = "flex";
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });
  }
}

// 3. Load Notifications list
async function loadClientNotifications(uid) {
  const container = document.getElementById("client-notifications-list");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('notifications', [
      { type: 'where', field: 'userId', op: '==', value: uid },
      { type: 'orderBy', field: 'createdAt', direction: 'desc' }
    ]);
    const notifications = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    const badge = document.querySelector(".db-notification-badge");
    const unread = notifications.filter(n => !n.read).length;
    if (badge) {
      badge.style.display = unread > 0 ? 'block' : 'none';
    }

    if (notifications.length === 0) {
      container.innerHTML = `<div style="padding: 15px; color: var(--text-muted); text-align: center;">No notifications.</div>`;
      return;
    }

    container.innerHTML = notifications.slice(0, 5).map(n => `
      <div class="notification-item" style="padding: 12px 15px; border-bottom: 1px solid var(--glass-border); display: flex; flex-direction: column; gap: 4px; ${!n.read ? 'background: rgba(0, 242, 254, 0.02);' : ''}">
        <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${n.title}</div>
        <div style="font-size: 12px; color: var(--text-secondary);">${n.message}</div>
        <div style="font-size: 10px; color: var(--text-muted);">${new Date(n.createdAt).toLocaleDateString()}</div>
      </div>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 4. Client Projects Workspace list with reviews
async function loadClientProjects(uid) {
  const container = document.getElementById("client-projects-list-container");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('projects', [{ type: 'where', field: 'clientId', op: '==', value: uid }]);
    const projects = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (projects.length === 0) {
      container.innerHTML = `<div class="glass-card" style="padding: 40px; text-align: center; color: var(--text-secondary);">No projects created yet. Let's start by submitting one from the dashboard!</div>`;
      return;
    }

    container.innerHTML = projects.map(p => {
      const activeTimelineStep = p.status === 'pending' ? 1 :
                                 p.status === 'assigned' ? 2 :
                                 p.status === 'in_progress' ? 3 :
                                 p.status === 'review' ? 4 : 5;

      return `
        <div class="glass-card" style="padding: 30px; margin-bottom: 30px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 15px; margin-bottom: 20px;">
            <div>
              <span class="portfolio-item-category" style="color: var(--accent-cyan); font-size: 12px; font-weight: 700; text-transform: uppercase;">${p.serviceType}</span>
              <h3 style="font-size: 22px; color: var(--text-primary); margin-top: 5px;">${p.title}</h3>
              <p style="color: var(--text-secondary); font-size: 14px; margin-top: 8px; max-width: 650px;">${p.description}</p>
            </div>
            <div style="text-align: right;">
              <span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span>
              <div style="font-size: 20px; font-weight: 700; color: var(--text-primary); font-family: 'Outfit'; margin-top: 10px;">$${p.budget}</div>
            </div>
          </div>

          <div style="margin-bottom: 30px;">
            <h4 style="font-size: 13px; text-transform: uppercase; color: var(--text-muted); margin-bottom: 15px; letter-spacing: 0.05em;">Timeline & Milestones</h4>
            <div class="timeline" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 15px; border-left: none; padding-left: 0;">
              <div class="timeline-item-horizontal ${activeTimelineStep >= 1 ? 'completed' : ''}" style="text-align: center; padding: 10px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border);">
                <div style="font-size: 13px; font-weight: 600;">Submitted</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Project Intake</div>
              </div>
              <div class="timeline-item-horizontal ${activeTimelineStep >= 2 ? 'completed' : ''}" style="text-align: center; padding: 10px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border);">
                <div style="font-size: 13px; font-weight: 600;">Assigned</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Editor Lock</div>
              </div>
              <div class="timeline-item-horizontal ${activeTimelineStep >= 3 ? 'completed' : ''}" style="text-align: center; padding: 10px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border);">
                <div style="font-size: 13px; font-weight: 600;">Editing</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Footage Cut</div>
              </div>
              <div class="timeline-item-horizontal ${activeTimelineStep >= 4 ? 'completed' : ''}" style="text-align: center; padding: 10px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border);">
                <div style="font-size: 13px; font-weight: 600;">Review</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Draft Review</div>
              </div>
              <div class="timeline-item-horizontal ${activeTimelineStep >= 5 ? 'completed' : ''}" style="text-align: center; padding: 10px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border);">
                <div style="font-size: 13px; font-weight: 600;">Completed</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Final Deliverable</div>
              </div>
            </div>
          </div>

          <div style="display: flex; gap: 15px; flex-wrap: wrap;">
            ${p.previewUrl ? `<button class="btn btn-secondary btn-client-preview" data-url="${p.previewUrl}" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-play"></i> Watch Draft Preview</button>` : ''}
            ${p.finalUrl ? `<a href="${p.finalUrl}" download class="btn btn-primary" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-download"></i> Download Final Files</a>` : ''}
            ${p.status === 'review' ? `<button class="btn btn-primary btn-approve-project" data-id="${p.id}" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-check"></i> Approve Delivery</button>` : ''}
            ${p.status === 'completed' ? `<button class="btn btn-secondary btn-review-project" data-id="${p.id}" data-editor="${p.editorId}" style="padding: 10px 20px; font-size: 13px;"><i class="far fa-star"></i> Leave Editor Review</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Attach listeners
    setupProjectWorkspaceActions(uid);
  } catch (err) {
    console.error(err);
  }
}

function setupProjectWorkspaceActions(uid) {
  // Preview drafts modal
  document.querySelectorAll(".btn-client-preview").forEach(btn => {
    btn.addEventListener("click", () => {
      const url = btn.dataset.url;
      // Re-use portfolio modal player
      let modal = document.getElementById("portfolio-modal");
      if (!modal) {
        // Creates dynamically...
        alert("Playing: " + url);
        return;
      }
      modal.querySelector(".portfolio-modal-title").textContent = "Milestone Draft Review";
      const video = modal.querySelector(".portfolio-modal-video");
      video.src = url;
      modal.style.display = "flex";
      video.play();
    });
  });

  // Approve project delivery
  document.querySelectorAll(".btn-approve-project").forEach(btn => {
    btn.addEventListener("click", async () => {
      if (!confirm("Are you sure you want to approve this delivery? This finalizes the project workflow.")) return;
      const id = btn.dataset.id;
      try {
        await fDb.updateDoc('projects', id, { status: 'completed' });
        alert("Project status marked as completed!");
        loadClientProjects(uid);
      } catch (err) {
        console.error(err);
      }
    });
  });

  // Review modal handler
  document.querySelectorAll(".btn-review-project").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const editorId = btn.dataset.editor;

      const rating = prompt("Rate the editor out of 5 (1-5):", "5");
      const comment = prompt("Add review comments:", "Perfect delivery, clean cuts.");

      if (rating && comment) {
        submitReview(uid, id, editorId, parseFloat(rating), comment);
      }
    });
  });
}

async function submitReview(uid, projectId, editorId, rating, comment) {
  try {
    await fDb.addDoc('reviews', {
      projectId,
      clientId: uid,
      editorId: editorId || 'editor_1',
      rating,
      comment,
      createdAt: new Date().toISOString()
    });
    alert("Review submitted! Thank you for your feedback.");
  } catch (err) {
    console.error(err);
  }
}

// 5. Load client invoices & history
async function loadClientPayments(uid) {
  const container = document.getElementById("client-payments-table");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('payments', [{ type: 'where', field: 'clientId', op: '==', value: uid }]);
    const payments = snap.docs.map(d => d.data());

    if (payments.length === 0) {
      container.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No payment invoices recorded.</td></tr>`;
      return;
    }

    container.innerHTML = payments.map(p => `
      <tr>
        <td><strong>#PAY-${p.paymentId || p.id}</strong></td>
        <td>Project Billing</td>
        <td>$${p.amount}</td>
        <td><span class="badge badge-${p.status === 'paid' ? 'completed' : 'pending'}">${p.status}</span></td>
        <td>${new Date(p.createdAt).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 6. Profile controls
async function loadClientProfile(uid) {
  const form = document.getElementById("client-profile-form");
  if (!form) return;

  try {
    const docSnap = await fDb.getDoc('clients', uid);
    if (docSnap.exists()) {
      const data = docSnap.data();
      document.getElementById("profile-name").value = localStorage.getItem('fc_user_name') || "";
      document.getElementById("profile-company").value = data.companyName || "";
      document.getElementById("profile-phone").value = data.phone || "";
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const feedback = document.getElementById("form-feedback-profile");
      const name = document.getElementById("profile-name").value;
      const companyName = document.getElementById("profile-company").value;
      const phone = document.getElementById("profile-phone").value;

      try {
        await fDb.setDoc('clients', uid, { companyName, phone });
        // Update user node
        await fDb.updateDoc('users', uid, { displayName: name });
        localStorage.setItem('fc_user_name', name);
        
        // Update header visual text
        document.getElementById("client-display-name").textContent = name;
        
        if (feedback) {
          feedback.className = "form-feedback success";
          feedback.innerHTML = `<i class="fas fa-check-circle"></i> Profile updated successfully!`;
          feedback.style.display = "flex";
        }
      } catch (err) {
        if (feedback) {
          feedback.className = "form-feedback error";
          feedback.innerHTML = `<i class="fas fa-exclamation-triangle"></i> Update failed: ${err.message}`;
          feedback.style.display = "flex";
        }
      }
    });
  } catch (err) {
    console.error(err);
  }
}
export { initClientDashboard };
