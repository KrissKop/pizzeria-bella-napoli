const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const MENU_ITEMS = [
  { name: 'Margherita', description: 'Tomate, mozzarella, basilic frais', category: 'pizza', price: 12, priceLarge: 15, image: 'images/pizzas/margherita.jpg' },
  { name: 'Diavola', description: 'Tomate, mozzarella, jambon, piment', category: 'pizza', price: 14, priceLarge: 17, image: 'images/pizzas/diavola.jpg' },
  { name: 'Quattro Formaggi', description: 'Mozzarella, gorgonzola, parmesan, ricotta', category: 'pizza', price: 15, priceLarge: 18, image: 'images/pizzas/quattro-formaggi.jpg' },
  { name: 'Prosciutto e Funghi', description: 'Tomate, mozzarella, jambon cru, champignons', category: 'pizza', price: 16, priceLarge: 19, image: 'images/pizzas/prosciutto-funghi.jpg' },
  { name: 'Végétarienne', description: 'Tomate, mozzarella, poivrons, olives, aubergines', category: 'pizza', price: 14, priceLarge: 17, image: 'images/pizzas/vegetariana.jpg' },
  { name: 'Calzone', description: 'Tomate, mozzarella, jambon, champignons (pliée)', category: 'pizza', price: 13, priceLarge: null, image: 'images/pizzas/calzone.jpg' },
  { name: 'Spaghetti Carbonara', description: 'Pâtes, œuf, lardons, parmesan, poivre', category: 'pasta', price: 14, priceLarge: null, image: 'images/autres/spaghetti-carbonara.jpg' },
  { name: 'Lasagnes', description: 'Pâtes, viande hachée, béchamel, fromage', category: 'pasta', price: 16, priceLarge: null, image: 'images/autres/lasagna.jpg' },
  { name: 'Tiramisu', description: 'Biscuits, café, mascarpone, cacao', category: 'dessert', price: 6, priceLarge: null, image: 'images/autres/tiramisu.jpg' },
  { name: 'Panna Cotta', description: 'Crème, vanille, coulis de fruits rouges', category: 'dessert', price: 7, priceLarge: null, image: 'images/autres/panna-cotta.jpg' },
  { name: 'Soda (33cl)', description: 'Coca, Fanta, Sprite', category: 'drink', price: 3, priceLarge: null, image: 'images/autres/soda.jpg' },
  { name: 'Eau (1L)', description: 'Plate ou gazeuse', category: 'drink', price: 2, priceLarge: null, image: 'images/autres/eau.jpg' },
];

async function main() {
  for (const item of MENU_ITEMS) {
    await prisma.menuItem.upsert({
      where: { name: item.name },
      update: item,
      create: item,
    });
  }

  const ownerEmail = process.env.OWNER_EMAIL || 'proprietaire@bellanapoli.fr';
  const ownerPassword = process.env.OWNER_PASSWORD || 'ChangeMoi123!';
  const passwordHash = await bcrypt.hash(ownerPassword, 10);

  await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: { email: ownerEmail, passwordHash, name: 'Propriétaire', role: 'owner' },
  });

  console.log(`Compte propriétaire prêt : ${ownerEmail} / ${ownerPassword}`);
  console.log('IMPORTANT : change ce mot de passe dès la première connexion au dashboard.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
