// Editor Dashboard Logic - FrameCraft Studio
import { fAuth, fDb, fStorage } from './firebase.js';

document.addEventListener("DOMContentLoaded", () => {
  fAuth.onAuthStateChanged(user => {
    if (!user) return;
    const role = localStorage.getItem('fc_user_role');
    if (role !== 'editor') {
      window.location.href = "../login.html";
      return;
    }
    
    initEditorDashboard(user.uid);
  });
});

async function initEditorDashboard(uid) {
  // Update header titles
  const nameEl = document.getElementById("editor-display-name");
  if (nameEl) nameEl.textContent = localStorage.getItem('fc_user_name') || "Editor";
  
  const avatarEl = document.getElementById("editor-avatar");
  if (avatarEl) {
    const name = localStorage.getItem('fc_user_name') || "Editor";
    avatarEl.textContent = name.charAt(0).toUpperCase();
  }

  const path = window.location.pathname;

  if (path.includes("dashboard.html")) {
    loadOverviewMetrics(uid);
    setupAvailabilityToggle(uid);
  } else if (path.includes("assigned-projects.html")) {
    loadAssignedProjects(uid);
  } else if (path.includes("earnings.html")) {
    loadEditorEarnings(uid);
  } else if (path.includes("portfolio.html")) {
    loadEditorPortfolioManager(uid);
  }
}

// 1. Load general editor stats
async function loadOverviewMetrics(uid) {
  try {
    const snap = await fDb.getDocs('projects', [{ type: 'where', field: 'editorId', op: '==', value: uid }]);
    const projects = snap.docs.map(d => d.data());

    const activeCount = projects.filter(p => p.status === 'assigned' || p.status === 'in_progress' || p.status === 'review').length;
    const completedCount = projects.filter(p => p.status === 'completed').length;
    
    // Sum earnings
    const completedProjects = projects.filter(p => p.status === 'completed');
    const earningsTotal = completedProjects.reduce((acc, p) => acc + (p.budget * 0.75), 0); // 75% cut for editors
    
    // Ratings
    const editorDocSnap = await fDb.getDoc('editors', uid);
    let ratingVal = 5.0;
    if (editorDocSnap.exists()) {
      ratingVal = editorDocSnap.data().rating || 5.0;
    }

    const elActive = document.getElementById("metric-active-jobs");
    const elCompleted = document.getElementById("metric-completed-jobs");
    const elEarnings = document.getElementById("metric-earnings");
    const elRating = document.getElementById("metric-rating");

    if (elActive) elActive.textContent = activeCount;
    if (elCompleted) elCompleted.textContent = completedCount;
    if (elEarnings) elEarnings.textContent = `$${earningsTotal.toFixed(0)}`;
    if (elRating) elRating.textContent = `${ratingVal.toFixed(1)} / 5.0`;

    // Render list
    renderOverviewAssigned(projects.slice(0, 5));
  } catch (err) {
    console.error("Overview error:", err);
  }
}

function renderOverviewAssigned(projects) {
  const container = document.getElementById("editor-recent-jobs");
  if (!container) return;

  if (projects.length === 0) {
    container.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No assigned tasks.</td></tr>`;
    return;
  }

  container.innerHTML = projects.map(p => `
    <tr>
      <td><strong>${p.title}</strong></td>
      <td>${new Date(p.deadline).toLocaleDateString()}</td>
      <td><span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span></td>
      <td>$${(p.budget * 0.75).toFixed(0)}</td>
    </tr>
  `).join('');
}

// 2. Availability toggle switch
async function setupAvailabilityToggle(uid) {
  const toggle = document.getElementById("availability-toggle");
  if (!toggle) return;

  try {
    const editorSnap = await fDb.getDoc('editors', uid);
    if (editorSnap.exists()) {
      toggle.checked = editorSnap.data().availability !== false;
    }

    toggle.addEventListener("change", async () => {
      await fDb.setDoc('editors', uid, { availability: toggle.checked });
      console.log(`Availability modified: ${toggle.checked}`);
    });
  } catch (err) {
    console.error(err);
  }
}

// 3. Complete list of assigned projects & milestone upload triggers
async function loadAssignedProjects(uid) {
  const container = document.getElementById("editor-assigned-projects-list");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('projects', [{ type: 'where', field: 'editorId', op: '==', value: uid }]);
    const projects = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (projects.length === 0) {
      container.innerHTML = `
        <div class="glass-card" style="padding: 40px; text-align: center; color: var(--text-secondary);">
          No active projects are assigned to you at the moment. Update your availability and skills in Settings to receive invites.
        </div>
      `;
      return;
    }

    container.innerHTML = projects.map(p => `
      <div class="glass-card" style="padding: 30px; margin-bottom: 30px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 15px; margin-bottom: 20px;">
          <div>
            <span class="portfolio-item-category" style="color: var(--accent-cyan); font-size: 12px; font-weight: 700; text-transform: uppercase;">${p.serviceType}</span>
            <h3 style="font-size: 22px; color: var(--text-primary); margin-top: 5px;">${p.title}</h3>
            <p style="color: var(--text-secondary); font-size: 14px; margin-top: 8px;">${p.description}</p>
          </div>
          <div style="text-align: right;">
            <span class="badge badge-${p.status === 'in_progress' ? 'progress' : p.status}">${p.status.replace('_', ' ')}</span>
            <div style="font-size: 18px; font-weight: 700; color: var(--text-primary); margin-top: 10px;">Payout: $${(p.budget * 0.75).toFixed(0)}</div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; margin-bottom: 25px; background: rgba(255,255,255,0.01); padding: 15px; border-radius: 12px; border: 1px solid var(--glass-border);">
          <div>
            <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase;">Source Footage</div>
            ${p.driveLink ? `<a href="${p.driveLink}" target="_blank" style="font-size: 13px; color: var(--accent-cyan); display: flex; align-items: center; gap: 8px; margin-top: 5px;"><i class="fab fa-google-drive"></i> Open Google Drive</a>` : ''}
            ${p.dropboxLink ? `<a href="${p.dropboxLink}" target="_blank" style="font-size: 13px; color: var(--accent-cyan); display: flex; align-items: center; gap: 8px; margin-top: 5px;"><i class="fab fa-dropbox"></i> Open Dropbox</a>` : ''}
            ${!p.driveLink && !p.dropboxLink && p.fileUrl ? `<a href="${p.fileUrl}" target="_blank" style="font-size: 13px; color: var(--accent-cyan); display: flex; align-items: center; gap: 8px; margin-top: 5px;"><i class="fas fa-file-video"></i> Download Shared Files</a>` : ''}
          </div>
          <div>
            <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase;">Deadline</div>
            <div style="font-size: 14px; font-weight: 600; color: var(--text-primary); margin-top: 5px;">${new Date(p.deadline).toLocaleDateString()}</div>
          </div>
        </div>

        <div style="display: flex; gap: 15px; flex-wrap: wrap;">
          ${p.status === 'assigned' ? `<button class="btn btn-primary btn-start-work" data-id="${p.id}" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-play"></i> Start Editing</button>` : ''}
          ${p.status === 'in_progress' ? `
            <button class="btn btn-primary btn-upload-preview" data-id="${p.id}" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-upload"></i> Upload Draft Preview</button>
          ` : ''}
          ${p.status === 'review' ? `
            <button class="btn btn-primary btn-upload-final" data-id="${p.id}" style="padding: 10px 20px; font-size: 13px;"><i class="fas fa-check-double"></i> Upload Final Video</button>
          ` : ''}
        </div>
      </div>
    `).join('');

    setupProjectActionButtons(uid);
  } catch (err) {
    console.error(err);
  }
}

function setupProjectActionButtons(uid) {
  // Start Work
  document.querySelectorAll(".btn-start-work").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      try {
        await fDb.updateDoc('projects', id, { status: 'in_progress' });
        alert("Project status marked as In Progress!");
        loadAssignedProjects(uid);
      } catch (err) {
        console.error(err);
      }
    });
  });

  // Upload Preview (Draft Link)
  document.querySelectorAll(".btn-upload-preview").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const previewUrl = prompt("Enter the draft preview video URL (YouTube, Vimeo, or Storage link):", "https://assets.mixkit.co/videos/preview/mixkit-summer-travel-vlog-cinematic-shots-41477-large.mp4");
      
      if (previewUrl) {
        try {
          await fDb.updateDoc('projects', id, { 
            previewUrl, 
            status: 'review' 
          });
          
          // Trigger notification to client
          const projDoc = await fDb.getDoc('projects', id);
          const clientId = projDoc.data().clientId;
          await fDb.addDoc('notifications', {
            userId: clientId,
            title: 'Draft Ready for Review',
            message: `A new draft preview has been uploaded for "${projDoc.data().title}". Check your workspace.`,
            read: false,
            createdAt: new Date().toISOString()
          });

          alert("Draft uploaded successfully! Moved project status to Review.");
          loadAssignedProjects(uid);
        } catch (err) {
          console.error(err);
        }
      }
    });
  });

  // Upload Final delivered files
  document.querySelectorAll(".btn-upload-final").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const finalUrl = prompt("Enter final delivery video URL (Gdrive folder, Dropbox, or final MP4 link):");
      
      if (finalUrl) {
        try {
          await fDb.updateDoc('projects', id, { 
            finalUrl
          });
          alert("Final files submitted successfully! Awaiting client approval.");
          loadAssignedProjects(uid);
        } catch (err) {
          console.error(err);
        }
      }
    });
  });
}

// 4. Editor payouts records
async function loadEditorEarnings(uid) {
  const container = document.getElementById("editor-earnings-table");
  if (!container) return;

  try {
    const snap = await fDb.getDocs('projects', [{ type: 'where', field: 'editorId', op: '==', value: uid }]);
    const projects = snap.docs.map(d => d.data());
    const completed = projects.filter(p => p.status === 'completed');

    if (completed.length === 0) {
      container.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No payout records found. Complete assigned tasks to generate revenue.</td></tr>`;
      return;
    }

    container.innerHTML = completed.map(p => `
      <tr>
        <td><strong>#JOB-${p.projectId || p.id}</strong></td>
        <td>${p.title}</td>
        <td>$${p.budget}</td>
        <td><strong style="color: #34d399;">$${(p.budget * 0.75).toFixed(0)}</strong></td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 5. Portfolio manager for Editor showcase
async function loadEditorPortfolioManager(uid) {
  const form = document.getElementById("editor-portfolio-form");
  const container = document.getElementById("editor-portfolio-list");
  if (!form && !container) return;

  // Render list of portfolio submissions
  async function renderSubmissions() {
    if (!container) return;
    try {
      const snap = await fDb.getDocs('portfolio');
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      if (items.length === 0) {
        container.innerHTML = `<div style="color: var(--text-muted); font-size: 14px;">No items submitted.</div>`;
        return;
      }

      container.innerHTML = items.map(item => `
        <div style="padding: 15px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border); display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div>
            <div style="font-size: 14px; font-weight: 600;">${item.title}</div>
            <div style="font-size: 12px; color: var(--text-muted);">${item.category}</div>
          </div>
          <div style="font-size: 13px; color: var(--text-secondary);"><i class="fas fa-heart"></i> ${item.likes}</div>
        </div>
      `).join('');
    } catch (err) {
      console.error(err);
    }
  }

  renderSubmissions();

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = document.getElementById("p-title").value;
      const category = document.getElementById("p-category").value;
      const videoUrl = document.getElementById("p-video-url").value;

      try {
        await fDb.addDoc('portfolio', {
          title,
          category,
          videoUrl,
          likes: 0,
          shares: 0,
          createdAt: new Date().toISOString()
        });
        alert("Showcase added to landing page!");
        form.reset();
        renderSubmissions();
      } catch (err) {
        console.error(err);
      }
    });
  }
}
export { initEditorDashboard };
