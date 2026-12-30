document.addEventListener('DOMContentLoaded', () => {

    // ========================================================
    // 0.1 Interactive WebGL Particle Starfield (Three.js GPU Engine)
    // ========================================================
    const canvas = document.getElementById('bg-starfield');
    let triggerStarfieldPulse = null;

    if (canvas && typeof THREE !== 'undefined') {
        try {
            const renderer = new THREE.WebGLRenderer({
                canvas: canvas,
                alpha: true,
                antialias: false,
                powerPreference: 'high-performance'
            });

            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(window.innerWidth, window.innerHeight);

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
            camera.position.set(0, 0, 6);

            const isMobile = window.innerWidth < 768;
            const particleCount = isMobile ? 1000 : 2200;

            const positions = new Float32Array(particleCount * 3);
            const aSize = new Float32Array(particleCount);
            const aSeed = new Float32Array(particleCount);

            for (let i = 0; i < particleCount; i++) {
                const radius = Math.pow(Math.random(), 0.7) * 26;
                const angle = Math.random() * Math.PI * 2;
                positions[i * 3] = Math.cos(angle) * radius * 1.4 + (Math.random() - 0.5) * 4;
                positions[i * 3 + 1] = Math.sin(angle) * radius * 0.9 + (Math.random() - 0.5) * 4;
                positions[i * 3 + 2] = -Math.random() * 70;

                aSize[i] = Math.random() < 0.08 ? (6 + Math.random() * 8) : (1.2 + Math.random() * 2.8);
                aSeed[i] = Math.random();
            }

            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
            geometry.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));

            // Custom GLSL Vertex & Fragment Shaders
            const vertexShader = `
                attribute float aSize;
                attribute float aSeed;
                uniform float uTime;
                uniform float uTravel;
                uniform float uDepth;
                uniform vec2 uMouse;
                uniform float uSpeed;
                uniform float uPixelRatio;
                uniform float uClock;
                uniform float uAspect;
                uniform vec3 uClick[4];
                varying float vAlpha;
                varying float vSeed;
                varying float vSize;

                void main() {
                    vec3 p = position;
                    // Organic ambient drift
                    p.x += sin(uTime * (0.12 + aSeed * 0.2) + aSeed * 31.0) * (0.4 + aSeed * 0.6);
                    p.y += cos(uTime * (0.10 + aSeed * 0.18) + aSeed * 17.0) * (0.4 + aSeed * 0.6);

                    // Forward warp travel
                    float z = p.z + uTravel + uTime * 0.35;
                    z = mod(z + uDepth, uDepth + 6.0) - uDepth;
                    p.z = z;

                    // Mouse parallax displacement
                    float near = clamp((z + uDepth) / (uDepth + 6.0), 0.0, 1.0);
                    p.xy += uMouse * near * near * 1.8;

                    vec4 mv = modelViewMatrix * vec4(p, 1.0);

                    // Click shockwave ripple repulsion
                    vec4 clip0 = projectionMatrix * mv;
                    vec2 ndc = clip0.xy / clip0.w;
                    for (int i = 0; i < 4; i++) {
                        float age = uClock - uClick[i].z;
                        if (age > 0.0 && age < 3.5) {
                            vec2 d = ndc - uClick[i].xy;
                            d.x *= uAspect;
                            float dist = length(d);
                            float reach = 0.18 + age * 0.55;
                            float fall = exp(-dist * dist / (reach * reach * 0.35));
                            float env = age * exp(-age * 2.2) * 6.0;
                            vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0, 1.0);
                            dir.x /= uAspect;
                            mv.xy += dir * fall * env * 0.25 * -mv.z;
                        }
                    }

                    gl_Position = projectionMatrix * mv;
                    float pulse = 0.75 + 0.25 * sin(uTime * (0.8 + aSeed) + aSeed * 50.0);
                    gl_PointSize = aSize * uPixelRatio * (1.0 + uSpeed * 0.5) * (60.0 / -mv.z) * (0.8 + near * near * 1.8);

                    float fadeFar = smoothstep(-uDepth, -uDepth + 14.0, z);
                    float fadeNear = 1.0 - smoothstep(2.0, 5.5, z);
                    vAlpha = fadeFar * fadeNear * pulse * (0.35 + aSeed * 0.65) * (0.55 + near * 0.75);
                    vSeed = aSeed;
                    vSize = aSize;
                }
            `;

            const fragmentShader = `
                varying float vAlpha;
                varying float vSeed;
                varying float vSize;

                void main() {
                    vec2 c = gl_PointCoord - 0.5;
                    float d = length(c);
                    float core = exp(-d * d * 60.0);
                    float halo = exp(-d * d * 7.0) * (0.35 + vSize * 0.04);
                    float a = (core + halo) * vAlpha;
                    if (a < 0.003) discard;
                    
                    // Cyan-blue celestial stars matching portfolio accent
                    vec3 col = mix(vec3(0.08, 0.45, 0.85), vec3(0.22, 0.74, 0.97), core * (0.4 + vSeed * 0.6));
                    gl_FragColor = vec4(col * a, a);
                }
            `;

            const shaderMaterial = new THREE.ShaderMaterial({
                vertexShader: vertexShader,
                fragmentShader: fragmentShader,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                uniforms: {
                    uTime: { value: 0 },
                    uTravel: { value: 0 },
                    uDepth: { value: 70 },
                    uMouse: { value: new THREE.Vector2(0, 0) },
                    uSpeed: { value: 0 },
                    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
                    uClock: { value: 0 },
                    uAspect: { value: window.innerWidth / window.innerHeight },
                    uClick: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, -99)) }
                }
            });

            const points = new THREE.Points(geometry, shaderMaterial);
            points.frustumCulled = false;
            scene.add(points);

            const handleResize = () => {
                const w = window.innerWidth;
                const h = window.innerHeight;
                renderer.setSize(w, h, false);
                camera.aspect = w / h;
                camera.updateProjectionMatrix();
                shaderMaterial.uniforms.uAspect.value = w / h;
            };
            window.addEventListener('resize', handleResize);

            const mouse = { x: 0, y: 0 };
            window.addEventListener('pointermove', (e) => {
                mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
                mouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
            }, { passive: true });

            let clickIndex = 0;
            triggerStarfieldPulse = (clientX, clientY) => {
                const nx = (clientX / window.innerWidth) * 2 - 1;
                const ny = -((clientY / window.innerHeight) * 2 - 1);
                shaderMaterial.uniforms.uClick.value[clickIndex++ % 4].set(
                    nx,
                    ny,
                    (performance.now() - animStart) / 1000
                );
            };

            let smoothTravel = 0;
            let targetTravel = 0;
            let prevScrollY = window.scrollY;
            let currentSpeed = 0;
            const animStart = performance.now();
            let lastTime = animStart;

            const renderLoop = (now) => {
                requestAnimationFrame(renderLoop);
                const dt = Math.min((now - lastTime) / 1000, 0.05);
                lastTime = now;

                const curY = window.scrollY;
                const deltaScroll = curY - prevScrollY;
                prevScrollY = curY;
                targetTravel += deltaScroll * 0.02;

                const prevTravel = smoothTravel;
                smoothTravel += (targetTravel - smoothTravel) * (1 - Math.exp(-6 * dt));

                const instSpeed = Math.min(Math.abs(smoothTravel - prevTravel) / Math.max(dt, 0.001) / 25, 1);
                currentSpeed += (instSpeed - currentSpeed) * (1 - Math.exp(-8 * dt));

                const u = shaderMaterial.uniforms;
                u.uTime.value = (now - animStart) / 1000;
                u.uTravel.value = smoothTravel;
                u.uSpeed.value = currentSpeed;
                u.uClock.value = (now - animStart) / 1000;
                u.uMouse.value.x += (mouse.x - u.uMouse.value.x) * (1 - Math.exp(-3 * dt));
                u.uMouse.value.y += (mouse.y - u.uMouse.value.y) * (1 - Math.exp(-3 * dt));

                renderer.render(scene, camera);
            };

            requestAnimationFrame(renderLoop);
        } catch (err) {
            console.warn('WebGL Starfield initialization skipped:', err);
        }
    }

    // ========================================================
    // 0.2 Global Click Ripple Effect (.pf-ripple)
    // ========================================================
    window.addEventListener('pointerdown', (e) => {
        const target = e.target;
        if (target && target.closest('input, textarea, select')) return;

        // Trigger WebGL shockwave if starfield is active
        if (triggerStarfieldPulse) {
            triggerStarfieldPulse(e.clientX, e.clientY);
        }

        // Create DOM ripple element
        const ripple = document.createElement('span');
        ripple.className = 'pf-ripple';
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.appendChild(ripple);

        ripple.addEventListener('animationend', () => {
            ripple.remove();
        }, { once: true });
    }, { passive: true });

    // ========================================================
    // 0.3 Hero Visual: Interactive 3D Wireframe Polyhedron (WebGL)
    // ========================================================
    const hero3dCanvas = document.getElementById('hero-3d-canvas');
    if (hero3dCanvas && typeof THREE !== 'undefined') {
        try {
            const hRenderer = new THREE.WebGLRenderer({
                canvas: hero3dCanvas,
                alpha: true,
                antialias: true
            });
            hRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            const wrapper = hero3dCanvas.parentElement;
            const w = wrapper ? wrapper.clientWidth : 330;
            const h = wrapper ? wrapper.clientHeight : 330;
            hRenderer.setSize(w, h);

            const hScene = new THREE.Scene();
            const hCamera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
            hCamera.position.z = 4.8;

            // Concentric 3D Wireframe Rings and Icosahedron
            const icoGeo = new THREE.IcosahedronGeometry(1.65, 1);
            const icoMat = new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                wireframe: true,
                transparent: true,
                opacity: 0.38
            });
            const icoMesh = new THREE.Mesh(icoGeo, icoMat);
            hScene.add(icoMesh);

            const torusGeo = new THREE.TorusGeometry(1.85, 0.015, 8, 48);
            const torusMat = new THREE.MeshBasicMaterial({
                color: 0x0ea5e9,
                wireframe: true,
                transparent: true,
                opacity: 0.3
            });
            const torusMesh = new THREE.Mesh(torusGeo, torusMat);
            torusMesh.rotation.x = Math.PI / 3;
            hScene.add(torusMesh);

            // Orbiting node points
            const nodeCount = 18;
            const nodeGeo = new THREE.BufferGeometry();
            const nodePos = new Float32Array(nodeCount * 3);
            for (let i = 0; i < nodeCount; i++) {
                const phi = Math.acos(-1 + (2 * i) / nodeCount);
                const theta = Math.sqrt(nodeCount * Math.PI) * phi;
                nodePos[i * 3] = 1.65 * Math.cos(theta) * Math.sin(phi);
                nodePos[i * 3 + 1] = 1.65 * Math.sin(theta) * Math.sin(phi);
                nodePos[i * 3 + 2] = 1.65 * Math.cos(phi);
            }
            nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
            const nodeMat = new THREE.PointsMaterial({
                color: 0x7dd3fc,
                size: 5,
                transparent: true,
                opacity: 0.8
            });
            const nodePoints = new THREE.Points(nodeGeo, nodeMat);
            icoMesh.add(nodePoints);

            let heroMouseX = 0;
            let heroMouseY = 0;
            window.addEventListener('pointermove', (e) => {
                const rect = hero3dCanvas.getBoundingClientRect();
                const cx = rect.left + rect.width / 2;
                const cy = rect.top + rect.height / 2;
                heroMouseX = (e.clientX - cx) * 0.003;
                heroMouseY = (e.clientY - cy) * 0.003;
            }, { passive: true });

            const animateHero3D = () => {
                requestAnimationFrame(animateHero3D);
                icoMesh.rotation.y += 0.004;
                icoMesh.rotation.x += 0.002;
                torusMesh.rotation.z += 0.006;

                // Subtle smooth mouse tilting
                icoMesh.rotation.x += (heroMouseY - icoMesh.rotation.x * 0.1) * 0.05;
                icoMesh.rotation.y += (heroMouseX - icoMesh.rotation.y * 0.1) * 0.05;

                hRenderer.render(hScene, hCamera);
            };
            animateHero3D();

            window.addEventListener('resize', () => {
                const nw = wrapper ? wrapper.clientWidth : 330;
                const nh = wrapper ? wrapper.clientHeight : 330;
                hRenderer.setSize(nw, nh);
                hCamera.aspect = nw / nh;
                hCamera.updateProjectionMatrix();
            });
        } catch (e) {
            console.warn('Hero 3D Canvas initialization skipped:', e);
        }
    }

    // ========================================================
    // 1. Theme Switcher (OLED Dark / Clean Light Mode)
    // ========================================================
    const themeToggleBtn = document.getElementById('theme-toggle');
    const savedTheme = localStorage.getItem('siddhesh_portfolio_theme');

    if (savedTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        if (themeToggleBtn) {
            themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
            themeToggleBtn.setAttribute('title', 'Switch to Dark Mode');
        }
    } else {
        document.documentElement.removeAttribute('data-theme');
        if (themeToggleBtn) {
            themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
            themeToggleBtn.setAttribute('title', 'Switch to Light Mode');
        }
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            if (isLight) {
                document.documentElement.removeAttribute('data-theme');
                localStorage.setItem('siddhesh_portfolio_theme', 'dark');
                themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
                themeToggleBtn.setAttribute('title', 'Switch to Light Mode');
            } else {
                document.documentElement.setAttribute('data-theme', 'light');
                localStorage.setItem('siddhesh_portfolio_theme', 'light');
                themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
                themeToggleBtn.setAttribute('title', 'Switch to Dark Mode');
            }
        });
    }

    // ========================================================
    // 2. Mobile Drawer Navigation
    // ========================================================
    const mobileToggle = document.getElementById('mobile-toggle');
    const navLinksList = document.getElementById('nav-links');

    if (mobileToggle && navLinksList) {
        mobileToggle.addEventListener('click', () => {
            navLinksList.classList.toggle('active');
            const isOpen = navLinksList.classList.contains('active');
            mobileToggle.innerHTML = isOpen ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
        });

        navLinksList.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                if (navLinksList.classList.contains('active')) {
                    navLinksList.classList.remove('active');
                    mobileToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
                }
            });
        });
    }

    // ========================================================
    // 3. Navbar Scroll & Back-to-Top Button
    // ========================================================
    const navbar = document.querySelector('.navbar');
    const backToTopBtn = document.getElementById('back-to-top');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 40) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }

        if (backToTopBtn) {
            if (window.scrollY > 400) {
                backToTopBtn.classList.add('visible');
            } else {
                backToTopBtn.classList.remove('visible');
            }
        }
    });

    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }

    // ========================================================
    // 4. Smooth Anchor Scrolling
    // ========================================================
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#' || !targetId) return;

            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                e.preventDefault();
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

    // ========================================================
    // 5. Scroll Reveal Intersection Observer
    // ========================================================
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
    };

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.fade-in, .glass-card, .timeline-item, .skill-category, .section-header').forEach(el => {
        if (!el.classList.contains('fade-in')) {
            el.classList.add('fade-in');
        }
        revealObserver.observe(el);
    });

    // ========================================================
    // 6. Active Navbar Section Highlight
    // ========================================================
    const sections = document.querySelectorAll('section');
    const navAnchors = document.querySelectorAll('.nav-links a');

    window.addEventListener('scroll', () => {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 160;
            if (window.scrollY >= sectionTop) {
                current = section.getAttribute('id');
            }
        });

        navAnchors.forEach(link => {
            link.classList.remove('active');
            if (current && link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    });

    // ========================================================
    // 7. Interactive Professional Typing Animation
    // ========================================================
    const typingElement = document.querySelector('.hero-content .title');
    if (typingElement) {
        const titles = [
            'Building Practical Products with AI & Clean Architecture.',
            'Python Developer & Machine Learning Practitioner.',
            'Deep Learning (1D-CNN) & Computer Vision Pipelines.',
            'Full-Stack REST APIs & Relational Database Design.'
        ];

        let titleIdx = 0;
        let charIdx = 0;
        let isDeleting = false;

        function typeHeroTitle() {
            const currentTitle = titles[titleIdx];

            if (!isDeleting) {
                typingElement.textContent = currentTitle.substring(0, charIdx + 1);
                charIdx++;

                if (charIdx === currentTitle.length) {
                    isDeleting = true;
                    setTimeout(typeHeroTitle, 2200);
                    return;
                }
            } else {
                typingElement.textContent = currentTitle.substring(0, charIdx - 1);
                charIdx--;

                if (charIdx === 0) {
                    isDeleting = false;
                    titleIdx = (titleIdx + 1) % titles.length;
                }
            }

            setTimeout(typeHeroTitle, isDeleting ? 30 : 55);
        }

        typeHeroTitle();
    }

    // ========================================================
    // 8. Interactive 3D Card Tilt & Spotlight Effect (Perspective Hover)
    // ========================================================
    function applyCardTiltEffects() {
        const interactiveCards = document.querySelectorAll('.glass-card:not(.modal-content)');
        interactiveCards.forEach(card => {
            if (card.dataset.tiltBound) return;
            card.dataset.tiltBound = 'true';
            card.style.transformStyle = 'preserve-3d';

            card.addEventListener('mousemove', e => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;

                const centerX = rect.width / 2;
                const centerY = rect.height / 2;

                // Subtle 3D tilt calculation (-6deg to +6deg max)
                const rotateX = ((y - centerY) / centerY) * -6;
                const rotateY = ((x - centerX) / centerX) * 6;

                card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;

                card.style.background = `
                    radial-gradient(
                        400px circle at ${x}px ${y}px,
                        rgba(56, 189, 248, 0.12),
                        var(--bg-surface) 75%
                    )
                `;
            });

            card.addEventListener('mouseleave', () => {
                card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
                card.style.background = '';
            });
        });
    }
    applyCardTiltEffects();

    // ========================================================
    // 9. Featured Projects Filtering
    // ========================================================
    const projectFilterBtns = document.querySelectorAll('.project-filter-btn');
    const projectCards = document.querySelectorAll('#projects-grid .project-card');

    if (projectFilterBtns.length > 0) {
        projectFilterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                projectFilterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const filter = btn.getAttribute('data-proj-filter');

                projectCards.forEach(card => {
                    const categories = card.getAttribute('data-category') || '';
                    if (filter === 'all' || categories.includes(filter)) {
                        card.style.display = 'flex';
                        setTimeout(() => {
                            card.style.opacity = '1';
                            card.style.transform = 'translateY(0)';
                        }, 40);
                    } else {
                        card.style.opacity = '0';
                        card.style.transform = 'translateY(12px)';
                        setTimeout(() => {
                            card.style.display = 'none';
                        }, 250);
                    }
                });
            });
        });
    }

    // ========================================================
    // 10. Curated Highlighted Open-Source Codebases
    // (Curated verified public repositories from @siddhesh-K7)
    // ========================================================
    const githubReposGrid = document.getElementById('github-repos-grid');
    const ghMetricRepos = document.getElementById('gh-metric-repos');

    const curatedCodebases = [
        {
            name: "BreatheWise-AI",
            url: "https://github.com/siddhesh-K7/BreatheWise-AI",
            description: "AirWise Air Quality & Wellness Companion: Next.js 14, Open-Meteo real-time AQI telemetry, and Gemini structured action plans.",
            language: "TypeScript",
            langColor: "#3178c6",
            badge: "Next.js / AI"
        },
        {
            name: "sign-backend",
            url: "https://github.com/siddhesh-K7/sign-backend",
            description: "Deep Learning 1D-CNN hand gesture recognition pipeline with OpenCV real-time video stream classification.",
            language: "Python",
            langColor: "#3572A5",
            badge: "Deep Learning"
        },
        {
            name: "devpost-hackathon",
            url: "https://github.com/siddhesh-K7/devpost-hackathon",
            description: "PayPilot AI: Autonomous Commerce & Multi-Agent Engine powered by Google Gemini and PayPal API v2 integration.",
            language: "TypeScript",
            langColor: "#3178c6",
            badge: "AI Hackathon"
        },
        {
            name: "agrisense",
            url: "https://github.com/siddhesh-K7/agrisense",
            description: "Explainable & Risk-Aware Agricultural Price (LSTM) and Demand (XGBoost) Forecasting platform with SHAP attributions.",
            language: "Python",
            langColor: "#3572A5",
            badge: "Explainable AI"
        },
        {
            name: "WarehouseX-Optimization",
            url: "https://github.com/siddhesh-K7/WarehouseX-Order-Management-Performance-Optimization-System",
            description: "High-throughput ASP.NET Core Web API with LINQ query tuning, index optimization, and async non-tracking pipelines.",
            language: "C#",
            langColor: "#178600",
            badge: "Performance"
        },
        {
            name: "SafeVault-User-Management",
            url: "https://github.com/siddhesh-K7/SafeVault-Secure-User-Management-System",
            description: "Enterprise user management & authentication engine with BCrypt password hashing, JWT Bearer tokens, and RBAC.",
            language: "C#",
            langColor: "#178600",
            badge: "Security"
        }
    ];

    function renderCuratedRepos() {
        if (!githubReposGrid) return;
        githubReposGrid.innerHTML = '';
        curatedCodebases.forEach(repo => {
            const card = document.createElement('div');
            card.className = 'glass-card github-repo-card fade-in visible';

            card.innerHTML = `
                <div>
                    <div class="github-repo-header">
                        <a href="${repo.url}" target="_blank" rel="noopener noreferrer" class="github-repo-title">
                            <i class="fa-regular fa-bookmark" style="color: var(--accent-primary);"></i> ${repo.name}
                        </a>
                        <span style="font-size: 0.72rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-full); padding: 2px 8px; color: var(--accent-primary); background: var(--accent-glow);">
                            ${repo.badge}
                        </span>
                    </div>
                    <p class="github-repo-desc">${repo.description}</p>
                </div>
                <div class="github-repo-meta">
                    <span><span class="lang-indicator" style="background: ${repo.langColor};"></span>${repo.language}</span>
                    <span><i class="fa-solid fa-code-branch"></i> Open Source</span>
                    <span><a href="${repo.url}" target="_blank" style="color: var(--accent-primary); text-decoration: none;" title="Open Repository" aria-label="Open Repository ${repo.name}"><i class="fa-solid fa-arrow-up-right-from-square"></i></a></span>
                </div>
            `;
            githubReposGrid.appendChild(card);
        });
        applyCardTiltEffects();
    }

    // Try fetching live public count safely with timeout and fallback
    async function syncGitHubLiveStats() {
        renderCuratedRepos();
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4000);
            const res = await fetch('https://api.github.com/users/siddhesh-K7', { signal: controller.signal });
            clearTimeout(timeoutId);
            if (res.ok) {
                const user = await res.json();
                if (user && typeof user.public_repos === 'number' && ghMetricRepos) {
                    ghMetricRepos.textContent = user.public_repos;
                }
            }
        } catch (e) {
            // Graceful fallback to verified constant
            if (ghMetricRepos) ghMetricRepos.textContent = '22';
        }
    }
    syncGitHubLiveStats();

    // ========================================================
    // 11. Certifications Search & Real-Time PDF.js / Image Lightbox Engine
    // ========================================================
    const certsGrid = document.getElementById('certs-grid');
    const searchInput = document.getElementById('cert-search');
    const clearSearchBtn = document.getElementById('clear-search');
    const filterPills = document.querySelectorAll('.filter-pill');
    const noResults = document.getElementById('no-results');

    const certModal = document.getElementById('cert-modal');
    const modalBackdrop = document.getElementById('modal-backdrop');
    const modalTitle = document.getElementById('modal-title');
    const modalIssuer = document.getElementById('modal-issuer');
    const modalCounter = document.getElementById('modal-counter');
    const modalLoader = document.getElementById('modal-loader');
    const viewerContainer = document.getElementById('viewer-container');
    const modalCloseBtn = document.getElementById('modal-close');
    const modalDownloadBtn = document.getElementById('modal-download');
    const modalZoomInBtn = document.getElementById('modal-zoom-in');
    const modalZoomOutBtn = document.getElementById('modal-zoom-out');
    const modalZoomFitBtn = document.getElementById('modal-zoom-fit');
    const modalPrevBtn = document.getElementById('modal-prev');
    const modalNextBtn = document.getElementById('modal-next');
    const modalPrevFooterBtn = document.getElementById('modal-prev-footer');
    const modalNextFooterBtn = document.getElementById('modal-next-footer');

    // PDF Page controls
    const pdfPageControls = document.getElementById('pdf-page-controls');
    const pdfPagePrevBtn = document.getElementById('pdf-page-prev');
    const pdfPageNextBtn = document.getElementById('pdf-page-next');
    const pdfPageIndicator = document.getElementById('pdf-page-indicator');

    let currentCertFilter = 'all';
    let currentCertSearch = '';
    let currentCertList = [];
    let currentCertIndex = 0;

    // PDF.js State Variables
    let currentPdfDoc = null;
    let currentPdfPage = 1;
    let totalPdfPages = 1;
    let pdfZoomScale = 1.0;
    let currentRenderTask = null;
    let isRenderingPdf = false;
    let currentDocType = 'none'; // 'pdf' | 'image'
    let imageZoomLevel = 1.0;

    // Configure PDF.js Worker
    if (typeof pdfjsLib !== 'undefined') {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
    }

    function renderCertificates() {
        if (!certsGrid || typeof CERTIFICATES_DATA === 'undefined') return;

        certsGrid.innerHTML = '';

        currentCertList = CERTIFICATES_DATA.filter(cert => {
            const matchesFilter = currentCertFilter === 'all' || cert.category === currentCertFilter;
            const query = currentCertSearch.toLowerCase();
            const matchesSearch = !query || 
                cert.title.toLowerCase().includes(query) ||
                cert.issuer.toLowerCase().includes(query) ||
                (cert.skills && cert.skills.some(skill => skill.toLowerCase().includes(query)));

            return matchesFilter && matchesSearch;
        });

        if (currentCertList.length === 0) {
            if (noResults) noResults.style.display = 'block';
            certsGrid.style.display = 'none';
            return;
        }

        if (noResults) noResults.style.display = 'none';
        certsGrid.style.display = 'grid';

        currentCertList.forEach((cert, index) => {
            const card = document.createElement('div');
            card.className = 'glass-card cert-card fade-in visible';

            let iconClass = 'fa-solid fa-award';
            if (cert.category.includes('Cloud & AI')) {
                iconClass = 'fa-solid fa-cloud';
            } else if (cert.issuer.includes('Cisco')) {
                iconClass = 'fa-solid fa-shield-halved';
            } else if (cert.issuer.includes('MongoDB') || cert.issuer.includes('Oracle')) {
                iconClass = 'fa-solid fa-database';
            } else if (cert.category.includes('Hackathons')) {
                iconClass = 'fa-solid fa-trophy';
            }

            card.innerHTML = `
                <div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                        <i class="${iconClass}" style="font-size: 1.6rem; color: var(--accent-primary);"></i>
                        <span style="background: var(--accent-subtle); border: 1px solid var(--accent-border); color: var(--accent-primary); padding: 3px 10px; border-radius: var(--radius-full); font-size: 0.76rem; font-weight: 600;">
                            ${cert.issuer}
                        </span>
                    </div>
                    <h3 style="font-size: 1.12rem; margin-bottom: 12px; font-weight: 600; color: var(--text-primary); line-height: 1.4;">${cert.title}</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px;">
                        ${(cert.skills || []).map(s => `<span style="font-size: 0.74rem; background: rgba(255,255,255,0.03); border: 1px solid var(--border-subtle); padding: 2px 8px; border-radius: 4px; color: var(--text-secondary);">${s}</span>`).join('')}
                    </div>
                </div>
                <div style="border-top: 1px solid var(--border-subtle); padding-top: 12px; display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 0.8rem; color: var(--accent-primary); font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">
                        <i class="fa-regular fa-eye"></i> View Certificate
                    </span>
                    <i class="fa-solid fa-expand" style="font-size: 0.78rem; color: var(--text-muted);" title="Open in Lightbox Viewer"></i>
                </div>
            `;

            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-label', `View ${cert.title} Certificate`);

            const handleCardOpen = (e) => {
                e.preventDefault();
                openModalAtIndex(index);
            };

            card.addEventListener('click', handleCardOpen);
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    handleCardOpen(e);
                }
            });

            certsGrid.appendChild(card);
        });

        applyCardTiltEffects();
    }

    async function openModalAtIndex(index) {
        if (!certModal || currentCertList.length === 0) return;
        currentCertIndex = (index + currentCertList.length) % currentCertList.length;
        const cert = currentCertList[currentCertIndex];

        modalTitle.textContent = cert.title;
        modalIssuer.textContent = cert.issuer;
        if (modalCounter) {
            modalCounter.textContent = `${currentCertIndex + 1} / ${currentCertList.length}`;
        }
        if (modalDownloadBtn) {
            modalDownloadBtn.href = cert.filePath;
            modalDownloadBtn.setAttribute('download', cert.fileName || cert.filePath.split('/').pop());
        }

        viewerContainer.innerHTML = '';
        modalLoader.classList.remove('hidden');

        // Reset state
        if (currentRenderTask) {
            try { currentRenderTask.cancel(); } catch (err) {}
            currentRenderTask = null;
        }
        currentPdfDoc = null;
        currentPdfPage = 1;
        totalPdfPages = 1;
        pdfZoomScale = 1.0;
        imageZoomLevel = 1.0;

        if (pdfPageControls) pdfPageControls.style.display = 'none';

        const isPdf = cert.filePath.toLowerCase().endsWith('.pdf');

        if (isPdf) {
            currentDocType = 'pdf';
            await loadAndRenderPdf(cert.filePath, cert.title);
        } else {
            currentDocType = 'image';
            loadAndRenderImage(cert.filePath, cert.title);
        }

        certModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    async function loadAndRenderPdf(url, title) {
        try {
            if (typeof pdfjsLib === 'undefined') {
                throw new Error('PDF.js library is loading or unavailable.');
            }

            const loadingTask = pdfjsLib.getDocument(url);
            const pdf = await loadingTask.promise;
            currentPdfDoc = pdf;
            totalPdfPages = pdf.numPages;
            currentPdfPage = 1;

            if (pdfPageControls && totalPdfPages > 1) {
                pdfPageControls.style.display = 'inline-flex';
                updatePdfPageIndicator();
            }

            await renderCurrentPdfPage();
        } catch (error) {
            console.error('Error rendering PDF with PDF.js:', error);
            modalLoader.classList.add('hidden');
            viewerContainer.innerHTML = `
                <div class="modal-fallback-msg">
                    <i class="fa-solid fa-triangle-exclamation" style="color: #ef4444;"></i>
                    <div>
                        <h4 style="font-size: 1.1rem; color: var(--text-primary); margin-bottom: 6px;">Unable to render certificate PDF</h4>
                        <p style="font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 14px;">${error.message || 'Error parsing document streams.'}</p>
                    </div>
                    <a href="${url}" download class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 8px;">
                        <i class="fa-solid fa-download"></i> Download Certificate File
                    </a>
                </div>
            `;
        }
    }

    async function renderCurrentPdfPage() {
        if (!currentPdfDoc) return;

        if (currentRenderTask) {
            try { currentRenderTask.cancel(); } catch (e) {}
            currentRenderTask = null;
        }

        try {
            modalLoader.classList.remove('hidden');
            const page = await currentPdfDoc.getPage(currentPdfPage);

            // Calculate responsive scale based on viewer container dimensions
            const containerWidth = viewerContainer.clientWidth - 32;
            const containerHeight = viewerContainer.clientHeight - 32;
            const unscaledViewport = page.getViewport({ scale: 1.0 });

            const scaleX = containerWidth / unscaledViewport.width;
            const scaleY = containerHeight / unscaledViewport.height;
            // Fit to screen base scale
            const baseScale = Math.min(scaleX, scaleY);
            const effectiveScale = baseScale * pdfZoomScale;

            const viewport = page.getViewport({ scale: Math.max(0.4, effectiveScale) });

            viewerContainer.innerHTML = '';

            const wrapper = document.createElement('div');
            wrapper.className = 'pdf-canvas-wrapper';

            const canvas = document.createElement('canvas');
            canvas.className = 'pdf-render-canvas';
            const context = canvas.getContext('2d');

            // Support high-DPI displays for crisp certificates
            const outputScale = window.devicePixelRatio || 1;
            canvas.width = Math.floor(viewport.width * outputScale);
            canvas.height = Math.floor(viewport.height * outputScale);
            canvas.style.width = Math.floor(viewport.width) + 'px';
            canvas.style.height = Math.floor(viewport.height) + 'px';

            const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

            wrapper.appendChild(canvas);
            viewerContainer.appendChild(wrapper);

            const renderContext = {
                canvasContext: context,
                transform: transform,
                viewport: viewport
            };

            currentRenderTask = page.render(renderContext);
            await currentRenderTask.promise;
            currentRenderTask = null;
            modalLoader.classList.add('hidden');
        } catch (error) {
            if (error && error.name === 'RenderingCancelledException') {
                return; // Normal cancellation when quickly navigating
            }
            console.error('PDF page render error:', error);
            modalLoader.classList.add('hidden');
        }
    }

    function updatePdfPageIndicator() {
        if (pdfPageIndicator) {
            pdfPageIndicator.textContent = `Page ${currentPdfPage} of ${totalPdfPages}`;
        }
    }

    function loadAndRenderImage(url, title) {
        viewerContainer.innerHTML = '';
        const img = document.createElement('img');
        img.src = url;
        img.alt = title;

        img.onload = () => {
            modalLoader.classList.add('hidden');
        };

        img.onerror = () => {
            modalLoader.classList.add('hidden');
            viewerContainer.innerHTML = `
                <div class="modal-fallback-msg">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <p>Certificate image preview unavailable.</p>
                    <a href="${url}" download class="btn btn-primary">
                        Download Image File
                    </a>
                </div>
            `;
        };

        img.addEventListener('click', () => {
            if (imageZoomLevel === 1.0) {
                imageZoomLevel = 1.6;
            } else {
                imageZoomLevel = 1.0;
            }
            applyImageZoom(img);
        });

        viewerContainer.appendChild(img);
    }

    function applyImageZoom(imgElement) {
        const img = imgElement || viewerContainer.querySelector('img');
        if (!img) return;
        img.style.transform = `scale(${imageZoomLevel})`;
        img.style.cursor = imageZoomLevel > 1.0 ? 'zoom-out' : 'zoom-in';
    }

    // Zoom Controls
    function handleZoomIn() {
        if (currentDocType === 'pdf') {
            pdfZoomScale = Math.min(3.0, pdfZoomScale + 0.25);
            renderCurrentPdfPage();
        } else if (currentDocType === 'image') {
            imageZoomLevel = Math.min(3.0, imageZoomLevel + 0.25);
            applyImageZoom();
        }
    }

    function handleZoomOut() {
        if (currentDocType === 'pdf') {
            pdfZoomScale = Math.max(0.5, pdfZoomScale - 0.25);
            renderCurrentPdfPage();
        } else if (currentDocType === 'image') {
            imageZoomLevel = Math.max(0.5, imageZoomLevel - 0.25);
            applyImageZoom();
        }
    }

    function handleZoomFit() {
        if (currentDocType === 'pdf') {
            pdfZoomScale = 1.0;
            renderCurrentPdfPage();
        } else if (currentDocType === 'image') {
            imageZoomLevel = 1.0;
            applyImageZoom();
        }
    }

    function closeModal() {
        if (!certModal) return;
        if (currentRenderTask) {
            try { currentRenderTask.cancel(); } catch (e) {}
            currentRenderTask = null;
        }
        certModal.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(() => {
            viewerContainer.innerHTML = '';
        }, 200);
    }

    function showPrevCert() {
        if (currentCertList.length > 1) {
            openModalAtIndex(currentCertIndex - 1);
        }
    }

    function showNextCert() {
        if (currentCertList.length > 1) {
            openModalAtIndex(currentCertIndex + 1);
        }
    }

    // Modal controls event listeners
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
    if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);

    if (modalZoomInBtn) modalZoomInBtn.addEventListener('click', handleZoomIn);
    if (modalZoomOutBtn) modalZoomOutBtn.addEventListener('click', handleZoomOut);
    if (modalZoomFitBtn) modalZoomFitBtn.addEventListener('click', handleZoomFit);

    if (modalPrevBtn) modalPrevBtn.addEventListener('click', showPrevCert);
    if (modalNextBtn) modalNextBtn.addEventListener('click', showNextCert);
    if (modalPrevFooterBtn) modalPrevFooterBtn.addEventListener('click', showPrevCert);
    if (modalNextFooterBtn) modalNextFooterBtn.addEventListener('click', showNextCert);

    // Multi-page PDF navigation
    if (pdfPagePrevBtn) {
        pdfPagePrevBtn.addEventListener('click', () => {
            if (currentPdfDoc && currentPdfPage > 1) {
                currentPdfPage--;
                updatePdfPageIndicator();
                renderCurrentPdfPage();
            }
        });
    }

    if (pdfPageNextBtn) {
        pdfPageNextBtn.addEventListener('click', () => {
            if (currentPdfDoc && currentPdfPage < totalPdfPages) {
                currentPdfPage++;
                updatePdfPageIndicator();
                renderCurrentPdfPage();
            }
        });
    }

    // Keyboard navigation (Escape, ArrowLeft, ArrowRight, +/- for zoom)
    document.addEventListener('keydown', (e) => {
        if (!certModal || !certModal.classList.contains('active')) return;
        if (e.key === 'Escape') {
            closeModal();
        } else if (e.key === 'ArrowLeft') {
            showPrevCert();
        } else if (e.key === 'ArrowRight') {
            showNextCert();
        } else if (e.key === '+' || e.key === '=') {
            handleZoomIn();
        } else if (e.key === '-' || e.key === '_') {
            handleZoomOut();
        } else if (e.key === '0') {
            handleZoomFit();
        }
    });

    // Window resize debounce to re-render PDF crisply to fit container
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        if (certModal && certModal.classList.contains('active') && currentDocType === 'pdf') {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                renderCurrentPdfPage();
            }, 250);
        }
    });

    if (filterPills.length > 0) {
        filterPills.forEach(pill => {
            pill.addEventListener('click', () => {
                filterPills.forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                currentCertFilter = pill.getAttribute('data-filter');
                renderCertificates();
            });
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            currentCertSearch = searchInput.value.trim();
            if (clearSearchBtn) {
                clearSearchBtn.style.display = currentCertSearch.length > 0 ? 'block' : 'none';
            }
            renderCertificates();
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            currentCertSearch = '';
            clearSearchBtn.style.display = 'none';
            renderCertificates();
        });
    }

    renderCertificates();

    // ========================================================
    // 12. Contact Form with Netlify Forms Integration
    // ========================================================
    const contactForm = document.getElementById('contact-form');
    const formAlert = document.getElementById('form-alert');
    const submitBtn = document.getElementById('submit-btn');

    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('sender-name').value.trim();
            const email = document.getElementById('sender-email').value.trim();
            const subject = document.getElementById('sender-subject').value.trim();
            const message = document.getElementById('sender-message').value.trim();

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!name || !email || !subject || !message) {
                showFormAlert('Please complete all required fields.', 'error');
                return;
            }

            if (!emailRegex.test(email)) {
                showFormAlert('Please provide a valid email address.', 'error');
                return;
            }

            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending Message...';

            try {
                const formData = new FormData(contactForm);
                const urlEncodedData = new URLSearchParams(formData).toString();

                const response = await fetch('/', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: urlEncodedData
                });

                if (response.ok) {
                    showFormAlert('Thank you! Your message has been sent successfully.', 'success');
                    contactForm.reset();
                } else {
                    throw new Error(`Submission failed with status: ${response.status}`);
                }
            } catch (err) {
                console.error('Netlify Form submission error:', err);
                showFormAlert('Could not send message. Please contact me directly at siddheshkrishnavel@gmail.com.', 'error');
                // Visitor input is preserved so nothing typed is lost
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<span>Send Message</span> <i class="fa-solid fa-arrow-right"></i>';
            }
        });
    }

    // Copy Email button functionality
    const copyEmailBtn = document.getElementById('copy-email-btn');
    if (copyEmailBtn) {
        copyEmailBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const email = 'siddheshkrishnavel@gmail.com';
            navigator.clipboard.writeText(email).then(() => {
                copyEmailBtn.innerHTML = '<i class="fa-solid fa-check" style="color: #10b981;"></i>';
                showFormAlert('Email address copied to clipboard!', 'success');
                setTimeout(() => {
                    copyEmailBtn.innerHTML = '<i class="fa-regular fa-copy"></i>';
                }, 2000);
            }).catch(() => {
                showFormAlert('Email: siddheshkrishnavel@gmail.com', 'success');
            });
        });
    }

    function showFormAlert(msg, type) {
        if (!formAlert) return;
        formAlert.className = `form-status-alert ${type}`;
        formAlert.textContent = msg;
        formAlert.style.display = 'block';

        setTimeout(() => {
            formAlert.style.display = 'none';
        }, 6000);
    }

    // 13. Cinematic Motion Engine (Lenis Smooth Scroll + GSAP ScrollTrigger)
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
        // Initialize Lenis smooth scrolling
        if (typeof Lenis !== 'undefined') {
            const lenis = new Lenis({
                duration: 1.15,
                easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                smoothWheel: true,
                touchMultiplier: 1.5
            });

            if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
                lenis.on('scroll', ScrollTrigger.update);
                gsap.ticker.add((time) => {
                    lenis.raf(time * 1000);
                });
                gsap.ticker.lagSmoothing(0);
            } else {
                function raf(time) {
                    lenis.raf(time);
                    requestAnimationFrame(raf);
                }
                requestAnimationFrame(raf);
            }
        }

        // Initialize GSAP + ScrollTrigger animations
        if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
            gsap.registerPlugin(ScrollTrigger);

            // Global Scroll Progress Bar
            const progressBar = document.getElementById('scroll-progress-bar');
            if (progressBar) {
                gsap.to(progressBar, {
                    scaleX: 1,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: document.body,
                        start: 'top top',
                        end: 'bottom bottom',
                        scrub: 0.25
                    }
                });
            }

            // Hero entrance stagger with clip-path reveal
            gsap.from('.hero-badge, .hero-title, .hero-subtitle, .hero-description, .hero-actions, .hero-socials', {
                y: 32,
                opacity: 0,
                clipPath: 'inset(0 0 100% 0)',
                duration: 0.9,
                stagger: 0.1,
                ease: 'power3.out',
                clearProps: 'transform,opacity,clipPath'
            });

            // Animated stat counters in About section
            gsap.utils.toArray('.stat-num').forEach((stat) => {
                const raw = stat.textContent.trim();
                const target = parseFloat(raw);
                if (!isNaN(target)) {
                    const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
                    const suffix = raw.replace(/[0-9.]/g, '');
                    const obj = { val: 0 };
                    gsap.to(obj, {
                        val: target,
                        duration: 1.4,
                        ease: 'power2.out',
                        scrollTrigger: {
                            trigger: stat,
                            start: 'top 88%',
                            once: true
                        },
                        onUpdate: () => {
                            stat.textContent = obj.val.toFixed(decimals) + suffix;
                        }
                    });
                }
            });

            // Scroll-triggered section headers with subtle 3D reveal
            gsap.utils.toArray('.section-header').forEach((header) => {
                gsap.from(header, {
                    y: 45,
                    opacity: 0,
                    scale: 0.96,
                    duration: 0.85,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                    scrollTrigger: {
                        trigger: header,
                        start: 'top 88%',
                        toggleActions: 'play none none reverse'
                    }
                });
            });

            // Staggered 3D-style reveals for cards & timeline items
            const cardGroups = [
                '.projects-grid .project-card',
                '.skills-grid .skill-card',
                '.certs-grid .cert-card',
                '.timeline-item',
                '.about-stats .stat-card'
            ];
            cardGroups.forEach((selector) => {
                const items = gsap.utils.toArray(selector);
                if (items.length > 0 && items[0].parentElement) {
                    gsap.from(items, {
                        y: 50,
                        opacity: 0,
                        scale: 0.94,
                        rotationX: 6,
                        transformOrigin: 'center bottom',
                        duration: 0.8,
                        stagger: 0.08,
                        ease: 'power3.out',
                        clearProps: 'transform,opacity',
                        scrollTrigger: {
                            trigger: items[0].parentElement,
                            start: 'top 85%',
                            toggleActions: 'play none none reverse'
                        }
                    });
                }
            });

            // Scroll-linked parallax for Hero 3D centerpiece
            const hero3d = document.getElementById('hero-3d-canvas');
            if (hero3d) {
                gsap.to(hero3d, {
                    yPercent: 18,
                    scale: 0.9,
                    opacity: 0.35,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: '#hero',
                        start: 'top top',
                        end: 'bottom top',
                        scrub: 1
                    }
                });
            }

            // Experience timeline bullet-point stagger
            gsap.utils.toArray('.timeline-item').forEach((item) => {
                const bullets = item.querySelectorAll('li');
                if (bullets.length > 0) {
                    gsap.from(bullets, {
                        x: -16,
                        opacity: 0,
                        duration: 0.55,
                        stagger: 0.07,
                        ease: 'power2.out',
                        clearProps: 'transform,opacity',
                        scrollTrigger: {
                            trigger: item,
                            start: 'top 82%',
                            once: true
                        }
                    });
                }
            });

            // Contact & Footer reveal
            gsap.from('.contact-grid > *, footer', {
                y: 35,
                opacity: 0,
                duration: 0.8,
                stagger: 0.12,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: '#contact',
                    start: 'top 85%',
                    once: true
                }
            });
        }

        // Interactive 3D Pointer Tilt & Spotlight on Project & Cert Cards (desktop)
        if (window.matchMedia('(hover: hover)').matches) {
            document.querySelectorAll('.project-card, .cert-card').forEach((card) => {
                card.addEventListener('mousemove', (e) => {
                    const rect = card.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    const y = e.clientY - rect.top;
                    card.style.setProperty('--mouse-x', `${x}px`);
                    card.style.setProperty('--mouse-y', `${y}px`);
                    const rotateY = ((x / rect.width) - 0.5) * 8;
                    const rotateX = ((y / rect.height) - 0.5) * -8;
                    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
                });
                card.addEventListener('mouseleave', () => {
                    card.style.transform = '';
                });
            });
        }
    }

});
