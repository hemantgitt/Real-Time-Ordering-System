export type OrderStatus = "new" | "preparing" | "ready";

export type Order = {
  id: string;
  table: number;
  time: string; // time the order was placed (sample, fixed strings)
  minutesAgo: number; // how long it had been waiting when the page loaded (sample)
  items: { menuId: string; qty: number }[]; // ids from lib/menu.ts
  note?: string;
  status: OrderStatus;
};

export const sampleOrders: Order[] = [
  { id: "o1", minutesAgo: 2, table: 5, time: "8:42 PM", status: "new", items: [{ menuId: "s1", qty: 1 }, { menuId: "m1", qty: 2 }, { menuId: "d2", qty: 2 }], note: "Less spicy for the butter chicken" },
  { id: "o2", minutesAgo: 4, table: 2, time: "8:40 PM", status: "new", items: [{ menuId: "m3", qty: 1 }, { menuId: "d3", qty: 1 }] },
  { id: "o3", minutesAgo: 7, table: 9, time: "8:37 PM", status: "new", items: [{ menuId: "s2", qty: 1 }, { menuId: "s3", qty: 1 }, { menuId: "d1", qty: 2 }], note: "No onions in the kebab" },
  { id: "o4", minutesAgo: 13, table: 7, time: "8:31 PM", status: "preparing", items: [{ menuId: "m2", qty: 2 }, { menuId: "m1", qty: 1 }, { menuId: "e1", qty: 2 }] },
  { id: "o5", minutesAgo: 16, table: 3, time: "8:28 PM", status: "preparing", items: [{ menuId: "s1", qty: 2 }, { menuId: "m3", qty: 2 }], note: "Birthday table, serve desserts together" },
  { id: "o6", minutesAgo: 22, table: 11, time: "8:22 PM", status: "ready", items: [{ menuId: "m1", qty: 1 }, { menuId: "d2", qty: 1 }] },
  { id: "o7", minutesAgo: 26, table: 1, time: "8:18 PM", status: "ready", items: [{ menuId: "e2", qty: 2 }, { menuId: "e3", qty: 1 }] },
];

/** Sample figures for orders already served earlier today. */
export const servedToday = { orders: 38, sales: 21640 };

/** Tables with guests seated but no live order right now (sample). */
export const seatedWithoutOrder = [4, 6, 8];

/** Top sellers today: menu ids from lib/menu.ts and units sold (sample). */
export const topItemsToday: { menuId: string; sold: number }[] = [
  { menuId: "m1", sold: 34 },
  { menuId: "s1", sold: 29 },
  { menuId: "m3", sold: 24 },
  { menuId: "d2", sold: 21 },
  { menuId: "e1", sold: 17 },
];
