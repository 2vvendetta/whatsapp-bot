/**
 * Detects the user's intent from button IDs or free-text keywords.
 * Returns a string intent key or null.
 */

const PATTERNS = [
  { intent: 'shop',        regex: /^(shop|commande?r?|acheter?|produit|catalogue|article)$/i },
  { intent: 'restaurant',  regex: /^(restaurant|manger?|menu|plat|nourriture|repas|livraison|food)$/i },
  { intent: 'rdv',         regex: /^(rdv|rendez.?vous|réserver?|appointment|booking|r\.?d\.?v)$/i },
  { intent: 'info',        regex: /^(info|information|horaire|adresse|contact|où|quand|comment)$/i },
  { intent: 'support',     regex: /^(support|aide|help|problème|question|réclamation|sav)$/i },
];

function detectIntent(text) {
  if (!text) return null;
  const t = text.trim();
  for (const p of PATTERNS) {
    if (p.regex.test(t)) return p.intent;
  }
  return null;
}

module.exports = { detectIntent };
