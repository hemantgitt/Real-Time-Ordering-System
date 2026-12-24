export type Category = "Starters" | "Mains" | "Drinks" | "Desserts";

/** One tick-box or radio choice inside a group. `price` is the extra cost (negative = cheaper). */
export type OptionChoice = { id: string; label: string; price: number };
/** A group of choices on a dish. Single groups need exactly one choice (the default if none is picked). */
export type OptionGroup = { id: string; label: string; multi?: boolean; defaultId?: string; choices: OptionChoice[] };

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
  options?: OptionGroup[]; // portion, spice level, add-ons
};

export const categories: Category[] = ["Starters", "Mains", "Drinks", "Desserts"];

// Reusable option groups. Choice ids are unique within a dish, so a list of ids is enough to store a choice.
const portion = (halfOff: number): OptionGroup => ({
  id: "portion", label: "Portion", defaultId: "full",
  choices: [{ id: "half", label: "Half", price: -halfOff }, { id: "full", label: "Full", price: 0 }],
});
const spiceLevel: OptionGroup = {
  id: "spice", label: "Spice level", defaultId: "medium",
  choices: [{ id: "mild", label: "Mild", price: 0 }, { id: "medium", label: "Medium", price: 0 }, { id: "hot", label: "Hot", price: 0 }],
};
const addons = (...choices: [string, string, number][]): OptionGroup => ({
  id: "addons", label: "Add-ons", multi: true,
  choices: choices.map(([id, label, price]) => ({ id, label, price })),
});

const u = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=240&h=240&q=70`;

export const menu: MenuItem[] = [
  { id: "s1", category: "Starters", name: "Paneer Tikka", description: "Charred cottage cheese, mint chutney, onion salad", price: 285, veg: true, image: "/menu/panner-tika.webp", emoji: "🧀", prepMinutes: 15, spice: 2, isPopular: true, options: [portion(100), spiceLevel, addons(["mint-chutney", "Extra mint chutney", 20], ["onion-salad", "Onion salad", 25])] },
  { id: "s2", category: "Starters", name: "Chicken 65", description: "Crisp fried chicken with curry leaf and green chilli", price: 325, veg: false, image: "/menu/checken-65.webp", emoji: "🍗", prepMinutes: 15, spice: 3, options: [portion(120), spiceLevel, addons(["mint-dip", "Mint dip", 20], ["lime", "Extra lime wedges", 10])] },
  { id: "s3", category: "Starters", name: "Hara Bhara Kebab", description: "Spinach and pea patties, tamarind glaze", price: 245, veg: true, image: "/menu/hara-bhara-kabab.webp", emoji: "🥬", prepMinutes: 12, spice: 1 },
  { id: "s4", category: "Starters", name: "Chilly Potato", description: "Crisp potato fingers tossed in a spicy, tangy chilli sauce", price: 195, veg: true, image: "/menu/chilly-potatos.jpg", emoji: "🥔", prepMinutes: 12, spice: 2 },

  { id: "m1", category: "Mains", name: "Butter Chicken", description: "Tandoori chicken in a silky tomato-butter gravy", price: 425, veg: false, image: "/menu/butterchicken.jpg", emoji: "🍛", prepMinutes: 25, spice: 1, isPopular: true, options: [portion(150), spiceLevel, addons(["extra-gravy", "Extra gravy", 40], ["butter-naan", "Butter naan", 45])] },
  { id: "m2", category: "Mains", name: "Dal Makhani", description: "Slow-cooked black lentils finished with cream", price: 345, veg: true, image: "/menu/dalmakhani.webp", emoji: "🥣", prepMinutes: 20, spice: 1, options: [portion(120), addons(["butter-naan", "Butter naan", 45], ["extra-cream", "Extra cream", 25])] },
  { id: "m3", category: "Mains", name: "Biryani", description: "Fragrant saffron basmati layered with slow-cooked masala, raita", price: 495, veg: false, image: "/menu/biryani.png", emoji: "🍚", prepMinutes: 30, spice: 2, isPopular: true, options: [portion(170), spiceLevel, addons(["extra-raita", "Extra raita", 30], ["boiled-egg", "Boiled egg", 25])] },
  { id: "m4", category: "Mains", name: "Naan", description: "Soft tandoor-baked bread brushed with garlic and herbs", price: 55, veg: true, image: "/menu/naan.webp", emoji: "🫓", prepMinutes: 8, spice: 0 },

  { id: "d1", category: "Drinks", name: "Masala Chai", description: "Strong tea simmered with ginger and cardamom", price: 95, veg: true, image: "/menu/masala-chai.webp", emoji: "🍵", prepMinutes: 5, spice: 0 },
  { id: "d2", category: "Drinks", name: "Sweet Lassi", description: "Thick chilled yoghurt drink, rose and pistachio", price: 135, veg: true, image: "/menu/sweet-lassi.jpg", emoji: "🥛", prepMinutes: 5, spice: 0, isPopular: true },
  { id: "d3", category: "Drinks", name: "Fresh Lime Soda", description: "Sweet, salted or mixed, over crushed ice", price: 110, veg: true, image: u("photo-1523371054106-bbf80586c38c"), emoji: "🍋", prepMinutes: 5, spice: 0 },
  { id: "d4", category: "Drinks", name: "Cold Coffee", description: "Chilled coffee blended with milk and ice, finished with cream", price: 150, veg: true, image: "/menu/cold-coffe.jpg", emoji: "🧋", prepMinutes: 5, spice: 0 },

  { id: "e1", category: "Desserts", name: "Gulab Jamun", description: "Two warm milk dumplings in cardamom syrup", price: 145, veg: true, image: "/menu/gulab-jamun.jpg", emoji: "🍮", prepMinutes: 10, spice: 0, isPopular: true },
  { id: "e2", category: "Desserts", name: "Kulfi Falooda", description: "Pistachio kulfi, vermicelli, basil seeds, rose syrup", price: 185, veg: true, image: "/menu/kulfi-faluda.avif", emoji: "🍨", prepMinutes: 8, spice: 0 },
  { id: "e3", category: "Desserts", name: "Rasmalai", description: "Soft cheese discs in chilled saffron milk", price: 165, veg: true, image: "/menu/rasmalai.webp", emoji: "🥮", prepMinutes: 8, spice: 0 },
  { id: "e4", category: "Desserts", name: "Gajar Halwa", description: "Slow-cooked grated carrot pudding with almonds and khoya", price: 175, veg: true, image: "/menu/gajar-halwa.jpg", emoji: "🥕", prepMinutes: 5, spice: 0 },
];

/** Look an item up by its id. */
export const menuById = new Map(menu.map((m) => [m.id, m]));


/** Every group of a dish that has a "pick one" choice starts on its default. */
export function defaultChoices(item: MenuItem): string[] {
  return (item.options ?? []).filter((g) => !g.multi).map((g) => g.defaultId ?? g.choices[0].id);
}

/** Extra cost of a list of choice ids (no checking: for showing prices of saved orders). */
export function optionsDelta(menuId: string, ids: string[] = []): number {
  const groups = menuById.get(menuId)?.options ?? [];
  return groups.flatMap((g) => g.choices).filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.price, 0);
}

/** Readable names of the saved choices, in menu order: ["Half", "Hot", "Extra gravy"]. */
export function optionLabels(menuId: string, ids: string[] = []): string[] {
  const groups = menuById.get(menuId)?.options ?? [];
  return groups.flatMap((g) => g.choices).filter((c) => ids.includes(c.id)).map((c) => c.label);
}

/**
 * Checks a customer's choices against the dish and returns them in a fixed order, with defaults
 * filled in. Returns null when something is not allowed. The server uses this, never the browser's price.
 */
export function checkOptions(menuId: string, ids: unknown): { ids: string[]; delta: number } | null {
  const groups = menuById.get(menuId)?.options ?? [];
  if (ids === undefined) ids = [];
  if (!Array.isArray(ids) || ids.length > 20 || ids.some((x) => typeof x !== "string")) return null;
  const picked = new Set(ids as string[]);
  if (picked.size !== ids.length) return null;
  const valid = new Set(groups.flatMap((g) => g.choices.map((c) => c.id)));
  if ([...picked].some((x) => !valid.has(x))) return null;
  const out: string[] = [];
  for (const g of groups) {
    const inGroup = g.choices.filter((c) => picked.has(c.id)).map((c) => c.id);
    if (!g.multi) {
      if (inGroup.length > 1) return null;
      out.push(inGroup[0] ?? g.defaultId ?? g.choices[0].id);
    } else out.push(...inGroup);
  }
  return { ids: out, delta: optionsDelta(menuId, out) };
}
