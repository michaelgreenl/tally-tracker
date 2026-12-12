/// <reference types="cypress" />

describe('Login controls', () => {
    for (const route of ['/login', '/register', '/forgot-password']) {
        it(`rejects malformed email locally on ${route}`, () => {
            const recovery = route === '/forgot-password';
            const prefix = recovery ? 'email-auth' : 'auth';
            const endpoint = recovery
                ? '**/users/reset-password/request'
                : route === '/login'
                  ? '**/users/login'
                  : '**/users';
            cy.intercept('POST', endpoint, { statusCode: 401, body: { success: false } }).as('submit');
            cy.visit(route);
            if (!recovery) cy.get('[data-testid="auth-password"]').type('Valid-password123');

            for (const email of ['', '@@@@', 'person@', 'person@example..com']) {
                cy.get(`[data-testid="${prefix}-email"]`).clear();
                if (email) cy.get(`[data-testid="${prefix}-email"]`).type(email);
                cy.get(`[data-testid="${prefix}-${recovery ? 'request' : 'submit'}"]`).click();
                cy.get(`[data-testid="${prefix}-error"]`).should('be.visible');
                cy.get('@submit.all').should('have.length', 0);
            }

            cy.get(`[data-testid="${prefix}-email"]`).clear().type('person+test@example.com');
            cy.get(`[data-testid="${prefix}-${recovery ? 'request' : 'submit'}"]`).click();
            cy.wait('@submit').its('request.body.email').should('eq', 'person+test@example.com');
        });
    }

    it('requires a password before either login submit action sends a request', () => {
        cy.intercept('POST', '**/users/login', { statusCode: 401, body: { success: false } }).as('login');
        cy.visit('/login');
        cy.get('[data-testid="auth-email"]').type('person@example.com');
        cy.get('[data-testid="auth-submit"]').click();
        cy.get('[data-testid="auth-error"]').should('be.visible');
        cy.get('@login.all').should('have.length', 0);
        cy.get('[data-testid="auth-password"]').type('{enter}');
        cy.get('@login.all').should('have.length', 0);
        cy.get('[data-testid="auth-submit-loading"]').should('not.exist');
        // Existing passwords need not satisfy new-password complexity rules.
        cy.get('[data-testid="auth-password"]').type('old-password{enter}');
        cy.wait('@login').its('request.body.password').should('eq', 'old-password');
    });

    it('opens Home first and preserves login and registration Back navigation', () => {
        cy.visit('/');
        cy.location('pathname').should('eq', '/home');
        cy.get('[data-testid="home-login"]').click();
        cy.location('pathname').should('eq', '/login');
        cy.get('[data-testid="auth-switch-mode"]').click();
        cy.get('[data-testid="auth-register-back"]').click();
        cy.location('pathname').should('eq', '/login');
        cy.get('[data-testid="auth-login-back"]').filter(':visible').click();
        cy.location('pathname').should('eq', '/home');

        cy.get('[data-testid="home-login"]').click();
        cy.get('[data-testid="continue-as-guest"]').click();
        cy.location('pathname').should('eq', '/home');

        cy.visit('/login');
        cy.get('[data-testid="auth-login-back"]').click();
        cy.location('pathname').should('eq', '/home');

        cy.visit('/register');
        cy.get('[data-testid="auth-switch-mode"]').click();
        cy.get('[data-testid="auth-login-back"]').click();
        cy.location('pathname').should('eq', '/register');
        cy.get('[data-testid="auth-register-back"]').click();
        cy.location('pathname').should('eq', '/login');
    });

    it('opens Home as a guest when a saved session has expired', () => {
        cy.intercept('GET', '**/users/check-auth', { statusCode: 401, body: { success: false } }).as('checkAuth');
        cy.intercept('POST', '**/users/refresh', { statusCode: 401, body: { success: false } }).as('refresh');
        cy.visit('/', {
            onBeforeLoad: (win) =>
                win.localStorage.setItem(
                    'auth_user_profile',
                    JSON.stringify({ id: 'expired-user', email: 'expired@example.com', username: 'expired' }),
                ),
        });
        cy.wait('@checkAuth');
        cy.wait('@refresh');
        cy.location('pathname').should('eq', '/home');
        cy.get('[data-testid="home-login"]').should('be.visible');
    });

    it('follows the routes of the account links', () => {
        cy.visit('/login');

        for (const [testID, pathname] of [
            ['auth-switch-mode', '/register'],
            ['auth-switch-mode', '/login'],
            ['auth-forgot-password', '/forgot-password'],
        ]) {
            cy.get('[data-testid="auth-scroll"]').filter(':visible').scrollTo('bottom');
            cy.get(`[data-testid="${testID}"]`).filter(':visible').should('have.length', 1).click();
            cy.location('pathname').should('eq', pathname);
        }
    });

    it('toggles Remember me only from the checkbox, including keyboard input', () => {
        cy.visit('/login');
        cy.get('[data-testid="auth-remember-me-label"]').click();
        cy.get('[data-testid="auth-remember-me"]').should('not.be.checked').click().should('be.checked');
        cy.get('[data-testid="auth-remember-me-label"]').click();
        cy.get('[data-testid="auth-remember-me"]').should('be.checked').focus().type(' ').should('not.be.checked');
    });

    it('keeps the active auth field focused when the browser scrolls', () => {
        cy.viewport(375, 300);
        for (const [route, field, scroll] of [
            ['/login', 'auth-email', 'auth-scroll'],
            ['/register', 'auth-email', 'auth-scroll'],
            ['/forgot-password', 'email-auth-email', 'email-auth-scroll'],
        ]) {
            cy.visit(route);
            cy.get(`[data-testid="${field}"]`).focus();
            cy.get(`[data-testid="${scroll}"]`).scrollTo('bottom', { duration: 200 });
            cy.get(`[data-testid="${field}"]`).should('have.focus');
        }
    });

    it('submits the current checkbox value on each login attempt', () => {
        cy.clearCookies();
        cy.clearLocalStorage();
        cy.intercept('POST', '**/users/login', {
            statusCode: 401,
            body: { success: false, message: 'Incorrect password.' },
        }).as('login');
        cy.visit('/login');
        cy.get('[data-testid="auth-email"]').type('checkbox@example.invalid');
        cy.get('[data-testid="auth-password"]').type('incorrect-password');

        cy.get('[data-testid="auth-remember-me"]').should('not.be.checked').click().should('be.checked');
        cy.get('[data-testid="auth-submit"]').click();
        cy.wait('@login').its('request.body.rememberMe').should('eq', true);

        cy.get('[data-testid="auth-remember-me"]').click().should('not.be.checked');
        cy.get('[data-testid="auth-submit"]').click();
        cy.wait('@login').its('request.body.rememberMe').should('eq', false);
    });
});
