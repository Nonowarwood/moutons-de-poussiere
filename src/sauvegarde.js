// Sauvegarde locale (dans ce navigateur) : or, achats de boutique, quêtes
// réussies et cumuls de toutes les parties (pour les quêtes longues).
const CLE = 'moutons-sauvegarde';

// depense : total payé à la boutique (pour pouvoir tout rembourser)
const vide = () => ({ or: 0, achats: {}, quetes: [], totaux: {}, depense: null, personnage: 'acier' });

export function charger() {
  try {
    const s = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!s) return vide();
    return { or: Number(s.or) || 0, achats: { ...(s.achats || {}) }, quetes: [...(s.quetes || [])], totaux: { ...(s.totaux || {}) }, depense: Number.isFinite(s.depense) ? s.depense : null, personnage: typeof s.personnage === 'string' ? s.personnage : 'acier' };
  } catch {
    return vide();
  }
}

export function enregistrer(s) {
  try {
    localStorage.setItem(CLE, JSON.stringify(s));
  } catch {
    /* stockage indisponible : la progression ne sera pas gardée */
  }
}
