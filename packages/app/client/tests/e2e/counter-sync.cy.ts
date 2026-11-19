/// <reference types="cypress" />

import type { ClientCounter, ClientUser } from '@tally/core/client' with { 'resolution-mode': 'import' };

function openAccount(user: ClientUser) {
    cy.visit('/home', {
        onBeforeLoad(win) {
            win.localStorage.setItem('auth_user_profile', JSON.stringify(user));
        },
    });
    // New accounts are not verified, so Home asks for verification at each launch.
    cy.get('[data-testid="verify-email-modal-skip"]').click();
    cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
}

// The synced icon stays visible during background writes; an empty queue means the server has them.
function waitForSyncQueue() {
    cy.window().should((win) => {
        expect(JSON.parse(win.localStorage.getItem('app_sync_queue') || '[]')).to.deep.equal([]);
    });
}

describe('Counter sync recovery', () => {
    let user: ClientUser;

    beforeEach(() => {
        cy.clearCookies();
        cy.clearLocalStorage();
        const credentials = {
            email: `sync-${crypto.randomUUID()}@example.com`,
            password: 'New-password123',
            username: `sync_${crypto.randomUUID().replaceAll('-', '')}`,
        };
        cy.request('POST', '/users', credentials);
        cy.request('POST', '/users/username', { username: credentials.username });
        cy.request('POST', '/users/login', credentials).then(({ body }) => {
            user = body.data.user;
            openAccount(user);
        });
    });

    afterEach(() => {
        cy.request('DELETE', '/users');
    });

    it('saves changes and shows synced when the network flag incorrectly reports offline', () => {
        cy.request('POST', '/counters', { title: 'Water', count: 2 }).then(({ body }) => {
            const counter: ClientCounter = body.data.counter;
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '2');
            cy.window().then((win) => {
                Object.defineProperty(win.navigator, 'onLine', { configurable: true, get: () => false });
                win.dispatchEvent(new Event('offline'));
            });
            cy.intercept('PUT', `**/counters/increment/${counter.id}`).as('increment');
            cy.get(`[data-testid="counter-${counter.id}-increase"]`).click();
            cy.wait('@increment');
            cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
            cy.request('GET', '/counters').then(({ body }) => {
                expect(body.data.counters.find((item: ClientCounter) => item.id === counter.id).count).to.equal(3);
            });
            waitForSyncQueue();
        });
    });

    it('saves a reset with the time zone of this device and keeps the current count', () => {
        cy.request('POST', '/counters', { title: 'Water', count: 2 }).then(({ body }) => {
            const counter: ClientCounter = body.data.counter;
            cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
            cy.get(`[data-testid="counter-${counter.id}-edit"]`).click();
            cy.get('[data-testid="counter-reset-DAILY"]').check();
            cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
            waitForSyncQueue();
            cy.request('GET', '/counters').its('body.data.counters.0').should('include', {
                count: 2,
                resetInterval: 'DAILY',
                resetZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            });
        });
    });

    it('resets the latest count and keeps zero after syncing and clearing the local cache', () => {
        cy.request('POST', '/counters', { title: 'Water', increment: 0.5, count: 2 }).then(({ body }) => {
            const counter: ClientCounter = body.data.counter;
            cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
            cy.request('PUT', `/counters/increment/${counter.id}`, { amount: 0.5 });
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '2.5');
            cy.get(`[data-testid="counter-${counter.id}-reset"]`).click();
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '0');
            cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
            waitForSyncQueue();
            cy.request('GET', '/counters').then(({ body }) => {
                expect(body.data.counters.find((item: ClientCounter) => item.id === counter.id).count).to.equal(0);
            });
            cy.clearLocalStorage();
            openAccount(user);
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '0');
        });
    });

    it('shows a spinner while sync is pending and replaces it when sync finishes', () => {
        let finishSync!: () => void;
        const response = new Cypress.Promise<void>((resolve) => {
            finishSync = resolve;
        });
        cy.intercept('GET', '**/counters', (request) => response.then(() => request.continue())).as('sync');

        cy.reload();
        cy.get('[data-testid="home-sync-spinner"]').should('be.visible');
        cy.get('[data-testid="home-sync-synced-icon"]').should('not.exist');
        cy.then(() => finishSync());
        cy.wait('@sync');
        cy.get('[data-testid="home-sync-spinner"]').should('not.exist');
        cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
    });

    it('repairs a rejected creation after cache loss without losing or duplicating queued taps', () => {
        let available = false;
        let counterId = '';
        cy.intercept('POST', '**/counters', (request) => {
            request.alias = available ? 'created' : 'rejected';
            if (available) request.continue();
            else request.reply({ statusCode: 422, body: { success: false, message: 'Unsupported fields' } });
        });
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-metric"]').type('16oz bottle');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.wait('@rejected').then(({ request }) => {
            counterId = request.body.id;
            cy.get(`[data-testid="counter-${counterId}-increase"]`).click();
        });
        cy.get('[data-testid="home-sync-error-icon"]').should('be.visible');
        cy.visit('/home', {
            onBeforeLoad(win) {
                win.localStorage.removeItem('app_counters');
            },
        });
        cy.get('[data-testid="verify-email-modal-skip"]').click();
        cy.get('[data-testid="home-sync-error-icon"]').should('be.visible');
        cy.then(() => {
            cy.get(`[data-testid="counter-${counterId}-count"]`).should('have.text', '1');
        });
        cy.window().should((win) => {
            const queue = JSON.parse(win.localStorage.getItem('app_sync_queue') || '[]');
            expect(queue.map((item: { type: string }) => item.type)).to.deep.equal(['CREATE', 'INCREMENT']);
        });

        cy.then(() => {
            cy.viewport(390, 844);
            cy.get(`[data-testid="counter-${counterId}-menu"]`).click();
            cy.get(`[data-testid="counter-${counterId}-edit"]`).click();
        });
        cy.get('[data-testid="counter-title"]').clear().type('Water corrected');
        cy.then(() => {
            available = true;
        });
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.wait('@created').its('response.statusCode').should('eq', 201);
        cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
        waitForSyncQueue();
        cy.request('GET', '/counters').then(({ body }) => {
            expect(body.data.counters).to.have.length(1);
            expect(body.data.counters[0]).to.include({
                id: counterId,
                count: 1,
                metric: '16oz bottle',
                title: 'Water corrected',
            });
        });
        cy.clearLocalStorage();
        cy.then(() => openAccount(user));
        cy.then(() => {
            cy.get(`[data-testid="counter-${counterId}-count"]`).should('have.text', '1');
            cy.get(`[data-testid="counter-${counterId}-metric"]`).should('have.text', '16oz bottle');
        });
    });

    it('receives counter creation, edits, and deletion from another session without reloading', () => {
        cy.request('POST', '/counters', { title: 'From phone', metric: 'bottle', increment: 0.5, count: 2 }).then(
            ({ body }) => {
                const counter: ClientCounter = body.data.counter;
                cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '2');
                cy.get(`[data-testid="counter-${counter.id}-metric"]`).should('have.text', 'bottle');
                cy.request('PUT', `/counters/update/${counter.id}`, { title: 'Renamed on phone', metric: 'cup' });
                cy.get(`[data-testid="counter-${counter.id}-title"]`).should('have.text', 'Renamed on phone');
                cy.get(`[data-testid="counter-${counter.id}-metric"]`).should('have.text', 'cup');
                cy.request('DELETE', `/counters/${counter.id}`);
                cy.get(`[data-testid="counter-${counter.id}-count"]`).should('not.exist');
            },
        );
    });

    it('saves count edits without losing taps received while the editor is open', () => {
        cy.request('POST', '/counters', { title: 'Water', increment: 0.5, count: 2 }).then(({ body }) => {
            const counter: ClientCounter = body.data.counter;
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '2').click();
            cy.get('[data-testid="counter-count-value"]').clear().type('10');
            cy.request('PUT', `/counters/increment/${counter.id}`, { amount: 0.5 });
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '2.5');
            cy.get('[data-testid="counter-count-value"]').should('have.value', '10');
            cy.get('[data-testid="counter-count-save"]').click();
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '10.5');
            cy.get('[data-testid="home-sync-synced-icon"]').should('be.visible');
            waitForSyncQueue();
            cy.request('GET', '/counters').then(({ body }) => {
                expect(body.data.counters.find((item: ClientCounter) => item.id === counter.id).count).to.equal(10.5);
            });
            cy.clearLocalStorage();
            openAccount(user);
            cy.get(`[data-testid="counter-${counter.id}-count"]`).should('have.text', '10.5');
        });
    });
});
