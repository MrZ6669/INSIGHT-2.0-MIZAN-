import { describe, expect, it } from 'vitest';
import { applyDomLanguage, translateText } from './dom';

describe('screen translator', () => {
  it('translates exact phrases, rules and dotted parts', () => {
    expect(translateText('Factures de vente', 'en')).toBe('Sales invoices');
    expect(translateText('Factures de vente', 'ar')).toBe('فواتير البيع');
    expect(translateText(' 57 % prêt ', 'en')).toBe(' 57% ready ');
    expect(translateText('Où : Mes obligations', 'en')).toBe('Where: My obligations');
    expect(translateText('Dar Yasmine', 'en')).toBeNull();
    expect(translateText('Factures de vente', 'fr')).toBeNull();
  });

  it('switches the page and restores French', async () => {
    document.body.innerHTML = '<p>Annuler</p><input placeholder="Rechercher un document..." />';
    applyDomLanguage('en');
    expect(document.body.textContent).toBe('Cancel');
    expect(document.querySelector('input')?.getAttribute('placeholder')).toBe('Search a document...');
    applyDomLanguage('fr');
    expect(document.body.textContent).toBe('Annuler');
  });
});
