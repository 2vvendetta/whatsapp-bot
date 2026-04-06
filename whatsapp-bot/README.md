# 🤖 WhatsApp Business Bot

Chatbot multi-secteur pour WhatsApp Business — Commerce, Restauration, Services.

## Fonctionnalités

| Module | Fonctionnalités |
|--------|----------------|
| 🛒 Commerce | Catalogue, panier, commande, livraison, paiement |
| 🍽️ Restauration | Menu par catégorie, commande, livraison/à emporter/sur place |
| 📅 Services | Prise de RDV, choix du service, créneau, confirmation |
| ℹ️ Infos | Horaires, adresse, contact, modes de paiement |
| 💬 Support | FAQ, IA (Claude), escalade vers agent humain |

---

## Installation

### 1. Prérequis

- **Node.js** v18+ : https://nodejs.org
- **Compte Meta Developer** : https://developers.facebook.com
- **ngrok** (pour les tests) : https://ngrok.com

### 2. Cloner et installer

```bash
git clone <votre-repo>
cd whatsapp-business-bot
npm install
cp .env.example .env
```

### 3. Configurer les variables d'environnement

Éditez le fichier `.env` :

```env
WHATSAPP_TOKEN=      # Token permanent Meta
PHONE_NUMBER_ID=     # ID de votre numéro WhatsApp Business
WEBHOOK_VERIFY_TOKEN= # Mot de passe webhook (vous choisissez)
ANTHROPIC_API_KEY=   # (optionnel) Clé Claude AI
PORT=3000
```

### 4. Obtenir vos clés Meta

1. Allez sur https://developers.facebook.com
2. Créez une application → **Business** → **WhatsApp**
3. Ajoutez un numéro de téléphone test
4. Copiez le **Temporary Access Token** → `WHATSAPP_TOKEN`
5. Copiez le **Phone Number ID** → `PHONE_NUMBER_ID`

### 5. Exposer le serveur avec ngrok

```bash
# Terminal 1 : démarrer le bot
npm run dev

# Terminal 2 : exposer publiquement
ngrok http 3000
```

Copiez l'URL ngrok (ex: `https://abc123.ngrok.io`)

### 6. Configurer le Webhook Meta

Dans le dashboard Meta Developer → WhatsApp → Configuration :

- **URL de rappel** : `https://abc123.ngrok.io/webhook`
- **Token de vérification** : la valeur de `WEBHOOK_VERIFY_TOKEN` dans votre `.env`
- **Champs souscrits** : `messages`

Cliquez **Verify and Save**.

---

## Personnalisation

### Modifier le catalogue produits

Éditez `src/modules/commerce.js` → tableau `CATALOGUE` :

```js
const CATALOGUE = [
  { id: 'p1', name: 'Votre produit', price: 5000, emoji: '🎁', desc: 'Description' },
  // ...
];
```

### Modifier le menu restaurant

Éditez `src/modules/restaurant.js` → objet `MENU`.

### Modifier les services et créneaux RDV

Éditez `src/modules/services.js` → tableaux `SERVICES` et `SLOTS`.

### Modifier les infos entreprise

Éditez `src/modules/services.js` → constante `BUSINESS_INFO`.

---

## API Admin

Accédez aux données via les endpoints REST :

```
GET /admin/orders        → Liste des commandes
GET /admin/appointments  → Liste des rendez-vous
GET /admin/stats         → Statistiques globales
```

---

## Architecture

```
src/
├── index.js                    ← Serveur Express + webhook
├── handlers/
│   ├── messageHandler.js       ← Router principal
│   ├── webhookHandler.js       ← Vérification Meta
│   └── adminHandler.js         ← API dashboard
├── modules/
│   ├── commerce.js             ← Module boutique
│   ├── restaurant.js           ← Module restaurant
│   ├── services.js             ← Module RDV + infos
│   └── support.js              ← FAQ + Claude AI
└── utils/
    ├── whatsapp.js             ← Appels API Meta
    ├── session.js              ← Gestion des sessions
    ├── intentDetector.js       ← Détection d'intention
    └── dataStore.js            ← Persistance données
```

---

## Production

Pour la production, il est recommandé de :

1. **Remplacer le stockage de sessions** (`src/utils/session.js`) par Redis ou MongoDB
2. **Remplacer le dataStore** (`src/utils/dataStore.js`) par une vraie base de données
3. **Déployer sur un serveur** (Render, Railway, VPS) avec un domaine HTTPS fixe
4. **Obtenir un token permanent** Meta en soumettant l'app à révision
5. **Activer les templates** pour les notifications proactives (rappels RDV)

---

## Support

Bot conçu pour les entreprises de Douala, Cameroun.  
Modules adaptables à tout contexte francophone.
