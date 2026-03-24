/**
 * router.js – Hash-basierte Screen-Navigation
 * Event-Planer V3
 */

import AppState from './state.js';
import { isModuleLocked } from './levels.js';

const Router = {
    currentRoute: null,
    _handlers: {},
    _container: null,
    _onNavigate: null,

    init(container, onNavigate) {
        this._container = container;
        this._onNavigate = onNavigate;

        window.addEventListener('hashchange', () => this._handleRoute());

        // Initial route
        if (!window.location.hash) {
            window.location.hash = '#events';
        } else {
            this._handleRoute();
        }
    },

    /**
     * Registriert einen Route-Handler
     * @param {string} route - z.B. 'events', 'setup', 'budget'
     * @param {Function} handler - Funktion die den Screen rendert
     */
    register(route, handler) {
        this._handlers[route] = handler;
    },

    /**
     * Navigiert zu einer Route
     */
    navigate(route) {
        window.location.hash = '#' + route;
    },

    _handleRoute() {
        const hash = window.location.hash.slice(1) || 'events';
        const [route, ...params] = hash.split('/');

        // Check if module is locked
        if (route !== 'events' && route !== 'onboarding') {
            if (isModuleLocked(route, AppState.userLevel)) {
                this.navigate('events');
                return;
            }

            // Check if event is selected (except for events screen)
            if (!AppState.activeEventId && route !== 'events') {
                this.navigate('events');
                return;
            }
        }

        this.currentRoute = route;

        const handler = this._handlers[route];
        if (handler && this._container) {
            this._container.innerHTML = '';
            handler(this._container, params);
        }

        if (this._onNavigate) {
            this._onNavigate(route, params);
        }
    },

    /**
     * Gibt die aktuelle Route zurück
     */
    getCurrent() {
        return this.currentRoute || 'events';
    }
};

export default Router;
