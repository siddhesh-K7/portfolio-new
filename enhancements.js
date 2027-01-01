/* Cinematic Portfolio Enhancements - GSAP & ScrollTrigger Integration */
document.addEventListener('DOMContentLoaded', () => {
    // ========================================================
    // 1. GSAP Setup and Initialization
    // ========================================================
    gsap.registerPlugin(ScrollTrigger);
    
    // ========================================================
    // 2. Hero Section Enhancements - Cinematic Typography
    // ========================================================
    const heroName = document.querySelector('.hero-name');
    if (heroName) {
        // Create a cinematic text entrance with clip-path mask
        gsap.from(heroName, {
            duration: 2.5,
            y: 30,
            opacity: 0,
            ease: "power3.out",
            delay: 0.5,
            onComplete: () => {
                // Add subtle glow without overriding responsive font size
                heroName.style.textShadow = "0 0 25px rgba(56, 189, 248, 0.8), 0 0 40px rgba(255, 148, 60, 0.6)";
                heroName.style.whiteSpace = "nowrap";
            }
        });
        
        // Add cinematic text reveal with clip-path animation
        gsap.fromTo(heroName, {
            clipPath: "inset(50% 0 0 0)",
            opacity: 0,
            y: 30
        }, {
            duration: 1.5,
            clipPath: "inset(0 0 0 0)",
            opacity: 1,
            y: 0,
            ease: "power3.out",
            delay: 0.2
        });
    }
    
    // ========================================================
    // 3. Animated Profile Presentation
    // ========================================================
    const avatarContainer = document.querySelector('.avatar-container');
    if (avatarContainer) {
        gsap.fromTo(avatarContainer, {
            opacity: 0,
            y: 30,
            scale: 0.8
        }, {
            duration: 1.5,
            opacity: 1,
            y: 0,
            scale: 1,
            ease: "power2.out",
            delay: 0.8
        });
    }
    
    // ========================================================
    // 4. Scroll Progress Bar Enhancement with Gradient Animation
    // ========================================================
    const progressBar = document.getElementById('scroll-progress-bar');
    if (progressBar) {
        // Animate the progress bar with GSAP and gradient color shift
        gsap.to(progressBar, {
            duration: 1.5,
            width: '100%',
            ease: "power2.out",
            scrollTrigger: {
                trigger: progressBar,
                start: "top top",
                end: "bottom 80%",
                scrub: 0.5,
                anticipate: 100,
                onUpdate: self => {
                    // Animate gradient color based on scroll position
                    const progress = self.progress;
                    progressBar.style.background = `linear-gradient(to right, #3B82F6 ${progress * 30}%, #A855F7 ${progress * 50}%, #06B6D4 ${progress * 70}%, #EC4899 ${progress * 90}%)`;
                }
            }
        });
    }
    
    // ========================================================
    // 5. Enhanced Button Animations with 3D Effects
    // ========================================================
    const btnPrimary = document.querySelectorAll('.btn-primary');
    const btnSecondary = document.querySelectorAll('.btn-secondary');
    
    btnPrimary.forEach(btn => {
        gsap.fromTo(btn, {
            opacity: 0,
            y: 25,
            scale: 0.9,
            rotationX: -10
        }, {
            duration: 0.6,
            opacity: 1,
            y: 0,
            scale: 1,
            rotationX: 0,
            ease: "power2.out",
            delay: 0.3
        });
    });
    
    btnSecondary.forEach(btn => {
        gsap.fromTo(btn, {
            opacity: 0,
            scale: 0.85
        }, {
            duration: 0.4,
            opacity: 1,
            scale: 1,
            ease: "power2.out"
        });
    });
    
    // ========================================================
    // 6. Enhanced Scroll-Triggered Animations with Depth
    // ========================================================
    const fadeElements = gsap.utils.toArray('.fade-in, .glass-card, .timeline-item, .skill-category, .project-card');
    
    fadeElements.forEach(el => {
        // Ensure elements are visible when scrolled into view without crashing
        gsap.fromTo(el, 
            { opacity: 0, y: 24 },
            {
                opacity: 1,
                y: 0,
                duration: 0.8,
                ease: "power2.out",
                clearProps: "transform",
                scrollTrigger: {
                    trigger: el,
                    start: "top 88%",
                    once: true
                }
            }
        );
    });
    
    // ========================================================
    // 7. 3D Card Tilt Enhancement with Glowing Spotlight
    // ========================================================
    const interactiveCards = document.querySelectorAll('.glass-card:not(.modal-content)');
    
    interactiveCards.forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            // Dramatic 3D tilt with spotlight effect
            const rotateX = ((y - centerY) / centerY) * -8;
            const rotateY = ((x - centerX) / centerX) * 8;
            
            card.style.transform = `perspective(1500px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-6px)`;
            
            // Add glowing spotlight effect
            const glowColor = `rgba(56, 189, 248, ${Math.min(0.7, x / rect.width * 0.8)})`;
            card.style.setProperty('--glow-color', glowColor);
            card.style.setProperty('--mouse-x', x);
            card.style.setProperty('--mouse-y', y);
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1500px) rotateX(0deg) rotateY(0deg) translateY(0px)';
            card.style.setProperty('--glow-color', 'rgba(94, 109, 126, 0.3)');
        });
    });
    
    // ========================================================
    // 8. Enhanced 3D Hero Canvas Animation with Particle Effects
    // ========================================================
    const hero3dCanvas = document.getElementById('hero-3d-canvas');
    if (hero3dCanvas) {
        // Add floating animation with depth
        gsap.to('.hero-3d-wrapper', {
            duration: 10,
            y: "+=10",
            repeat: -1,
            yoyo: true,
            ease: "sine",
            repeatDelay: 3,
            boxShadow: "0 20px 40px rgba(0, 0, 0, 0.5)"
        });
        
        // Add subtle particle floating effect
        const particles = document.querySelectorAll('.hero-3d-wrapper .floating-element');
        particles.forEach(element => {
            gsap.to(element, {
                duration: 15,
                y: "+=5",
                repeat: -1,
                yoyo: true,
                ease: "sine",
                repeatDelay: 4,
                opacity: 0.7
            });
        });
    }
    
    // ========================================================
    // 9. Animated Statistics with Counting Effects
    // ========================================================
    const statElements = document.querySelectorAll('.stat-num');
    if (statElements.length > 0) {
        gsap.from(statElements, {
            duration: 2,
            opacity: 0,
            y: 20,
            ease: "power3.out",
            stagger: 0.2,
            onComplete: () => {
                // Add glowing effect after counting
                statElements.forEach(el => {
                    el.style.textShadow = "0 0 15px rgba(236, 72, 153, 0.7)";
                });
            }
        });
    }
    
    // ========================================================
    // 10. Refresh ScrollTrigger after layout settles
    // ========================================================
    window.addEventListener('load', () => {
        ScrollTrigger.refresh();
    });
});