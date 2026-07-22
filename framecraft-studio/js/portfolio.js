// Portfolio Interactivity - FrameCraft Studio
import { fDb } from './firebase.js';

document.addEventListener("DOMContentLoaded", () => {
  initPortfolio();
});

async function initPortfolio() {
  const grid = document.querySelector(".portfolio-grid");
  if (!grid) return;

  // Retrieve projects
  let portfolioItems = [];
  try {
    const querySnapshot = await fDb.getDocs('portfolio');
    querySnapshot.docs.forEach(doc => {
      portfolioItems.push({ id: doc.id, ...doc.data() });
    });
  } catch (error) {
    console.error("Error reading portfolio documents.", error);
    // Fallback static cards if database fetch empty
    portfolioItems = [
      { id: 'port_1', title: 'Apex Legend Motion Graphics', category: 'Motion Graphics', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-gaming-video-trailer-cinematic-intro-41484-large.mp4', likes: 142, shares: 32 },
      { id: 'port_2', title: 'Luxury Travel Vlog - Bali', category: 'Color Grading', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-summer-travel-vlog-cinematic-shots-41477-large.mp4', likes: 255, shares: 89 },
      { id: 'port_3', title: 'Product Launch Reveal', category: 'Corporate Videos', videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-minimalistic-technology-product-promo-41481-large.mp4', likes: 98, shares: 14 }
    ];
  }

  // Render items
  renderGrid(portfolioItems);

  // Setup Categories Filter Toggles
  const filterBtns = document.querySelectorAll(".filter-btn");
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      
      const filter = btn.dataset.filter || "all";
      const filteredItems = filter === "all" ? 
        portfolioItems : 
        portfolioItems.filter(item => item.category.toLowerCase().replace(/\s+/g, '-') === filter);
      
      renderGrid(filteredItems);
    });
  });
}

function renderGrid(items) {
  const grid = document.querySelector(".portfolio-grid");
  if (!grid) return;
  
  if (items.length === 0) {
    grid.innerHTML = `<div class="portfolio-empty">No projects found.</div>`;
    return;
  }

  grid.innerHTML = items.map(item => {
    // Check if user liked it already
    const liked = localStorage.getItem(`fc_liked_${item.id}`) === 'true';
    return `
      <div class="portfolio-card glass-card reveal-up active" data-id="${item.id}">
        <div class="portfolio-thumbnail-wrapper">
          <video class="portfolio-thumbnail-video" src="${item.videoUrl}" muted loop preload="none"></video>
          <div class="portfolio-thumbnail-overlay">
            <button class="portfolio-play-btn" data-video="${item.videoUrl}" data-title="${item.title}">
              <i class="fas fa-play"></i>
            </button>
          </div>
        </div>
        <div class="portfolio-info-block">
          <span class="portfolio-item-category">${item.category}</span>
          <h4 class="portfolio-item-title">${item.title}</h4>
          <div class="portfolio-actions">
            <button class="portfolio-act-btn btn-like ${liked ? 'active' : ''}" data-id="${item.id}">
              <i class="${liked ? 'fas' : 'far'} fa-heart"></i> <span class="like-count">${item.likes}</span>
            </button>
            <button class="portfolio-act-btn btn-share" data-id="${item.id}" data-title="${item.title}">
              <i class="far fa-paper-plane"></i> <span>Share</span>
            </button>
            <a href="${item.videoUrl}" download class="portfolio-act-btn btn-download">
              <i class="fas fa-download"></i>
            </a>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Attach dynamic event listeners
  setupVideoHoverPreviews();
  setupLikes();
  setupShare();
  setupModalPlayer();
}

// Hover preview autoplay triggers
function setupVideoHoverPreviews() {
  const cards = document.querySelectorAll(".portfolio-card");
  cards.forEach(card => {
    const video = card.querySelector(".portfolio-thumbnail-video");
    if (!video) return;

    card.addEventListener("mouseenter", () => {
      video.play().catch(e => console.log("Auto-preview blocked."));
    });

    card.addEventListener("mouseleave", () => {
      video.pause();
      video.currentTime = 0;
    });
  });
}

// Like handlers
function setupLikes() {
  const buttons = document.querySelectorAll(".btn-like");
  buttons.forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const countEl = btn.querySelector(".like-count");
      let count = parseInt(countEl.textContent);
      const isLiked = localStorage.getItem(`fc_liked_${id}`) === 'true';

      if (isLiked) {
        localStorage.removeItem(`fc_liked_${id}`);
        count--;
        btn.classList.remove("active");
        btn.querySelector("i").className = "far fa-heart";
      } else {
        localStorage.setItem(`fc_liked_${id}`, 'true');
        count++;
        btn.classList.add("active");
        btn.querySelector("i").className = "fas fa-heart";
      }
      countEl.textContent = count;

      // Update in db
      try {
        await fDb.updateDoc('portfolio', id, { likes: count });
      } catch (err) {
        // Fallback update mock
        const coll = JSON.parse(localStorage.getItem('fc_coll_portfolio') || '[]');
        const docIdx = coll.findIndex(d => d.id === id);
        if (docIdx > -1) {
          coll[docIdx].data.likes = count;
          localStorage.setItem('fc_coll_portfolio', JSON.stringify(coll));
        }
      }
    });
  });
}

// Mock Share system using Web Share API or Clipboard copy
function setupShare() {
  const buttons = document.querySelectorAll(".btn-share");
  buttons.forEach(btn => {
    btn.addEventListener("click", () => {
      const title = btn.dataset.title;
      const shareUrl = window.location.origin + "/portfolio.html?id=" + btn.dataset.id;

      if (navigator.share) {
        navigator.share({
          title: `Check out ${title} on FrameCraft Studio`,
          url: shareUrl
        }).catch(err => console.log("Share failed", err));
      } else {
        navigator.clipboard.writeText(shareUrl).then(() => {
          alert(`Link copied to clipboard: ${shareUrl}`);
        });
      }
    });
  });
}

// Modal Video Player overlay manager
function setupModalPlayer() {
  const triggers = document.querySelectorAll(".portfolio-play-btn");
  
  // Look for modal in document or create dynamically
  let modal = document.getElementById("portfolio-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "portfolio-modal";
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100vh;
      background: rgba(0, 0, 0, 0.95);
      z-index: 1500;
      display: none;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(15px);
    `;
    modal.innerHTML = `
      <button class="portfolio-modal-close" style="position: absolute; top: 30px; right: 30px; font-size: 30px; color: #fff; background: none; border: none; cursor: pointer; z-index: 10;">
        <i class="fas fa-times"></i>
      </button>
      <div class="portfolio-modal-wrapper" style="width: 90%; max-width: 1000px; display: flex; flex-direction: column; gap: 15px;">
        <h3 class="portfolio-modal-title" style="color: #fff; font-family: 'Outfit'; font-size: 24px;"></h3>
        <video class="portfolio-modal-video" controls autoplay style="width: 100%; border-radius: 12px; box-shadow: 0 0 50px rgba(0,242,254,0.3); border: 1px solid rgba(255,255,255,0.1);"></video>
      </div>
    `;
    document.body.appendChild(modal);
    
    modal.querySelector(".portfolio-modal-close").addEventListener("click", () => {
      const v = modal.querySelector(".portfolio-modal-video");
      v.pause();
      v.src = "";
      modal.style.display = "none";
    });
  }

  triggers.forEach(trig => {
    trig.addEventListener("click", () => {
      const videoSrc = trig.dataset.video;
      const title = trig.dataset.title;

      modal.querySelector(".portfolio-modal-title").textContent = title;
      const video = modal.querySelector(".portfolio-modal-video");
      video.src = videoSrc;
      modal.style.display = "flex";
      video.play().catch(e => console.log("Play failed"));
    });
  });
}
