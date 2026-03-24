/**
 * levels.js – Erfahrungslevel-System
 * Steuert Sichtbarkeit von Modulen basierend auf der gewählten Stufe.
 */

// Modul-Definitionen mit Stufen-Zuordnung
export const MODULE_REGISTRY = {
    // -- Global --
    events:         { label: 'Meine Events',             icon: 'home',          category: 'global',       minLevel: 1 },

    // -- A. Finanzen & Wirtschaft --
    setup:          { label: 'Event-Setup',               icon: 'settings',      category: 'finanzen',     minLevel: 1 },
    budget:         { label: 'Budget-Tracking',           icon: 'dollar-sign',   category: 'finanzen',     minLevel: 1 },
    kalkulation:    { label: 'Event-Kalkulation',         icon: 'bar-chart-2',   category: 'finanzen',     minLevel: 2 },
    ticketing:      { label: 'Ticketing-Logik',           icon: 'tag',           category: 'finanzen',     minLevel: 2 },
    sponsoring:     { label: 'Sponsoring-Management',     icon: 'award',         category: 'finanzen',     minLevel: 2 },

    // -- B. Planung & Organisation --
    tasks:          { label: 'Aufgabenmanagement',        icon: 'check-square',  category: 'planung',      minLevel: 1 },
    runsheet:       { label: 'Zeitplan / Runsheet',       icon: 'clock',         category: 'planung',      minLevel: 2 },
    milestones:     { label: 'Meilensteine',              icon: 'flag',          category: 'planung',      minLevel: 2 },
    checklists:     { label: 'Checklisten',               icon: 'list',          category: 'planung',      minLevel: 1 },

    // -- C. Technik & Infrastruktur --
    venue:          { label: 'Venue-Management',          icon: 'map-pin',       category: 'technik',      minLevel: 1 },
    technik:        { label: 'Technische Planung',        icon: 'cpu',           category: 'technik',      minLevel: 3 },
    strom:          { label: 'Stromplanung',              icon: 'zap',           category: 'technik',      minLevel: 3 },
    equipment:      { label: 'Equipment-Verwaltung',      icon: 'package',       category: 'technik',      minLevel: 3 },
    rigging:        { label: 'Rigging-Planer',            icon: 'anchor',        category: 'technik',      minLevel: 2 },

    // -- D. Menschen & Teams --
    dienstleister:  { label: 'Dienstleister',             icon: 'users',         category: 'menschen',     minLevel: 2 },
    crew:           { label: 'Crew-Disposition',          icon: 'user-check',    category: 'menschen',     minLevel: 2 },
    kommunikation:  { label: 'Kommunikations-Hub',        icon: 'message-square',category: 'menschen',     minLevel: 3 },
    gaeste:         { label: 'Gästemanagement',           icon: 'user-plus',     category: 'menschen',     minLevel: 1 },

    // -- E. Sicherheit & Recht --
    genehmigungen:  { label: 'Genehmigungen',             icon: 'file-text',     category: 'sicherheit',   minLevel: 2 },
    vertraege:      { label: 'Vertrags-Tracker',          icon: 'clipboard',     category: 'sicherheit',   minLevel: 3 },
    risiko:         { label: 'Risikobewertung',           icon: 'alert-triangle',category: 'sicherheit',   minLevel: 3 },
    sicherheit:     { label: 'Sicherheitskonzept',        icon: 'shield',        category: 'sicherheit',   minLevel: 3 },

    // -- F. Reporting --
    dashboard:      { label: 'KPI-Dashboard',             icon: 'activity',      category: 'reporting',    minLevel: 1 },
    exportModule:   { label: 'Export-Funktionen',         icon: 'download',      category: 'reporting',    minLevel: 1 },
    postEvent:      { label: 'Post-Event-Analyse',        icon: 'trending-up',   category: 'reporting',    minLevel: 3 },
    multiEvent:     { label: 'Multi-Event-Vergleich',     icon: 'layers',        category: 'reporting',    minLevel: 3 }
};

// Kategorie-Labels
export const CATEGORIES = {
    global:       { label: 'Start',                     collapsible: false },
    finanzen:     { label: 'A. Finanzen & Wirtschaft',  collapsible: true },
    planung:      { label: 'B. Planung & Organisation', collapsible: true },
    technik:      { label: 'C. Technik & Infrastruktur',collapsible: true },
    menschen:     { label: 'D. Menschen & Teams',       collapsible: true },
    sicherheit:   { label: 'E. Sicherheit & Recht',     collapsible: true },
    reporting:    { label: 'F. Reporting & Auswertung', collapsible: true }
};

// Level-Beschreibungen
export const LEVELS = {
    1: {
        name: 'Einsteiger',
        description: 'Perfekt für dein erstes Event. Geführte Eingaben, die wichtigsten Module.',
        features: ['Budget, Aufgaben & Checklisten', 'Gästeliste & Dashboard', 'Venue-Basics & Export', 'Event-Templates & Wizard']
    },
    2: {
        name: 'Fortgeschritten',
        description: 'Für erfahrene Planer. Kalkulation, Zeitpläne, Team-Verwaltung und mehr.',
        features: ['Event-Kalkulation & Szenarien', 'Runsheet / Ablaufplan', 'Crew & Dienstleister', 'Meilensteine & Genehmigungen']
    },
    3: {
        name: 'Profi',
        description: 'Maximale Kontrolle. Technische Planung, Risikobewertung, volle Tiefe.',
        features: ['Technische Gewerke-Planung', 'Strom- & Versorgungsplanung', 'Risikomatrix & Sicherheitskonzept', 'Multi-Event-Vergleich & Post-Event']
    }
};

/**
 * Prüft ob ein Modul für das aktuelle Level sichtbar ist
 */
export function isModuleVisible(moduleId, userLevel) {
    const mod = MODULE_REGISTRY[moduleId];
    if (!mod) return false;
    return userLevel >= mod.minLevel;
}

/**
 * Prüft ob ein Modul gesperrt ist (sichtbar als Platzhalter, aber nicht nutzbar)
 */
export function isModuleLocked(moduleId, userLevel) {
    const mod = MODULE_REGISTRY[moduleId];
    if (!mod) return true;
    return userLevel < mod.minLevel;
}

/**
 * Gibt alle Module zurück, gruppiert nach Kategorie
 */
export function getModulesByCategory(userLevel) {
    const result = {};
    for (const [id, mod] of Object.entries(MODULE_REGISTRY)) {
        if (!result[mod.category]) result[mod.category] = [];
        result[mod.category].push({
            id,
            ...mod,
            locked: userLevel < mod.minLevel
        });
    }
    return result;
}

/**
 * Gibt alle freigeschalteten Module zurück
 */
export function getAvailableModules(userLevel) {
    return Object.entries(MODULE_REGISTRY)
        .filter(([_, mod]) => userLevel >= mod.minLevel)
        .map(([id, mod]) => ({ id, ...mod }));
}
