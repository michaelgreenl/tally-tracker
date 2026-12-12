/// <reference types="cypress" />

it('goes Home from a legal page that a signed-in user opens first', () => {
    const user = {
        id: 'legal-reader',
        username: 'reader',
        email: 'legal@example.invalid',
        tier: 'BASIC',
        emailVerified: true,
    };
    cy.intercept('GET', '**/users/check-auth', { body: { success: true, data: { user } } });
    cy.intercept('GET', '**/counters', { body: { success: true, data: { counters: [] } } });
    cy.visit('/legal/privacy', {
        onBeforeLoad: (win) => win.localStorage.setItem('auth_user_profile', JSON.stringify(user)),
    });
    cy.get('[data-testid="legal-back"]').click();
    cy.location('pathname').should('eq', '/home');
});
