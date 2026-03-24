/**
 * app.js – Haupteinstieg Event-Planer V3
 * Bootstrap, Modul-Registry, Sidebar-Rendering, Onboarding
 */

import AppState, { createDefaultEvent } from './state.js';
import Router from './router.js';
import { MODULE_REGISTRY, CATEGORIES, LEVELS, isModuleLocked, getModulesByCategory } from './levels.js';
import { icon, iconSvg, showToast } from './ui.js';

// ---- Module Imports ----
import eventsModule, { EVENT_TEMPLATES, applyTemplate } from './modules/events.js';
import setupModule from './modules/setup.js';
import budgetModule from './modules/budget.js';
import kalkulationModule from './modules/kalkulation.js';
import ticketingModule from './modules/ticketing.js';
import sponsoringModule from './modules/sponsoring.js';
import tasksModule from './modules/tasks.js';
import runsheetModule from './modules/runsheet.js';
import milestonesModule from './modules/milestones.js';
import checklistsModule from './modules/checklists.js';
import venueModule from './modules/venue.js';
import technikModule from './modules/technik.js';
import stromModule from './modules/strom.js';
import equipmentModule from './modules/equipment.js';
import dienstleisterModule from './modules/dienstleister.js';
import crewModule from './modules/crew.js';
import kommunikationModule from './modules/kommunikation.js';
import gaesteModule from './modules/gaeste.js';
import genehmigungenModule from './modules/genehmigungen.js';
import vertraegeModule from './modules/vertraege.js';
import risikoModule from './modules/risiko.js';
import sicherheitModule from './modules/sicherheit.js';
import riggingModule from './modules/rigging.js';
import dashboardModule from './modules/dashboard.js';
import exportModule from './modules/exportModule.js';
import postEventModule from './modules/postEvent.js';
import multiEventModule from './modules/multiEvent.js';

// Module Map
const MODULES = {
    events: eventsModule,
    setup: setupModule,
    budget: budgetModule,
    kalkulation: kalkulationModule,
    ticketing: ticketingModule,
    sponsoring: sponsoringModule,
    tasks: tasksModule,
    runsheet: runsheetModule,
    milestones: milestonesModule,
    checklists: checklistsModule,
    venue: venueModule,
    technik: technikModule,
    strom: stromModule,
    equipment: equipmentModule,
    dienstleister: dienstleisterModule,
    crew: crewModule,
    kommunikation: kommunikationModule,
    gaeste: gaesteModule,
    genehmigungen: genehmigungenModule,
    vertraege: vertraegeModule,
    risiko: risikoModule,
    sicherheit: sicherheitModule,
    rigging: riggingModule,
    dashboard: dashboardModule,
    exportModule: exportModule,
    postEvent: postEventModule,
    multiEvent: multiEventModule
};

// ---- DOM References ----
let sidebarNav, screenContainer, topbarTitle, topbarSubtitle, sidebarFooter, levelSelect;

// ---- Sidebar Rendering ----
function renderSidebar() {
    const grouped = getModulesByCategory(AppState.userLevel);

    let html = '';
    for (const [catId, catInfo] of Object.entries(CATEGORIES)) {
        const modules = grouped[catId] || [];
        if (modules.length === 0) continue;

        html += `<div class="nav-group" data-cat="${catId}">`;
        if (catInfo.collapsible) {
            html += `<div class="nav-group-label">
                ${catInfo.label}
                <svg class="collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </div>`;
        }
        html += `<div class="nav-group-items">`;

        for (const mod of modules) {
            const locked = mod.locked;
            const isActive = Router.getCurrent() === mod.id;
            // Skip events module for event-specific navigation
            if (mod.id === 'events' && catId === 'global') {
                html += `<div class="nav-item ${isActive ? 'active' : ''}" data-route="${mod.id}">
                    <span class="nav-icon">${iconSvg(mod.icon)}</span>
                    ${mod.label}
                </div>`;
                continue;
            }
            if (locked) {
                html += `<div class="nav-item locked" data-route="${mod.id}" title="Verfügbar ab Stufe ${mod.minLevel}">
                    <span class="nav-icon">${iconSvg(mod.icon)}</span>
                    ${mod.label}
                    <span class="nav-badge">Stufe ${mod.minLevel}</span>
                </div>`;
            } else {
                // Get badge count
                let badge = '';
                const event = AppState.getActiveEvent();
                if (event && mod.id === 'tasks') {
                    const open = (event.modules?.tasks?.items || []).filter(t => t.status === 'todo' || t.status === 'in-progress').length;
                    if (open > 0) badge = `<span class="nav-badge">${open}</span>`;
                }

                html += `<div class="nav-item ${isActive ? 'active' : ''}" data-route="${mod.id}">
                    <span class="nav-icon">${iconSvg(mod.icon)}</span>
                    ${mod.label}
                    ${badge}
                </div>`;
            }
        }

        html += `</div></div>`;
    }

    sidebarNav.innerHTML = html;

    // Bind nav clicks
    sidebarNav.querySelectorAll('.nav-item:not(.locked)').forEach(item => {
        item.addEventListener('click', () => {
            Router.navigate(item.dataset.route);
        });
    });

    // Bind category collapse
    sidebarNav.querySelectorAll('.nav-group-label').forEach(label => {
        label.addEventListener('click', () => {
            label.parentElement.classList.toggle('collapsed');
        });
    });
}

// ---- Sidebar Footer (Event Context) ----
function updateSidebarFooter() {
    const event = AppState.getActiveEvent();
    if (event) {
        sidebarFooter.innerHTML = `
            <div class="event-context">
                <p class="context-label">Geöffnet</p>
                <p class="context-value">${event.name}</p>
                <div class="status-indicator">
                    <span class="status-dot green"></span> ${event.status}
                </div>
            </div>
        `;
    } else {
        sidebarFooter.innerHTML = `
            <div class="event-context-empty">
                <p>Kein Event ausgewählt.</p>
            </div>
        `;
    }
}

// ---- Route Handler ----
function handleRoute(route) {
    const mod = MODULES[route];
    if (!mod) {
        screenContainer.innerHTML = `<div class="empty-state"><h3>Modul nicht gefunden</h3></div>`;
        return;
    }

    const event = AppState.getActiveEvent();
    const reg = MODULE_REGISTRY[route];
    const label = reg?.label || mod.label || route;

    topbarTitle.textContent = label;
    topbarSubtitle.textContent = event ? event.name : '';

    // Special case: events and multiEvent don't need an active event
    if (route === 'events' || route === 'multiEvent') {
        mod.render(screenContainer, event, AppState.userLevel);
        if (mod.init) mod.init(screenContainer, event, AppState.userLevel);
    } else if (event) {
        mod.render(screenContainer, event, AppState.userLevel);
        if (mod.init) mod.init(screenContainer, event, AppState.userLevel);
    } else {
        screenContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <h3>Kein Event ausgewählt</h3>
                <p class="text-sm">Wähle zuerst ein Event auf der Übersichtsseite aus.</p>
                <button class="btn btn-primary mt-4" onclick="location.hash='#events'">Zu meinen Events</button>
            </div>
        `;
    }

    renderSidebar();
    updateSidebarFooter();
}

// ---- Onboarding (2-Step: Level + Schnellstart) ----
function showOnboarding() {
    const overlay = document.getElementById('onboarding');
    overlay.classList.remove('hidden');

    let selectedLevel = 0;

    // Step 1: Level Selection
    function renderStep1() {
        overlay.innerHTML = `
            <div class="onboarding-container">
                <h1>Willkommen beim Event-Planer</h1>
                <p>Wähle dein Erfahrungslevel. Du kannst es jederzeit in der Sidebar ändern.</p>

                <div class="level-cards">
                    ${Object.entries(LEVELS).map(([lvl, info]) => `
                        <div class="level-card" data-level="${lvl}">
                            <div class="level-number">${lvl}</div>
                            <h3>${info.name}</h3>
                            <p>${info.description}</p>
                            <ul>
                                ${info.features.map(f => `<li>${f}</li>`).join('')}
                            </ul>
                        </div>
                    `).join('')}
                </div>

                <button class="btn btn-primary btn-lg" id="btn-next-step" disabled>Weiter</button>
            </div>
        `;

        overlay.querySelectorAll('.level-card').forEach(card => {
            card.addEventListener('click', () => {
                overlay.querySelectorAll('.level-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                selectedLevel = parseInt(card.dataset.level);
                overlay.querySelector('#btn-next-step').disabled = false;
            });
        });

        overlay.querySelector('#btn-next-step').addEventListener('click', () => {
            if (selectedLevel === 0) return;
            AppState.setLevel(selectedLevel);
            levelSelect.value = selectedLevel;
            renderStep2();
        });
    }

    // Step 2: Quick Start – Create first event or explore demo
    function renderStep2() {
        overlay.innerHTML = `
            <div class="onboarding-container">
                <h1>Lass uns dein erstes Event anlegen</h1>
                <p>Wähle eine Vorlage – alles wird automatisch vorausgefüllt. Oder erkunde zuerst die Demo-Events.</p>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:700px;margin:0 auto 32px;text-align:left;">
                    <div class="level-card" data-action="template" data-tpl="firmenevent" style="padding:20px;">
                        <span style="font-size:2rem;">🏢</span>
                        <h3 style="margin-top:8px;">Firmenevent</h3>
                        <p style="font-size:0.8rem;">50-200 Pax, Catering, Indoor</p>
                    </div>
                    <div class="level-card" data-action="template" data-tpl="konferenz" style="padding:20px;">
                        <span style="font-size:2rem;">🎤</span>
                        <h3 style="margin-top:8px;">Konferenz</h3>
                        <p style="font-size:0.8rem;">100-500 Pax, Speaker, Sponsoring</p>
                    </div>
                    <div class="level-card" data-action="template" data-tpl="festival" style="padding:20px;">
                        <span style="font-size:2rem;">🎪</span>
                        <h3 style="margin-top:8px;">Festival / Outdoor</h3>
                        <p style="font-size:0.8rem;">500+ Pax, Genehmigungen, Technik</p>
                    </div>
                    <div class="level-card" data-action="template" data-tpl="hochzeit" style="padding:20px;">
                        <span style="font-size:2rem;">💒</span>
                        <h3 style="margin-top:8px;">Hochzeit</h3>
                        <p style="font-size:0.8rem;">50-150 Gäste, Catering, Deko</p>
                    </div>
                    <div class="level-card" data-action="template" data-tpl="vereinsfest" style="padding:20px;">
                        <span style="font-size:2rem;">🎉</span>
                        <h3 style="margin-top:8px;">Vereinsfest</h3>
                        <p style="font-size:0.8rem;">Kleines Budget, ehrenamtlich</p>
                    </div>
                    <div class="level-card" data-action="template" data-tpl="konzert" style="padding:20px;">
                        <span style="font-size:2rem;">🎵</span>
                        <h3 style="margin-top:8px;">Konzert / Club</h3>
                        <p style="font-size:0.8rem;">100-1000 Pax, Technik-lastig</p>
                    </div>
                </div>

                <div style="display:flex;gap:16px;justify-content:center;">
                    <button class="btn btn-secondary btn-lg" id="btn-skip-wizard">Demo-Events erkunden</button>
                </div>
            </div>
        `;

        // Template selection → create event and go
        overlay.querySelectorAll('[data-action="template"]').forEach(card => {
            card.addEventListener('click', () => {
                const tplKey = card.dataset.tpl;
                const tplInfo = EVENT_TEMPLATES[tplKey];
                const name = tplInfo?.label || 'Neues Event';
                const newEvt = createDefaultEvent(name);
                applyTemplate(newEvt, tplKey);
                newEvt.name = name;
                AppState.addEvent(newEvt);
                AppState.setActiveEvent(newEvt.id);
                overlay.classList.add('hidden');
                renderSidebar();
                updateSidebarFooter();
                Router.navigate('dashboard');
                showToast(`"${name}" erstellt – viel Erfolg!`);
            });
        });

        // Skip wizard
        overlay.querySelector('#btn-skip-wizard').addEventListener('click', () => {
            overlay.classList.add('hidden');
            renderSidebar();
            updateSidebarFooter();
            Router.navigate('events');
        });
    }

    renderStep1();
}


// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
    // Cache DOM
    sidebarNav = document.getElementById('sidebar-nav');
    screenContainer = document.getElementById('screen-container');
    topbarTitle = document.getElementById('topbar-title');
    topbarSubtitle = document.getElementById('topbar-subtitle');
    sidebarFooter = document.getElementById('sidebar-footer');
    levelSelect = document.getElementById('level-select');

    // Load state
    AppState.load();

    // Level selector
    if (levelSelect) {
        levelSelect.value = AppState.userLevel || 2;
        levelSelect.addEventListener('change', () => {
            AppState.setLevel(parseInt(levelSelect.value));
            renderSidebar();
            // Re-render current screen
            handleRoute(Router.getCurrent());
            showToast(`Stufe ${levelSelect.value} aktiviert`);
        });
    }

    // Register routes
    for (const [id, mod] of Object.entries(MODULES)) {
        Router.register(id, (container) => {
            handleRoute(id);
        });
    }

    // Event listeners
    AppState.on('activeEventChanged', () => {
        renderSidebar();
        updateSidebarFooter();
    });

    // Init router
    Router.init(screenContainer, (route) => {
        handleRoute(route);
    });

    // Show onboarding if first time
    if (AppState.userLevel === 0) {
        showOnboarding();
    } else {
        renderSidebar();
        updateSidebarFooter();
    }
});
