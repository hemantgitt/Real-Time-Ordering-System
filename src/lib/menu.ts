export type Category = "Starters" | "Mains" | "Drinks" | "Desserts";

export type MenuItem = {
  id: string;
  category: Category;
  name: string;
  description: string;
  price: number; // in ₹
  veg: boolean;
  image: string;
  emoji: string; // fallback if the photo fails to load
  prepMinutes: number; // typical preparation time
  spice: 0 | 1 | 2 | 3; // 0 = not spicy
  isPopular?: boolean; // shown in the Popular row on the guest menu
};

export const categories: Category[] = ["Starters", "Mains", "Drinks", "Desserts"];

const u = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=240&h=240&q=70`;

export const menu: MenuItem[] = [
  { id: "s1", category: "Starters", name: "Paneer Tikka", description: "Charred cottage cheese, mint chutney, onion salad", price: 285, veg: true, image: u("photo-1567188040759-fb8a883dc6d8"), emoji: "🧀", prepMinutes: 15, spice: 2, isPopular: true },
  { id: "s2", category: "Starters", name: "Chicken 65", description: "Crisp fried chicken with curry leaf and green chilli", price: 325, veg: false, image: "", emoji: "🍗", prepMinutes: 15, spice: 3 },
  { id: "s3", category: "Starters", name: "Hara Bhara Kebab", description: "Spinach and pea patties, tamarind glaze", price: 245, veg: true, image: "/menu/hara-bhara-kebab.jpg", emoji: "🥬", prepMinutes: 12, spice: 1 },

  { id: "m1", category: "Mains", name: "Butter Chicken", description: "Tandoori chicken in a silky tomato-butter gravy", price: 425, veg: false, image: u("photo-1603894584373-5ac82b2ae398"), emoji: "🍛", prepMinutes: 25, spice: 1, isPopular: true },
  { id: "m2", category: "Mains", name: "Dal Makhani", description: "Slow-cooked black lentils finished with cream", price: 345, veg: true, image: "/menu/dal-makhani.jpg", emoji: "🥣", prepMinutes: 20, spice: 1 },
  { id: "m3", category: "Mains", name: "Lamb Biryani", description: "Saffron basmati layered with tender lamb, raita", price: 495, veg: false, image: u("photo-1563379091339-03b21ab4a4f8"), emoji: "🍚", prepMinutes: 30, spice: 2, isPopular: true },

  { id: "d1", category: "Drinks", name: "Masala Chai", description: "Strong tea simmered with ginger and cardamom", price: 95, veg: true, image: "", emoji: "🍵", prepMinutes: 5, spice: 0 },
  { id: "d2", category: "Drinks", name: "Sweet Lassi", description: "Thick chilled yoghurt drink, rose and pistachio", price: 135, veg: true, image: "/menu/sweet-lassi.jpg", emoji: "🥛", prepMinutes: 5, spice: 0, isPopular: true },
  { id: "d3", category: "Drinks", name: "Fresh Lime Soda", description: "Sweet, salted or mixed, over crushed ice", price: 110, veg: true, image: u("photo-1523371054106-bbf80586c38c"), emoji: "🍋", prepMinutes: 5, spice: 0 },

  { id: "e1", category: "Desserts", name: "Gulab Jamun", description: "Two warm milk dumplings in cardamom syrup", price: 145, veg: true, image: "/menu/gulab-jamun.jpg", emoji: "🍮", prepMinutes: 10, spice: 0, isPopular: true },
  { id: "e2", category: "Desserts", name: "Kulfi Falooda", description: "Pistachio kulfi, vermicelli, basil seeds, rose syrup", price: 185, veg: true, image: "", emoji: "🍨", prepMinutes: 8, spice: 0 },
  { id: "e3", category: "Desserts", name: "Rasmalai", description: "Soft cheese discs in chilled saffron milk", price: 165, veg: true, image: "/menu/rasmalai.jpg", emoji: "🥮", prepMinutes: 8, spice: 0 },
];

/** Look an item up by its id. */
export const menuById = new Map(menu.map((m) => [m.id, m]));
