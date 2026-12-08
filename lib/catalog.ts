// Shared catalogue types, labels and price helpers.
// The admin site uses the same shapes, so keep the two in step.

export const WA_NUMBER = "919080363292";
export const INSTAGRAM_URL = "https://www.instagram.com/alpanoes/";

export const CATS = {
  ram: "RAM",
  ssd: "SATA SSD",
  nvme: "NVMe SSD",
  hdd: "Hard Disk",
  gpu: "Graphics Card",
  ext: "External SSD",
  laptop: "Laptops",
} as const;
export type Category = keyof typeof CATS;

export const GRADES = {
  A: { label: "Grade A", desc: "Like new. No visible marks. Fully tested before dispatch." },
  B: { label: "Grade B", desc: "Light scratches or marks. Fully tested, works perfectly." },
  C: { label: "Grade C", desc: "Visible wear. Fully tested, lowest price." },
} as const;
export type Grade = keyof typeof GRADES;

export const STATUSES = ["New", "Confirmed", "Packed", "Shipped", "Delivered"] as const;
export type OrderStatus = (typeof STATUSES)[number] | "Cancelled";
export type Payment = "UPI" | "Cash on Delivery";

export type Product = {
  id: string;
  name: string;
  cat: Category;
  grade: Grade;
  price: number;
  mrp: number;
  stock: number;
  specs: string[];
  featured?: boolean;
};

export type Customer = {
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};

export type OrderLine = { id: string; name: string; price: number; qty: number };

export type Order = {
  id: string;
  date: number;
  userId?: string;
  payment: Payment;
  status: OrderStatus;
  courier: string;
  tracking: string;
  customer: Customer;
  items: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
};

export const FREE_SHIPPING_OVER = 2000;
export const SHIPPING_FEE = 99;

export function orderTotals(lines: { price: number; qty: number }[]) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE;
  return { subtotal, shipping, total: subtotal + shipping };
}

export const inr = (n: number) => "₹" + Number(n).toLocaleString("en-IN");
export const savings = (p: Pick<Product, "price" | "mrp">) =>
  Math.max(0, Math.round((1 - p.price / p.mrp) * 100));
export const waLink = (text: string, number = WA_NUMBER) =>
  `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

export const STATES = [
  "Andhra Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Puducherry", "Punjab", "Rajasthan",
  "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Other",
];

// Sample listings loaded into an empty database. Prices and stock are examples.
export const SEED_PRODUCTS: Product[] = [
  { id: "p1", name: "Samsung 8GB DDR4 3200MHz Laptop RAM", cat: "ram", grade: "A", price: 1150, mrp: 2400, stock: 12, featured: true,
    specs: ["8GB DDR4 SO-DIMM", "3200 MHz", "Fits most laptops from 2017 on", "Pulled from a working machine"] },
  { id: "p2", name: "Kingston 16GB DDR4 2666MHz Desktop RAM", cat: "ram", grade: "A", price: 2300, mrp: 4200, stock: 5,
    specs: ["16GB DDR4 DIMM", "2666 MHz", "For desktops", "Memtest passed"] },
  { id: "p3", name: "Crucial 4GB DDR3L 1600MHz Laptop RAM", cat: "ram", grade: "B", price: 450, mrp: 1200, stock: 20,
    specs: ["4GB DDR3L SO-DIMM", "1600 MHz", "Low-voltage, for older laptops"] },
  { id: "p4", name: 'WD Blue 1TB 2.5" Laptop Hard Disk', cat: "hdd", grade: "A", price: 1500, mrp: 3400, stock: 8, featured: true,
    specs: ["1TB, 5400 RPM", '2.5" SATA', "Health 100% (CrystalDiskInfo)", "Zero bad sectors"] },
  { id: "p5", name: 'Seagate 500GB 2.5" Laptop Hard Disk', cat: "hdd", grade: "B", price: 750, mrp: 2100, stock: 14,
    specs: ["500GB, 5400 RPM", '2.5" SATA', "Health 96%+"] },
  { id: "p6", name: "Samsung 870 EVO 500GB SATA SSD", cat: "ssd", grade: "A", price: 2600, mrp: 4800, stock: 0,
    specs: ["500GB", '2.5" SATA III', "Up to 560 MB/s read", "Health 98%"] },
  { id: "p7", name: "Crucial MX500 1TB SATA SSD", cat: "ssd", grade: "A", price: 4300, mrp: 7600, stock: 0,
    specs: ["1TB", '2.5" SATA III', "Up to 560 MB/s read", "Health 97%"] },
  { id: "p8", name: "WD SN730 512GB NVMe M.2 SSD", cat: "nvme", grade: "A", price: 2400, mrp: 4500, stock: 6, featured: true,
    specs: ["512GB", "M.2 2280 PCIe Gen3", "Up to 3,400 MB/s read", "Health 99%"] },
  { id: "p9", name: "Samsung PM981 256GB NVMe M.2 SSD", cat: "nvme", grade: "B", price: 1300, mrp: 2900, stock: 9,
    specs: ["256GB", "M.2 2280 PCIe Gen3", "Laptop pull", "Health 95%"] },
  { id: "p10", name: "Zotac GTX 1650 4GB GDDR6 Graphics Card", cat: "gpu", grade: "A", price: 7500, mrp: 14500, stock: 2, featured: true,
    specs: ["4GB GDDR6", "No extra power needed", "Stress-tested 2 hrs", "Fans cleaned, thermal paste replaced"] },
  { id: "p11", name: "AMD Radeon RX 580 8GB Graphics Card", cat: "gpu", grade: "B", price: 6200, mrp: 12000, stock: 3,
    specs: ["8GB GDDR5", "1x 8-pin power", "Stress-tested 2 hrs", "Minor marks on backplate"] },
  { id: "p12", name: "500GB Portable External SSD (USB-C)", cat: "ext", grade: "A", price: 4200, mrp: 7000, stock: 4,
    specs: ["500GB", "USB 3.2 Gen2, Type-C", "Up to 1,050 MB/s", "Cable included"] },
  { id: "p13", name: "Lenovo ThinkPad T480 · i5 8th Gen · 8GB · 256GB SSD", cat: "laptop", grade: "B", price: 16500, mrp: 38000, stock: 3, featured: true,
    specs: ["Intel Core i5-8350U", "8GB RAM, 256GB NVMe", '14" Full HD', "Battery 80%+, charger included"] },
  { id: "p14", name: "Dell Latitude 5490 · i5 8th Gen · 8GB · 500GB HDD", cat: "laptop", grade: "C", price: 13500, mrp: 34000, stock: 1,
    specs: ["Intel Core i5-8250U", "8GB RAM, 500GB HDD", '14" HD', "Visible wear on lid, works perfectly"] },
];
