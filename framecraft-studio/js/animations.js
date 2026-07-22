// UI Visual Animations - FrameCraft Studio

document.addEventListener("DOMContentLoaded", () => {
  // Typing Animation for Hero Section
  initTypingAnimation();

  // Scroll Reveal Animations
  initScrollReveal();

  // Mouse Parallax Effect on Hero
  initMouseParallax();

  // Animated Ticker Counters
  initStatsCounters();
});

// 1. Typing animation loop
function initTypingAnimation() {
  const target = document.querySelector(".typing-text");
  if (!target) return;

  const words = JSON.parse(target.dataset.words || '["YouTube Videos", "Instagram Reels", "TikToks", "Corporate Promos", "Wedding Films"]');
  let wordIndex = 0;
  let charIndex = 0;
  let isDeleting = false;
  let typeSpeed = 100;

  function type() {
    const currentWord = words[wordIndex];
    
    if (isDeleting) {
      target.textContent = currentWord.substring(0, charIndex - 1);
      charIndex--;
      typeSpeed = 50;
    } else {
      target.textContent = currentWord.substring(0, charIndex + 1);
      charIndex++;
      typeSpeed = 150;
    }

    if (!isDeleting && charIndex === currentWord.length) {
      typeSpeed = 2000; // Pause at end of word
      isDeleting = true;
    } else if (isDeleting && charIndex === 0) {
      isDeleting = false;
      wordIndex = (wordIndex + 1) % words.length;
      typeSpeed = 500; // Pause before starting next word
    }

    setTimeout(type, typeSpeed);
  }

  type();
}

// 2. Scroll Reveal Observer
function initScrollReveal() {
  const revealElements = document.querySelectorAll(".reveal-up");
  if (revealElements.length === 0) return;

  const observerOptions = {
    root: null,
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px"
  };

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("active");
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  revealElements.forEach(el => revealObserver.observe(el));
}

// 3. Mouse Parallax on Hero Elements
function initMouseParallax() {
  const hero = document.querySelector(".hero-section");
  const parallaxItems = document.querySelectorAll(".parallax-mouse-item");
  
  if (!hero || parallaxItems.length === 0) return;

  hero.addEventListener("mousemove", (e) => {
    const { clientX, clientY } = e;
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    const xOffset = (clientX - width / 2) / (width / 2);
    const yOffset = (clientY - height / 2) / (height / 2);

    parallaxItems.forEach(item => {
      const strength = item.dataset.parallaxStrength || 20;
      const x = xOffset * strength;
      const y = yOffset * strength;
      item.style.transform = `translate(${x}px, ${y}px)`;
    });
  });
}

// 4. Counter tickers for statistics
function initStatsCounters() {
  const counters = document.querySelectorAll(".stat-number");
  if (counters.length === 0) return;

  const observerOptions = {
    root: null,
    threshold: 0.5
  };

  const counterObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const counter = entry.target;
        const targetValue = parseInt(counter.dataset.target || "0");
        const suffix = counter.dataset.suffix || "";
        const duration = 2000; // 2 seconds animation
        const frameRate = 1000 / 60;
        const totalFrames = Math.round(duration / frameRate);
        let frame = 0;

        const animate = () => {
          frame++;
          const progress = frame / totalFrames;
          // Ease-out-quad function
          const currentValue = Math.round(targetValue * (progress * (2 - progress)));
          
          counter.textContent = currentValue.toLocaleString() + suffix;

          if (frame < totalFrames) {
            requestAnimationFrame(animate);
          } else {
            counter.textContent = targetValue.toLocaleString() + suffix;
          }
        };

        animate();
        observer.unobserve(counter);
      }
    });
  }, observerOptions);

  counters.forEach(counter => counterObserver.observe(counter));
}
