// Global UI Scripts - FrameCraft Studio
import { fAuth } from './auth.js';

document.addEventListener("DOMContentLoaded", () => {
  // Fade out loader screen
  const loader = document.getElementById("loading-screen");
  if (loader) {
    setTimeout(() => {
      loader.classList.add("fade-out");
    }, 400);
  }

  // Scroll effect on Navbar
  const navbar = document.querySelector(".navbar");
  if (navbar) {
    window.addEventListener("scroll", () => {
      if (window.scrollY > 50) {
        navbar.classList.add("scrolled");
      } else {
        navbar.classList.remove("scrolled");
      }
    });
  }

  // Mobile Hamburger Toggle
  const hamburger = document.querySelector(".hamburger");
  const navLinks = document.querySelector(".nav-links");
  if (hamburger && navLinks) {
    hamburger.addEventListener("click", () => {
      navLinks.classList.toggle("active");
      const icon = hamburger.querySelector("i");
      if (icon) {
        icon.classList.toggle("fa-bars");
        icon.classList.toggle("fa-times");
      }
    });
    
    // Close menu when link is clicked
    navLinks.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("active");
        const icon = hamburger.querySelector("i");
        if (icon) {
          icon.classList.add("fa-bars");
          icon.classList.remove("fa-times");
        }
      });
    });
  }

  // Dynamically update Navbar based on authentication status
  const loginNavItem = document.getElementById("nav-auth-btn");
  if (loginNavItem) {
    fAuth.onAuthStateChanged((user) => {
      if (user) {
        const role = localStorage.getItem('fc_user_role') || 'client';
        const prefix = window.location.pathname.includes("/client/") || 
                       window.location.pathname.includes("/editor/") || 
                       window.location.pathname.includes("/admin/") ? "../" : "";
        loginNavItem.innerHTML = `<a href="${prefix}${role}/dashboard.html" class="nav-cta">Dashboard</a>`;
      } else {
        const prefix = window.location.pathname.includes("/client/") || 
                       window.location.pathname.includes("/editor/") || 
                       window.location.pathname.includes("/admin/") ? "../" : "";
        loginNavItem.innerHTML = `<a href="${prefix}login.html" class="nav-cta">Client Portal</a>`;
      }
    });
  }

  // Setup parallax scroll adjustments
  window.addEventListener("scroll", () => {
    const scroll = window.pageYOffset;
    document.querySelectorAll(".parallax-bg").forEach(bg => {
      const speed = bg.dataset.speed || 0.5;
      bg.style.transform = `translateY(${scroll * speed}px)`;
    });
  });
});
