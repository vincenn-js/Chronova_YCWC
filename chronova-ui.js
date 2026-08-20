/* =========================================================
   CHRONOVA UI
   Frontend layer untuk branding, sidebar, dan dark/light mode
   Tidak mengganti logic AI di script.js
   ========================================================= */

(function () {
    "use strict";

    /* =========================
       NOVA SPACE THEME
       Chronova uses one permanent dark theme.
       ========================= */

    function applyNovaSpaceTheme() {
        document.documentElement.dataset.cxTheme = "dark";
    }

    /* =========================
       FIND EXISTING SECTIONS
       ========================= */

    function getSections() {
        const panels = Array.from(
            document.querySelectorAll(".app-shell .panel")
        );

        const input =
            document.getElementById("inputPanel") ||
            panels[0] ||
            null;

        const schedule =
            panels.find((panel) =>
                panel.querySelector("#timelineScroll")
            ) ||
            panels[1] ||
            null;

        const tasks =
            panels.find((panel) =>
                panel.querySelector("#questList")
            ) ||
            panels[2] ||
            null;

        const focus =
            panels.find((panel) =>
                panel.querySelector("#pomoRing")
            ) ||
            panels[3] ||
            null;

        const insights =
            panels.find((panel) =>
                panel.querySelector("#reportZone")
            ) ||
            panels[4] ||
            null;

        if (input) {
            input.id = "cx-section-planner";
        }

        if (schedule) {
            schedule.id = "cx-section-schedule";
        }

        if (tasks) {
            tasks.id = "cx-section-tasks";
        }

        if (focus) {
            focus.id = "cx-section-focus";
        }

        if (insights) {
            insights.id = "cx-section-insights";
        }

        return {
            input,
            schedule,
            tasks,
            focus,
            insights
        };
    }

    function scrollToElement(element) {
        if (!element) return;

        element.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    /* =========================
       NAVIGATION
       ========================= */

    function getNavigationItems() {
        return [
            {
                key: "home",
                icon: "⌂",
                label: "Beranda",
                action: function () {
                    window.scrollTo({
                        top: 0,
                        behavior: "smooth"
                    });
                }
            },

            {
                key: "planner",
                icon: "✦",
                label: "AI Planner",
                action: function () {
                    scrollToElement(
                        getSections().input
                    );
                }
            },

            {
                key: "tasks",
                icon: "✓",
                label: "Tugas",
                action: function () {
                    scrollToElement(
                        getSections().tasks
                    );
                }
            },

            {
                key: "schedule",
                icon: "◷",
                label: "Jadwal",
                action: function () {
                    scrollToElement(
                        getSections().schedule
                    );
                }
            },

            {
                key: "focus",
                icon: "◉",
                label: "Focus",
                action: function () {
                    scrollToElement(
                        getSections().focus
                    );
                }
            },

            {
                key: "insights",
                icon: "⌁",
                label: "Insights",
                action: function () {
                    scrollToElement(
                        getSections().insights
                    );
                }
            },

            {
                key: "settings",
                icon: "⚙",
                label: "Settings",
                action: function () {
                    openChronovaSettings();
                }
            }
        ];
    }

    /* =========================
       SIDEBAR
       ========================= */

    function createSidebar() {
        if (document.getElementById("chronovaSidebar")) {
            return;
        }

        const sidebar = document.createElement("aside");

        sidebar.id = "chronovaSidebar";

        sidebar.innerHTML = `
      <div class="cx-side-brand">

        <span class="cx-side-logo">
          <img src="chronova.svg" alt="ChroNova logo">
        </span>

        <span>
          <strong>CHRONOVA</strong>
          <small>AI TIME ORCHESTRATOR</small>
        </span>

      </div>

      <div class="cx-nav-label">
        WORKSPACE
      </div>

      <nav
        class="cx-nav"
        aria-label="Chronova navigation">
      </nav>
`;

        const navigation =
            sidebar.querySelector(".cx-nav");

        getNavigationItems().forEach((item) => {

            const button =
                document.createElement("button");

            button.type = "button";

            button.dataset.cxNav = item.key;

            button.innerHTML = `
          <span class="cx-nav-icon">
            ${item.icon}
          </span>

          <span>
            ${item.label}
          </span>
        `;

            button.addEventListener(
                "click",
                function () {

                    navigation
                        .querySelectorAll("button")
                        .forEach((btn) => {
                            btn.classList.remove("active");
                        });

                    button.classList.add("active");

                    item.action();
                }
            );

            navigation.appendChild(button);
        });

        document.body.appendChild(sidebar);

    }

    /* =========================
       MOBILE NAVIGATION
       ========================= */

    function createMobileNavigation() {

        if (
            document.getElementById(
                "chronovaMobileNav"
            )
        ) {
            return;
        }

        const mobileNav =
            document.createElement("nav");

        mobileNav.id =
            "chronovaMobileNav";

        mobileNav.setAttribute(
            "aria-label",
            "Chronova mobile navigation"
        );

        getNavigationItems()
            .slice(0, 5)
            .forEach((item, index) => {

                const button =
                    document.createElement("button");

                button.type = "button";

                button.dataset.cxNav =
                    item.key;

                button.innerHTML = `
          <span style="font-size:16px;">
            ${item.icon}
          </span>

          <br>

          <span>
            ${item.label}
          </span>
        `;

                if (index === 0) {
                    button.classList.add("active");
                }

                button.addEventListener(
                    "click",
                    function () {

                        mobileNav
                            .querySelectorAll("button")
                            .forEach((btn) => {
                                btn.classList.remove("active");
                            });

                        button.classList.add("active");

                        item.action();
                    }
                );

                mobileNav.appendChild(button);
            });

        document.body.appendChild(
            mobileNav
        );
    }

    /* =========================
       BRANDING
       ========================= */

    function updateBranding() {

        document.title =
            "Chronova — AI Time Orchestrator";

        const brand =
            document.querySelector(".brand");

        if (brand) {

            brand.innerHTML = `
        <span
          class="cx-side-logo"
          style="
            width:42px;
            height:42px;
            border-radius:13px;
          ">
          <img src="chronova.svg" alt="ChroNova logo">
        </span>

        <span
          style="
            display:flex;
            flex-direction:column;
            line-height:1.05;
          ">

          <strong
            style="
              letter-spacing:.7px;
            ">
            CHRONOVA
          </strong>

          <small
            style="
              font-size:9px;
              opacity:.7;
              letter-spacing:.7px;
            ">
            AI TIME ORCHESTRATOR
          </small>

        </span>
      `;
        }
    }


    /* =========================================================
       SETTINGS
       ========================================================= */

    function openChronovaSettings() {
        let modal = document.getElementById("chronovaSettings");

        if (!modal) {
            createChronovaSettings();
            modal = document.getElementById("chronovaSettings");
        }

        modal.hidden = false;

        requestAnimationFrame(function () {
            modal.classList.add("show");
        });

        updateChronovaAccount();
    }

    function closeChronovaSettings() {
        const modal = document.getElementById("chronovaSettings");
        if (!modal) return;

        modal.classList.remove("show");

        window.setTimeout(function () {
            modal.hidden = true;
        }, 180);
    }

    function openChronovaLogin() {
        let modal = document.getElementById("chronovaLogin");

        if (!modal) {
            createChronovaLogin();
            modal = document.getElementById("chronovaLogin");
        }

        modal.hidden = false;

        requestAnimationFrame(function () {
            modal.classList.add("show");
        });
    }

    function closeChronovaLogin() {
        const modal = document.getElementById("chronovaLogin");
        if (!modal) return;

        modal.classList.remove("show");

        window.setTimeout(function () {
            modal.hidden = true;
        }, 180);
    }

    function createChronovaSettings() {
        if (document.getElementById("chronovaSettings")) return;

        const modal = document.createElement("div");
        modal.id = "chronovaSettings";
        modal.className = "cx-settings-overlay";
        modal.hidden = true;

        modal.innerHTML = `
            <div class="cx-settings-box" role="dialog" aria-modal="true" aria-labelledby="cxSettingsTitle">

                <button type="button" class="cx-settings-close" id="cxSettingsClose" aria-label="Close">
                    ✕
                </button>

                <div class="cx-settings-header">
                    <div class="cx-settings-logo">⚙</div>
                    <div>
                        <h2 id="cxSettingsTitle">Settings</h2>
                        <p>Atur pengalaman Chronova sesuai kebutuhanmu.</p>
                    </div>
                </div>

                <section class="cx-settings-section">
                    <div class="cx-settings-section-title">
                        <span>👤</span>
                        <div>
                            <strong>Account</strong>
                            <small>Kelola akun Chronova kamu</small>
                        </div>
                    </div>

                    <div class="cx-settings-card">
                        <div class="cx-setting-info">
                            <strong id="cxAccountName">Guest User</strong>
                            <small id="cxAccountStatus">Belum login</small>
                        </div>
                        <button type="button" class="cx-setting-action primary" id="cxSettingsLogin">
                            Login
                        </button>
                    </div>
                </section>



                <section class="cx-settings-section">
                    <div class="cx-settings-section-title">
                        <span>🔔</span>
                        <div>
                            <strong>Notifications</strong>
                            <small>Pengingat tugas dan deadline</small>
                        </div>
                    </div>

                    <div class="cx-settings-card">
                        <div class="cx-setting-info">
                            <strong>Deadline Reminder</strong>
                            <small>Ingatkan aku sebelum deadline</small>
                        </div>
                        <label class="cx-switch">
                            <input type="checkbox" id="cxReminderToggle" checked>
                            <span></span>
                        </label>
                    </div>
                </section>

                <section class="cx-settings-section">
                    <div class="cx-settings-section-title">
                        <span>🕐</span>
                        <div>
                            <strong>Schedule</strong>
                            <small>Pengaturan waktu jadwal</small>
                        </div>
                    </div>

                    <div class="cx-settings-card">
                        <div class="cx-setting-info">
                            <strong>Time Format</strong>
                            <small>Format jam yang digunakan</small>
                        </div>
                        <select id="cxTimeFormat" class="cx-setting-select">
                            <option value="24">24 Hours</option>
                            <option value="12">12 Hours</option>
                        </select>
                    </div>
                </section>

                <section class="cx-settings-section">
                    <div class="cx-settings-section-title">
                        <span>🧠</span>
                        <div>
                            <strong>AI Preferences</strong>
                            <small>Pengaturan cara Nova membantu kamu</small>
                        </div>
                    </div>

                    <div class="cx-settings-card">
                        <div class="cx-setting-info">
                            <strong>Smart Suggestions</strong>
                            <small>Izinkan Nova memberi saran prioritas</small>
                        </div>
                        <label class="cx-switch">
                            <input type="checkbox" id="cxSmartSuggestions" checked>
                            <span></span>
                        </label>
                    </div>
                </section>

                <section class="cx-settings-section">
                    <div class="cx-settings-section-title">
                        <span>💾</span>
                        <div>
                            <strong>Data</strong>
                            <small>Kelola data lokal Chronova</small>
                        </div>
                    </div>

                    <div class="cx-settings-card danger-card">
                        <div class="cx-setting-info">
                            <strong>Reset Chronova</strong>
                            <small>Menghapus data lokal di browser</small>
                        </div>
                        <button type="button" class="cx-setting-action danger" id="cxResetData">
                            Reset
                        </button>
                    </div>
                </section>

                <section class="cx-settings-section">
                    <div class="cx-settings-about">
                        <strong>CHRONOVA</strong>
                        <span>AI Time Intelligence</span>
                        <small>Version 1.0 • YCWC 2026</small>
                    </div>
                </section>

            </div>
        `;

        document.body.appendChild(modal);

        document.getElementById("cxSettingsClose").addEventListener("click", closeChronovaSettings);

        modal.addEventListener("click", function (event) {
            if (event.target === modal) closeChronovaSettings();
        });

        document.getElementById("cxSettingsLogin").addEventListener("click", function () {
            const user = localStorage.getItem("chronova_user");

            if (user) {
                localStorage.removeItem("chronova_user");
                updateChronovaAccount();
            } else {
                openChronovaLogin();
            }
        });

        const reminder = document.getElementById("cxReminderToggle");
        const savedReminder = localStorage.getItem("chronova_reminders");

        if (savedReminder !== null) {
            reminder.checked = savedReminder === "true";
        }

        reminder.addEventListener("change", function () {
            localStorage.setItem("chronova_reminders", String(reminder.checked));
        });

        const smartSuggestions = document.getElementById("cxSmartSuggestions");
        const savedSmart = localStorage.getItem("chronova_smart_suggestions");

        if (savedSmart !== null) {
            smartSuggestions.checked = savedSmart === "true";
        }

        smartSuggestions.addEventListener("change", function () {
            localStorage.setItem("chronova_smart_suggestions", String(smartSuggestions.checked));
        });

        const timeFormat = document.getElementById("cxTimeFormat");
        const savedFormat = localStorage.getItem("chronova_time_format");

        if (savedFormat) {
            timeFormat.value = savedFormat;
        }

        timeFormat.addEventListener("change", function () {
            localStorage.setItem("chronova_time_format", timeFormat.value);
        });

        document.getElementById("cxResetData").addEventListener("click", function () {
            const confirmed = window.confirm(
                "Reset semua data Chronova yang tersimpan di browser?"
            );

            if (!confirmed) return;

            localStorage.clear();
            window.location.reload();
        });
    }

    function createChronovaLogin() {
        if (document.getElementById("chronovaLogin")) return;

        const overlay = document.createElement("div");
        overlay.id = "chronovaLogin";
        overlay.className = "cx-login-overlay";
        overlay.hidden = true;

        overlay.innerHTML = `
            <div class="cx-login-box" role="dialog" aria-modal="true" aria-labelledby="cxLoginTitle">

                <button type="button" class="cx-login-close" id="cxLoginClose" aria-label="Close">
                    ✕
                </button>

                <div class="cx-login-logo">✦</div>

                <h2 id="cxLoginTitle">Welcome back 👋</h2>
                <p>Login untuk menyimpan pengalaman Chronova kamu.</p>

                <label class="cx-login-field">
                    <span>Email</span>
                    <input id="cxLoginEmail" type="email" autocomplete="email" placeholder="nama@email.com">
                </label>

                <label class="cx-login-field">
                    <span>Password</span>
                    <input id="cxLoginPassword" type="password" autocomplete="current-password" placeholder="••••••••">
                </label>

                <button type="button" class="cx-login-submit" id="cxLoginSubmit">
                    Login ke Chronova
                </button>

                <p class="cx-login-note">
                    Demo login — belum terhubung ke server autentikasi.
                </p>
            </div>
        `;

        document.body.appendChild(overlay);

        document.getElementById("cxLoginClose").addEventListener("click", closeChronovaLogin);

        overlay.addEventListener("click", function (event) {
            if (event.target === overlay) closeChronovaLogin();
        });

        document.getElementById("cxLoginSubmit").addEventListener("click", function () {
            const email = document.getElementById("cxLoginEmail").value.trim();
            const password = document.getElementById("cxLoginPassword").value.trim();

            if (!email || !password) {
                window.alert("Isi email dan password terlebih dahulu.");
                return;
            }

            localStorage.setItem("chronova_user", email);
            closeChronovaLogin();
            updateChronovaAccount();
            closeChronovaWelcome();
        });
    }

    function updateChronovaAccount() {
        const name = document.getElementById("cxAccountName");
        const status = document.getElementById("cxAccountStatus");
        const button = document.getElementById("cxSettingsLogin");

        if (!name || !status || !button) return;

        const user = localStorage.getItem("chronova_user");

        if (user) {
            name.textContent = user;
            status.textContent = "Login aktif";
            button.textContent = "Logout";
        } else {
            name.textContent = "Guest User";
            status.textContent = "Belum login";
            button.textContent = "Login";
        }
    }


    /* =========================================================
       CHRONOVA — NOVA SPACE WELCOME ENTRANCE
       Tambahan UI saja — tidak mengubah logic AI/script.js.
       ========================================================= */

    const WELCOME_SESSION_KEY = "chronova_welcome_seen_v2";

    function closeChronovaWelcome() {
        const welcome = document.getElementById("chronovaWelcome");

        if (!welcome) return;

        welcome.classList.add("cx-welcome-hidden");
        document.body.classList.remove("cx-welcome-active");

        try {
            sessionStorage.setItem(WELCOME_SESSION_KEY, "1");
        } catch (error) {
            /* sessionStorage unavailable — tetap lanjut */
        }

        window.setTimeout(function () {
            welcome.remove();
        }, 650);
    }

    function createChronovaWelcome() {
        if (document.getElementById("chronovaWelcome")) {
            return;
        }

        const welcome = document.createElement("section");

        welcome.id = "chronovaWelcome";
        welcome.setAttribute("aria-label", "Welcome to Chronova");

        welcome.innerHTML = `
            <div class="cx-welcome-space">
                <div class="cx-welcome-stars"></div>
                <div class="cx-welcome-nebula cx-welcome-nebula-a"></div>
                <div class="cx-welcome-nebula cx-welcome-nebula-b"></div>

                <div class="cx-welcome-planet cx-welcome-planet-a"></div>
                <div class="cx-welcome-planet cx-welcome-planet-b"></div>
                <div class="cx-welcome-planet cx-welcome-planet-c"></div>

                <div class="cx-welcome-orbit cx-welcome-orbit-a"></div>
                <div class="cx-welcome-orbit cx-welcome-orbit-b"></div>
            </div>

            <div class="cx-welcome-brand">
                <span class="cx-welcome-brand-mark">✦</span>
                <span>
                    <strong>CHRONOVA</strong>
                    <small>AI TIME INTELLIGENCE</small>
                </span>
            </div>

            <div class="cx-welcome-copy">
                <span class="cx-welcome-kicker">
                    WELCOME TO YOUR TIME UNIVERSE
                </span>

                <h1>
                    Meet<br>
                    <span>Chronova.</span>
                </h1>

                <p class="cx-welcome-lead">
                    Your AI Time Orchestrator
                </p>

                <p class="cx-welcome-description">
                    Atur tugas, susun waktu, dan temukan ritme harianmu
                    bersama Nova — satu ruang cerdas untuk membuat harimu
                    terasa lebih terarah.
                </p>

                <div class="cx-welcome-accent-line"></div>

                <div class="cx-welcome-actions">
                    <div class="cx-welcome-actions-copy">
                        <span>READY?</span>
                        <strong>Mulai perjalananmu dengan Chronova.</strong>
                    </div>

                    <div class="cx-welcome-action-buttons">
                        <button
                            type="button"
                            class="cx-welcome-btn cx-welcome-btn-primary"
                            id="cxWelcomeLogin">
                            <span class="cx-welcome-btn-icon">↗</span>
                            <span>
                                <strong>Login</strong>
                                <small>Simpan pengalamanmu</small>
                            </span>
                        </button>

                        <button
                            type="button"
                            class="cx-welcome-btn cx-welcome-btn-guest"
                            id="cxWelcomeGuest">
                            <span class="cx-welcome-btn-icon">✦</span>
                            <span>
                                <strong>Continue as Guest</strong>
                                <small>Jelajahi Chronova</small>
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            <div class="cx-welcome-nova-stage" aria-hidden="true">
                <div class="cx-nova-aura"></div>
                <div class="cx-nova-ring cx-nova-ring-a"></div>
                <div class="cx-nova-ring cx-nova-ring-b"></div>
                <div class="cx-nova-ring cx-nova-ring-c"></div>
                <div class="cx-nova-orbit-dot cx-nova-dot-a"></div>
                <div class="cx-nova-orbit-dot cx-nova-dot-b"></div>
                <div class="cx-nova-core-shell" id="cxWelcomeNovaCore">
                    <div class="cx-nova-core-glass"></div>
                    <div class="cx-nova-core-light"></div>
                    <div class="cx-nova-core-symbol">✦</div>
                </div>
                <div class="cx-nova-scan-line"></div>
                <div class="cx-nova-caption"><span></span>NOVA AI CORE</div>
            </div>

            <div class="cx-welcome-footer">
                <span>AI for Daily Life</span>
                <span>© 2026 Chronova</span>
            </div>
        `;

        document.body.appendChild(welcome);
        document.body.classList.add("cx-welcome-active");

        const loginButton =
            document.getElementById("cxWelcomeLogin");

        const guestButton =
            document.getElementById("cxWelcomeGuest");

        if (guestButton) {
            guestButton.addEventListener("click", function () {
                closeChronovaWelcome();
            });
        }

        if (loginButton) {
            loginButton.addEventListener("click", function () {
                openChronovaLogin();
            });
        }

        setupChronovaRobotTracking();
    }

    function setupChronovaRobotTracking() {
        const welcome = document.getElementById("chronovaWelcome");
        const core = document.getElementById("cxWelcomeNovaCore");

        if (!welcome || !core) return;

        let targetX = 0, targetY = 0, currentX = 0, currentY = 0;
        let animationFrame = null;

        function animateNova() {
            currentX += (targetX - currentX) * 0.075;
            currentY += (targetY - currentY) * 0.075;

            core.style.transform =
                "translate(calc(-50% + " + (currentX * 0.20) + "px), calc(-50% + " + (currentY * 0.16) + "px)) rotateY(" + currentX + "deg) rotateX(" + currentY + "deg)";

            welcome.style.setProperty("--nova-tilt-x", currentX.toFixed(2) + "deg");
            welcome.style.setProperty("--nova-tilt-y", currentY.toFixed(2) + "deg");

            animationFrame = window.requestAnimationFrame(animateNova);
        }

        function handlePointer(event) {
            const x = event.clientX / window.innerWidth;
            const y = event.clientY / window.innerHeight;
            targetX = (x - 0.5) * 34;
            targetY = (y - 0.5) * -24;
        }

        document.addEventListener("mousemove", handlePointer, { passive: true });
        animationFrame = window.requestAnimationFrame(animateNova);

        window.addEventListener("beforeunload", function () {
            if (animationFrame) window.cancelAnimationFrame(animationFrame);
        }, { once: true });
    }

    function initChronovaWelcome() {
        let seen = false;

        try {
            seen =
                sessionStorage.getItem(
                    WELCOME_SESSION_KEY
                ) === "1";
        } catch (error) {
            seen = false;
        }

        if (seen) {
            return;
        }

        createChronovaWelcome();
    }


    /* =========================================================
       CHRONOVA — NOVA SPACE CORE (MAIN APP)
       Decorative companion for the real application.
       Tidak menyentuh logic scheduler / AI di script.js.
       ========================================================= */

    function createNovaSpaceCore() {
        const hero = document.querySelector(".hero");
        if (!hero || document.getElementById("cxSpaceCore")) return;

        const core = document.createElement("div");
        core.id = "cxSpaceCore";
        core.innerHTML = `
            <div class="cx-space-orbit cx-space-orbit-1"></div>
            <div class="cx-space-orbit cx-space-orbit-2"></div>
            <div class="cx-space-core-glow"></div>
            <div class="cx-space-core-robot" aria-hidden="true">
                <div class="cx-core-antenna"><i></i></div>
                <div class="cx-core-head" id="cxSpaceRobotHead">
                    <div class="cx-core-visor">
                        <div class="cx-core-eye" id="cxSpaceRobotEye"></div>
                    </div>
                </div>
                <div class="cx-core-neck"></div>
                <div class="cx-core-body">
                    <div class="cx-core-chest"><span>✦</span></div>
                    <div class="cx-core-arm cx-core-arm-l"></div>
                    <div class="cx-core-arm cx-core-arm-r"></div>
                </div>
            </div>
            <div class="cx-space-core-label">
                <span></span> NOVA ONLINE
            </div>
        `;
        hero.appendChild(core);

        const head = document.getElementById("cxSpaceRobotHead");
        const eye = document.getElementById("cxSpaceRobotEye");
        if (!head || !eye) return;

        let tx = 0, ty = 0, cx = 0, cy = 0;
        const animate = () => {
            cx += (tx - cx) * .08;
            cy += (ty - cy) * .08;
            head.style.transform = `translate(-50%, -50%) rotateY(${cx}deg) rotateX(${cy}deg)`;
            eye.style.transform = `translate(calc(-50% + ${cx * .22}px), calc(-50% + ${-cy * .18}px))`;
            requestAnimationFrame(animate);
        };
        document.addEventListener("mousemove", (event) => {
            const x = event.clientX / window.innerWidth;
            const y = event.clientY / window.innerHeight;
            tx = (x - .5) * 20;
            ty = (y - .5) * -12;
        }, {passive:true});
        animate();
    }

    /* =========================================================
       NOVA — HERO CHAT
       Awalnya hanya speech bubble. Chat dibuka setelah user klik.
       ========================================================= */

    function createNovaHeroChat() {
        const hero = document.querySelector(".hero");
        if (!hero || document.getElementById("cxNovaHeroChat")) return;

        const launcher = document.createElement("button");
        launcher.type = "button";
        launcher.id = "cxNovaChatLauncher";
        launcher.setAttribute("aria-label", "Mulai percakapan dengan Nova");
        launcher.innerHTML = `<span class="cx-launcher-dot"></span><span>Klik di sini untuk memulai percakapan</span>`;
        hero.appendChild(launcher);

        const chat = document.createElement("section");
        chat.id = "cxNovaHeroChat";
        chat.hidden = true;
        chat.setAttribute("aria-label", "Percakapan dengan Nova");
        chat.innerHTML = `
            <div class="cx-hero-chat-head">
                <div>
                    <div class="cx-hero-chat-status"><span></span>NOVA ONLINE</div>
                    <div class="cx-hero-chat-subtitle">AI Time Assistant</div>
                </div>
                <button type="button" class="cx-hero-chat-close" id="cxNovaHeroClose" aria-label="Tutup chat">×</button>
            </div>
            <div class="cx-hero-chat-messages" id="cxNovaHeroMessages">
                <div class="cx-hero-chat-bubble nova">
                    Hai. Aku Nova. Ceritakan apa yang sedang memenuhi pikiranmu, nanti kita rapikan bersama.
                </div>
            </div>
            <form class="cx-hero-chat-form" id="cxNovaHeroForm">
                <input id="cxNovaHeroInput" type="text" maxlength="240" autocomplete="off"
                    placeholder="Ceritakan sesuatu ke Nova..." aria-label="Pesan untuk Nova">
                <button type="submit" aria-label="Kirim pesan">↗</button>
            </form>
        `;
        hero.appendChild(chat);

        const form = document.getElementById("cxNovaHeroForm");
        const input = document.getElementById("cxNovaHeroInput");
        const messages = document.getElementById("cxNovaHeroMessages");
        const close = document.getElementById("cxNovaHeroClose");
        if (!form || !input || !messages || !close) return;

        const openChat = () => {
            launcher.classList.add("is-hidden");
            chat.hidden = false;
            requestAnimationFrame(() => {
                chat.classList.add("is-open");
                input.focus();
            });
        };

        const closeChat = () => {
            chat.classList.remove("is-open");
            window.setTimeout(() => {
                chat.hidden = true;
                launcher.classList.remove("is-hidden");
            }, 180);
        };

        launcher.addEventListener("click", openChat);
        close.addEventListener("click", closeChat);

        const fallbackReplies = [
            "Boleh. Kita mulai dari satu hal yang paling penting dulu.",
            "Aku dengar. Ceritakan bagian yang paling bikin kamu stuck.",
            "Kalau harimu terasa penuh, kita bisa pecah menjadi langkah yang lebih kecil.",
            "Siap. Tambahkan tugas atau ceritakan kondisimu, nanti kita cari langkah berikutnya.",
            "Nggak harus langsung beres semuanya. Kita susun prioritasnya satu per satu."
        ];

        function addMessage(text, type) {
            const bubble = document.createElement("div");
            bubble.className = "cx-hero-chat-bubble " + type;
            bubble.textContent = text;
            messages.appendChild(bubble);
            messages.scrollTop = messages.scrollHeight;
        }

        form.addEventListener("submit", async function (event) {
            event.preventDefault();
            const text = input.value.trim();
            if (!text || input.disabled) return;

            addMessage(text, "user");
            input.value = "";
            input.disabled = true;

            const thinking = document.createElement("div");
            thinking.className = "cx-hero-chat-bubble nova thinking";
            thinking.textContent = "Nova sedang berpikir...";
            messages.appendChild(thinking);
            messages.scrollTop = messages.scrollHeight;

            let reply = fallbackReplies[Math.floor(Math.random() * fallbackReplies.length)];

            try {
                if (typeof generateNaturalText === "function") {
                    const aiReply = await generateNaturalText(
                        `Kamu adalah Nova, AI Time Orchestrator Chronova. Balas pesan pengguna secara singkat, hangat, natural, dan praktis dalam Bahasa Indonesia. Jangan mengaku sebagai manusia. Pesan pengguna: ${text}`
                    );
                    if (aiReply && aiReply.trim()) reply = aiReply.trim().slice(0, 300);
                }
            } catch (error) {
                /* Fallback lokal jika AI belum tersedia. */
            }

            thinking.remove();
            addMessage(reply, "nova");
            input.disabled = false;
            input.focus();
        });
    }

    /* =========================
       INITIALIZATION
       ========================= */

    function initChronovaUI() {

        applyNovaSpaceTheme();

        document.body.classList.add(
            "cx-sidebar-on"
        );

        updateBranding();

        getSections();

        createSidebar();

        createMobileNavigation();
        updateChronovaAccount();

        initChronovaWelcome();
        createNovaSpaceCore();
        createNovaHeroChat();

        const homeButton =
            document.querySelector(
                '#chronovaSidebar button[data-cx-nav="home"]'
            );

        if (homeButton) {
            homeButton.classList.add("active");
        }

        console.log(
            "✦ Chronova UI initialized successfully."
        );
    }

    /* =========================
       START
       ========================= */

    if (
        document.readyState ===
        "loading"
    ) {

        document.addEventListener(
            "DOMContentLoaded",
            initChronovaUI,
            {
                once: true
            }
        );

    } else {

        initChronovaUI();

    }

})();

