/* Static seed data for the Agatesedge electronics marketplace. Prices are in Naira. */
import type { SpecField } from "../src/server/domain/specs";

const sel = (key: string, label: string, options: string[], unit?: string): SpecField => ({
  key,
  label,
  type: "select",
  options,
  unit,
  filterable: true,
});
const txt = (key: string, label: string, unit?: string): SpecField => ({ key, label, type: "text", unit });
const num = (key: string, label: string, unit?: string): SpecField => ({ key, label, type: "number", unit });

const RAM = sel("ram", "RAM", ["2GB", "3GB", "4GB", "6GB", "8GB", "12GB", "16GB", "32GB"]);
const STORAGE = sel("storage", "Storage", ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB", "2TB"]);

export interface SeedCategory {
  name: string;
  slug: string;
  icon: string;
  description: string;
  specTemplate: SpecField[];
  children: Array<{ name: string; slug: string }>;
}

export const CATEGORIES: SeedCategory[] = [
  {
    name: "Electrical",
    slug: "electrical",
    icon: "PlugZap",
    description: "Cables, switches, sockets, breakers and lighting for homes, offices and construction sites.",
    specTemplate: [
      txt("type", "Type"),
      txt("rating", "Rating"),
      sel("voltage", "Voltage", ["12V", "24V", "220–240V", "380–415V", "450/750V", "600/1000V"]),
      num("length", "Length", "m"),
      num("quantity", "Pack quantity", "pcs"),
      sel("standard", "Certification", ["SONCAP", "IEC", "BS", "None stated"]),
    ],
    children: [
      { name: "Cables & Wires", slug: "cables-wires" },
      { name: "Switches & Sockets", slug: "switches-sockets" },
      { name: "Breakers & Distribution", slug: "breakers-distribution" },
      { name: "Lighting", slug: "lighting" },
      { name: "Wiring Accessories", slug: "wiring-accessories" },
    ],
  },
  {
    name: "Computer Networking",
    slug: "computer-networking",
    icon: "Network",
    description: "Routers, switches, access points, structured cabling and racks for homes and businesses.",
    specTemplate: [
      txt("type", "Type"),
      txt("ports", "Ports"),
      sel("speed", "Max speed", ["100 Mbps", "1 Gbps", "2.5 Gbps", "10 Gbps"]),
      sel("wifi", "Wi-Fi standard", ["Wi-Fi 5", "Wi-Fi 6", "Wi-Fi 6E", "Wi-Fi 7", "None"]),
      sel("poe", "PoE", ["Yes", "No"]),
      txt("coverage", "Coverage / length"),
    ],
    children: [
      { name: "Routers & Modems", slug: "routers-modems" },
      { name: "Network Switches", slug: "network-switches" },
      { name: "Access Points & Mesh Wi-Fi", slug: "access-points-mesh" },
      { name: "Network Cables & Connectors", slug: "network-cables" },
      { name: "Racks & Tools", slug: "racks-tools" },
    ],
  },
  {
    name: "Phones & Tablets",
    slug: "phones-tablets",
    icon: "Smartphone",
    description: "Smartphones, tablets and feature phones from trusted sellers.",
    specTemplate: [
      RAM,
      STORAGE,
      num("screenSize", "Screen size", "inches"),
      num("battery", "Battery", "mAh"),
      txt("camera", "Main camera"),
      sel("os", "Operating system", ["Android", "iOS", "Other"]),
      sel("network", "Network", ["2G", "4G", "5G"]),
      sel("sim", "SIM", ["Single SIM", "Dual SIM", "eSIM + Nano SIM"]),
    ],
    children: [
      { name: "Smartphones", slug: "smartphones" },
      { name: "Tablets", slug: "tablets" },
      { name: "Feature Phones", slug: "feature-phones" },
    ],
  },
  {
    name: "Laptops & Computers",
    slug: "laptops-computers",
    icon: "Laptop",
    description: "Laptops, desktops, monitors and refurbished business machines.",
    specTemplate: [
      txt("processor", "Processor"),
      RAM,
      txt("storage", "Storage"),
      num("screenSize", "Screen size", "inches"),
      txt("graphics", "Graphics"),
      sel("os", "Operating system", ["Windows 11", "macOS", "Linux", "ChromeOS", "None"]),
    ],
    children: [
      { name: "Laptops", slug: "laptops" },
      { name: "Monitors", slug: "monitors" },
      { name: "Computer Accessories", slug: "computer-accessories" },
    ],
  },
  {
    name: "Audio",
    slug: "audio",
    icon: "Headphones",
    description: "Headphones, earbuds and speakers.",
    specTemplate: [
      sel("type", "Type", ["Over-ear", "On-ear", "In-ear", "Portable speaker", "Party speaker", "Soundbar"]),
      sel("connectivity", "Connectivity", ["Bluetooth", "Wired", "Bluetooth + Wired"]),
      num("batteryLife", "Battery life", "hours"),
      sel("anc", "Noise cancelling", ["Yes", "No"]),
      txt("waterResistance", "Water resistance"),
    ],
    children: [
      { name: "Headphones", slug: "headphones" },
      { name: "Earbuds", slug: "earbuds" },
      { name: "Speakers", slug: "speakers" },
    ],
  },
  {
    name: "TVs & Displays",
    slug: "tvs-displays",
    icon: "Tv",
    description: "Smart TVs and projectors for every room.",
    specTemplate: [
      num("screenSize", "Screen size", "inches"),
      sel("resolution", "Resolution", ["HD", "Full HD", "4K UHD", "8K"]),
      sel("panel", "Panel", ["LED", "QLED", "OLED", "DLP"]),
      txt("smartOs", "Smart platform"),
      num("refreshRate", "Refresh rate", "Hz"),
    ],
    children: [
      { name: "Smart TVs", slug: "smart-tvs" },
      { name: "Projectors", slug: "projectors" },
    ],
  },
  {
    name: "Gaming",
    slug: "gaming",
    icon: "Gamepad2",
    description: "Consoles, controllers and games.",
    specTemplate: [
      sel("platform", "Platform", ["PlayStation 5", "Xbox Series", "Nintendo Switch", "PC"]),
      txt("storage", "Storage"),
      txt("edition", "Edition"),
    ],
    children: [
      { name: "Consoles", slug: "consoles" },
      { name: "Controllers", slug: "controllers" },
      { name: "Video Games", slug: "video-games" },
    ],
  },
  {
    name: "Cameras & Drones",
    slug: "cameras-drones",
    icon: "Camera",
    description: "Digital cameras, action cameras and drones.",
    specTemplate: [
      txt("sensor", "Sensor"),
      num("megapixels", "Resolution", "MP"),
      sel("video", "Max video", ["1080p", "4K", "5.3K", "8K"]),
      txt("lens", "Lens / mount"),
    ],
    children: [
      { name: "Digital Cameras", slug: "digital-cameras" },
      { name: "Action Cameras", slug: "action-cameras" },
      { name: "Drones", slug: "drones" },
    ],
  },
  {
    name: "Smart Home",
    slug: "smart-home",
    icon: "House",
    description: "Smart plugs, lighting and security cameras.",
    specTemplate: [
      sel("connectivity", "Connectivity", ["Wi-Fi", "Zigbee", "Bluetooth"]),
      sel("assistant", "Voice assistant", ["Alexa", "Google Assistant", "Alexa + Google", "None"]),
      txt("power", "Power"),
    ],
    children: [
      { name: "Smart Plugs & Lighting", slug: "smart-plugs-lighting" },
      { name: "Security Cameras", slug: "security-cameras" },
    ],
  },
  {
    name: "Power & Energy",
    slug: "power-energy",
    icon: "BatteryCharging",
    description: "Power banks, inverters, batteries and solar — stay powered through outages.",
    specTemplate: [txt("capacity", "Capacity"), txt("output", "Output"), txt("ports", "Ports / interface")],
    children: [
      { name: "Power Banks", slug: "power-banks" },
      { name: "Inverters & Batteries", slug: "inverters-batteries" },
      { name: "Solar Panels & Controllers", slug: "solar" },
    ],
  },
  {
    name: "Accessories",
    slug: "accessories",
    icon: "Cable",
    description: "Chargers, cables, cases, storage and bags for your phone, laptop and everyday tech.",
    specTemplate: [
      txt("compatibility", "Compatible with"),
      txt("capacity", "Capacity / output"),
      txt("material", "Material"),
      txt("colour", "Colour"),
    ],
    children: [
      { name: "Chargers & Cables", slug: "chargers-cables" },
      { name: "Phone Cases & Protectors", slug: "cases-protectors" },
      { name: "Storage & Memory", slug: "storage-memory" },
      { name: "Bags & Stands", slug: "bags-stands" },
    ],
  },
  {
    name: "Electronic Components",
    slug: "electronic-components",
    icon: "Cpu",
    description: "Microcontrollers, sensors, passives and tools for makers and engineering students.",
    specTemplate: [
      txt("type", "Type"),
      txt("voltage", "Operating voltage"),
      txt("interface", "Interface"),
      num("quantity", "Pack quantity", "pcs"),
    ],
    children: [
      { name: "Development Boards", slug: "development-boards" },
      { name: "Sensors & Modules", slug: "sensors-modules" },
      { name: "Passive Components", slug: "passive-components" },
      { name: "Tools & Test Equipment", slug: "tools-test-equipment" },
    ],
  },
];

export const BRANDS = [
  "Apple", "Samsung", "Tecno", "Infinix", "Xiaomi", "itel", "Nokia", "HP", "Dell", "Lenovo", "ASUS",
  "Logitech", "Sony", "JBL", "Oraimo", "Anker", "LG", "Hisense", "Nintendo", "Microsoft", "Canon",
  "Nikon", "GoPro", "DJI", "TP-Link", "Arduino", "Raspberry Pi", "Espressif", "Baseus", "Felicity Solar",
  "Luminous", "Haier Thermocool", "UNI-T", "Coleman Cables", "Nigerchin", "Schneider Electric", "Legrand",
  "Chint", "Philips", "Ubiquiti", "MikroTik", "Cisco", "SanDisk", "Kingston", "Seagate", "Spigen", "Jinko Solar",
];

export interface SeedVendor {
  key: string;
  ownerName: string;
  email: string;
  storeName: string;
  description: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  status: "APPROVED" | "PENDING";
  commissionBps?: number;
  yearsExperience?: number;
  qualifications?: string;
}

export const VENDORS: SeedVendor[] = [
  {
    key: "gadgethub",
    ownerName: "Daniel Eze",
    email: "vendor1@demo.test",
    storeName: "Gadget Hub Lagos",
    description: "Authentic smartphones, tablets and accessories. UK-used and brand new. Computer Village, Ikeja.",
    city: "Ikeja",
    state: "Lagos",
    address: "12 Otigba Street, Computer Village",
    phone: "08031234501",
    bankCode: "058",
    bankName: "Guaranty Trust Bank",
    accountNumber: "0123456781",
    status: "APPROVED",
  },
  {
    key: "technova",
    ownerName: "Grace Adebayo",
    email: "vendor2@demo.test",
    storeName: "TechNova Computers",
    description: "Laptops, monitors and gaming gear with genuine warranty. Delivery nationwide from Abuja.",
    city: "Wuse II",
    state: "FCT",
    address: "Plot 45 Aminu Kano Crescent",
    phone: "08051234502",
    bankCode: "057",
    bankName: "Zenith Bank",
    accountNumber: "2012345672",
    status: "APPROVED",
    commissionBps: 800,
  },
  {
    key: "circuit",
    ownerName: "Chinedu Okeke",
    email: "vendor3@demo.test",
    storeName: "Circuit Corner Electronics",
    description: "Arduino, Raspberry Pi, sensors and components for students, hobbyists and engineers.",
    city: "Enugu",
    state: "Enugu",
    address: "7 Ogui Road",
    phone: "08061234503",
    bankCode: "044",
    bankName: "Access Bank",
    accountNumber: "0690000031",
    status: "APPROVED",
  },
  {
    key: "powerplus",
    ownerName: "Halima Yusuf",
    email: "vendor4@demo.test",
    storeName: "PowerPlus Energy & Home",
    description: "Inverters, solar batteries, power banks and smart TVs. Beat the outages.",
    city: "Ibadan",
    state: "Oyo",
    address: "22 Ring Road, Challenge",
    phone: "08071234504",
    bankCode: "033",
    bankName: "United Bank For Africa",
    accountNumber: "1012345674",
    status: "APPROVED",
    yearsExperience: 7,
    qualifications: "Certified inverter and solar installer",
  },
  {
    key: "soundvision",
    ownerName: "Segun Alabi",
    email: "vendor5@demo.test",
    storeName: "Sound & Vision Store",
    description: "Premium audio and home theatre equipment.",
    city: "Port Harcourt",
    state: "Rivers",
    address: "3 Aba Road",
    phone: "08091234505",
    bankCode: "070",
    bankName: "Fidelity Bank",
    accountNumber: "5012345675",
    status: "PENDING",
  },
  {
    key: "sparkline",
    ownerName: "Kelechi Obi",
    email: "vendor6@demo.test",
    storeName: "Sparkline Electricals",
    description: "Genuine cables, switches, breakers and lighting for electricians, contractors and homeowners.",
    city: "Ojo",
    state: "Lagos",
    address: "Block D4, Alaba International Market",
    phone: "08081234506",
    bankCode: "011",
    bankName: "First Bank of Nigeria",
    accountNumber: "3012345676",
    status: "APPROVED",
    yearsExperience: 9,
    qualifications: "NEMSA licensed electrical installer",
  },
  {
    key: "netcore",
    ownerName: "Tolu Bankole",
    email: "vendor7@demo.test",
    storeName: "NetCore Networks",
    description: "Business networking: routers, PoE switches, access points and structured cabling, with installation support.",
    city: "Wuse",
    state: "FCT",
    address: "14 Adetokunbo Ademola Crescent",
    phone: "08091234507",
    bankCode: "232",
    bankName: "Sterling Bank",
    accountNumber: "0072345677",
    status: "APPROVED",
    yearsExperience: 11,
    qualifications: "Cisco CCNA · certified structured cabling installer",
  },
  // Service providers: engineers and technicians who mainly sell their work.
  {
    key: "brightline",
    ownerName: "Chinedu Okeke",
    email: "vendor8@demo.test",
    storeName: "Brightline Electrical Services",
    description:
      "Residential and commercial electrical contractor. Wiring, distribution boards, changeovers, fault finding and safety inspections, done neatly and to code.",
    city: "Surulere",
    state: "Lagos",
    address: "27 Adeniran Ogunsanya Street",
    phone: "08031234508",
    bankCode: "058",
    bankName: "Guaranty Trust Bank",
    accountNumber: "0212345678",
    status: "APPROVED",
    yearsExperience: 12,
    qualifications: "COREN registered engineer · NEMSA licensed electrical installer",
  },
  {
    key: "sunharvest",
    ownerName: "Ngozi Eze",
    email: "vendor9@demo.test",
    storeName: "SunHarvest Solar Installers",
    description: "Solar and inverter systems for homes, clinics and small offices in Abuja and the North. Free load assessment before every quote.",
    city: "Gwarinpa",
    state: "FCT",
    address: "Plot 112, 3rd Avenue",
    phone: "08061234509",
    bankCode: "057",
    bankName: "Zenith Bank",
    accountNumber: "2212345679",
    status: "APPROVED",
    yearsExperience: 8,
    qualifications: "NAPTIN certified solar PV installer",
  },
  {
    key: "safewatch",
    ownerName: "Ebiye Tamuno",
    email: "vendor10@demo.test",
    storeName: "SafeWatch Security Systems",
    description: "CCTV, alarms, electric fencing and office networks for homes, estates and businesses. Based in Port Harcourt, working across the South and in Lagos and Abuja.",
    city: "Port Harcourt",
    state: "Rivers",
    address: "41 Trans-Amadi Road",
    phone: "08091234510",
    bankCode: "044",
    bankName: "Access Bank",
    accountNumber: "0812345680",
    status: "APPROVED",
    yearsExperience: 6,
    qualifications: "Certified CCTV and access-control installer",
  },
  {
    key: "coolpoint",
    ownerName: "Bisi Adebayo",
    email: "vendor11@demo.test",
    storeName: "CoolPoint Cooling & Appliance Repairs",
    description: "Air-conditioner installation and servicing, generator maintenance and appliance repairs in Ibadan, Lagos and the South-West.",
    city: "Ibadan",
    state: "Oyo",
    address: "5 Iwo Road, Agodi Gate",
    phone: "08051234511",
    bankCode: "035",
    bankName: "Wema Bank",
    accountNumber: "0312345681",
    status: "APPROVED",
    yearsExperience: 10,
    qualifications: "City & Guilds refrigeration and air-conditioning",
  },
];

export const CUSTOMERS = [
  { name: "Chioma Okafor", email: "customer@demo.test", city: "Lekki", state: "Lagos", line1: "15 Admiralty Way", phone: "08021112233" },
  { name: "Tunde Bakare", email: "tunde@demo.test", city: "Yaba", state: "Lagos", line1: "4 Herbert Macaulay Way", phone: "08022223344" },
  { name: "Aisha Bello", email: "aisha@demo.test", city: "Kano", state: "Kano", line1: "18 Zoo Road", phone: "08033334455" },
  { name: "Emeka Nwosu", email: "emeka@demo.test", city: "Nsukka", state: "Enugu", line1: "UNN Campus, Hall 3", phone: "08044445566" },
  { name: "Funke Adeyemi", email: "funke@demo.test", city: "Ibadan", state: "Oyo", line1: "9 Bodija Road", phone: "08055556677" },
  { name: "Ibrahim Musa", email: "ibrahim@demo.test", city: "Garki", state: "FCT", line1: "21 Ahmadu Bello Way", phone: "08066667788" },
];

export interface SeedProduct {
  vendor: string;
  category: string; // child slug
  brand?: string;
  name: string;
  price: number;
  compareAt?: number;
  stock: number;
  condition?: "NEW" | "REFURBISHED" | "USED";
  warranty?: number;
  featured?: boolean;
  short: string;
  specs: Record<string, string>;
  status?: "ACTIVE" | "PENDING_REVIEW" | "DRAFT";
}

export const PRODUCTS: SeedProduct[] = [
  // ---------------- Gadget Hub Lagos: phones, tablets, audio ----------------
  { vendor: "gadgethub", category: "smartphones", brand: "Apple", name: "Apple iPhone 15 128GB", price: 1_350_000, compareAt: 1_450_000, stock: 12, warranty: 12, featured: true, short: "A16 Bionic, 48MP camera, Dynamic Island, USB‑C.", specs: { ram: "6GB", storage: "128GB", screenSize: "6.1", battery: "3349", camera: "48MP", os: "iOS", network: "5G", sim: "eSIM + Nano SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Apple", name: "Apple iPhone 13 128GB (UK Used)", price: 640_000, stock: 6, condition: "USED", warranty: 3, short: "Clean UK-used unit, 88%+ battery health, fully tested.", specs: { ram: "4GB", storage: "128GB", screenSize: "6.1", battery: "3240", camera: "12MP", os: "iOS", network: "5G", sim: "eSIM + Nano SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Samsung", name: "Samsung Galaxy S24 256GB", price: 1_180_000, compareAt: 1_290_000, stock: 8, warranty: 12, featured: true, short: "Galaxy AI, 50MP triple camera, 120Hz display.", specs: { ram: "8GB", storage: "256GB", screenSize: "6.2", battery: "4000", camera: "50MP", os: "Android", network: "5G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Samsung", name: "Samsung Galaxy A15 128GB", price: 215_000, compareAt: 240_000, stock: 30, warranty: 12, short: "6.5\" Super AMOLED, 5000mAh battery, 50MP camera.", specs: { ram: "4GB", storage: "128GB", screenSize: "6.5", battery: "5000", camera: "50MP", os: "Android", network: "4G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Tecno", name: "Tecno Camon 30 256GB", price: 385_000, stock: 18, warranty: 12, featured: true, short: "50MP selfie camera, 70W fast charging, AMOLED display.", specs: { ram: "8GB", storage: "256GB", screenSize: "6.78", battery: "5000", camera: "50MP", os: "Android", network: "4G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Infinix", name: "Infinix Hot 40i 128GB", price: 175_000, compareAt: 189_000, stock: 40, warranty: 12, short: "Big 6.56\" display and all-day 5000mAh battery.", specs: { ram: "4GB", storage: "128GB", screenSize: "6.56", battery: "5000", camera: "50MP", os: "Android", network: "4G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Xiaomi", name: "Xiaomi Redmi 13C 128GB", price: 160_000, stock: 25, warranty: 12, short: "Affordable 90Hz display, 50MP AI camera.", specs: { ram: "4GB", storage: "128GB", screenSize: "6.74", battery: "5000", camera: "50MP", os: "Android", network: "4G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "smartphones", brand: "itel", name: "itel A70 64GB", price: 98_000, stock: 50, warranty: 12, short: "Budget smartphone with 5000mAh battery.", specs: { ram: "3GB", storage: "64GB", screenSize: "6.6", battery: "5000", camera: "13MP", os: "Android", network: "4G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "feature-phones", brand: "Nokia", name: "Nokia 105 (2023) Dual SIM", price: 19_500, stock: 60, warranty: 6, short: "Durable keypad phone with FM radio and torch.", specs: { battery: "1000", os: "Other", network: "2G", sim: "Dual SIM" } },
  { vendor: "gadgethub", category: "tablets", brand: "Apple", name: "Apple iPad 10th Gen 64GB Wi‑Fi", price: 720_000, stock: 7, warranty: 12, short: "10.9\" Liquid Retina, A14 Bionic, USB‑C.", specs: { ram: "4GB", storage: "64GB", screenSize: "10.9", battery: "7606", camera: "12MP", os: "iOS", network: "4G" } },
  { vendor: "gadgethub", category: "tablets", brand: "Samsung", name: "Samsung Galaxy Tab A9+ 64GB", price: 265_000, compareAt: 295_000, stock: 10, warranty: 12, short: "11\" 90Hz display, quad speakers.", specs: { ram: "4GB", storage: "64GB", screenSize: "11", battery: "7040", camera: "8MP", os: "Android", network: "4G" } },
  { vendor: "gadgethub", category: "earbuds", brand: "Apple", name: "Apple AirPods Pro (2nd Gen) USB‑C", price: 380_000, stock: 9, warranty: 12, featured: true, short: "Active noise cancellation and adaptive audio.", specs: { type: "In-ear", connectivity: "Bluetooth", batteryLife: "6", anc: "Yes", waterResistance: "IP54" } },
  { vendor: "gadgethub", category: "earbuds", brand: "Oraimo", name: "Oraimo FreePods 4 ANC Earbuds", price: 32_000, compareAt: 38_000, stock: 45, warranty: 6, short: "Hybrid ANC, 35.5 hours total playtime.", specs: { type: "In-ear", connectivity: "Bluetooth", batteryLife: "35", anc: "Yes", waterResistance: "IPX5" } },
  { vendor: "gadgethub", category: "earbuds", brand: "Oraimo", name: "Oraimo SpaceBuds True Wireless", price: 28_500, stock: 35, warranty: 6, short: "Deep bass, ENC calls, 41 hours playtime.", specs: { type: "In-ear", connectivity: "Bluetooth", batteryLife: "41", anc: "No", waterResistance: "IPX5" } },
  { vendor: "gadgethub", category: "headphones", brand: "JBL", name: "JBL Tune 510BT Wireless Headphones", price: 62_000, stock: 15, warranty: 12, short: "JBL Pure Bass, 40 hours battery, fast charge.", specs: { type: "On-ear", connectivity: "Bluetooth", batteryLife: "40", anc: "No" } },
  { vendor: "gadgethub", category: "chargers-cables", brand: "Oraimo", name: "Oraimo USB‑C to USB‑C 60W Cable (1m)", price: 4_500, stock: 120, warranty: 6, short: "Braided fast-charging cable.", specs: { capacity: "—", output: "60W", ports: "USB-C to USB-C" } },
  { vendor: "gadgethub", category: "chargers-cables", brand: "Baseus", name: "Baseus 65W GaN 3‑Port Charger", price: 38_000, stock: 22, warranty: 12, short: "Charge a laptop, phone and earbuds at once.", specs: { output: "65W", ports: "2× USB-C, 1× USB-A" } },
  { vendor: "gadgethub", category: "smartphones", brand: "Samsung", name: "Samsung Galaxy Z Flip6 256GB", price: 1_650_000, stock: 3, warranty: 12, short: "Foldable with FlexCam and Galaxy AI.", specs: { ram: "12GB", storage: "256GB", screenSize: "6.7", battery: "4000", camera: "50MP", os: "Android", network: "5G", sim: "eSIM + Nano SIM" }, status: "PENDING_REVIEW" },

  // ---------------- TechNova Computers: laptops, monitors, gaming ----------------
  { vendor: "technova", category: "laptops", brand: "Apple", name: "Apple MacBook Air 13\" M2 8GB/256GB", price: 1_850_000, compareAt: 1_990_000, stock: 5, warranty: 12, featured: true, short: "Apple M2 chip, 18-hour battery, Liquid Retina display.", specs: { processor: "Apple M2", ram: "8GB", storage: "256GB SSD", screenSize: "13.6", graphics: "8-core GPU", os: "macOS" } },
  { vendor: "technova", category: "laptops", brand: "HP", name: "HP 250 G9 Core i5 8GB/512GB SSD", price: 720_000, stock: 14, warranty: 12, short: "Reliable everyday laptop for work and school.", specs: { processor: "Intel Core i5-1235U", ram: "8GB", storage: "512GB SSD", screenSize: "15.6", graphics: "Intel Iris Xe", os: "Windows 11" } },
  { vendor: "technova", category: "laptops", brand: "Lenovo", name: "Lenovo IdeaPad Slim 3 Ryzen 5 16GB/512GB", price: 690_000, compareAt: 760_000, stock: 9, warranty: 12, short: "Thin and light with AMD Ryzen 5 7520U.", specs: { processor: "AMD Ryzen 5 7520U", ram: "16GB", storage: "512GB SSD", screenSize: "15.6", graphics: "AMD Radeon 610M", os: "Windows 11" } },
  { vendor: "technova", category: "laptops", brand: "Dell", name: "Dell Latitude 5420 Core i5 (Refurbished)", price: 455_000, compareAt: 520_000, stock: 11, condition: "REFURBISHED", warranty: 6, short: "Business-grade build, backlit keyboard, Grade A.", specs: { processor: "Intel Core i5-1145G7", ram: "16GB", storage: "256GB SSD", screenSize: "14", graphics: "Intel Iris Xe", os: "Windows 11" } },
  { vendor: "technova", category: "laptops", brand: "HP", name: "HP EliteBook 840 G5 Core i7 (Refurbished)", price: 430_000, stock: 8, condition: "REFURBISHED", warranty: 6, short: "Premium aluminium chassis, 8th Gen Core i7.", specs: { processor: "Intel Core i7-8650U", ram: "16GB", storage: "512GB SSD", screenSize: "14", graphics: "Intel UHD 620", os: "Windows 11" } },
  { vendor: "technova", category: "laptops", brand: "ASUS", name: "ASUS TUF Gaming F15 RTX 4060", price: 1_480_000, stock: 4, warranty: 12, featured: true, short: "Core i7, RTX 4060, 144Hz — built for gaming.", specs: { processor: "Intel Core i7-13620H", ram: "16GB", storage: "1TB SSD", screenSize: "15.6", graphics: "NVIDIA RTX 4060 8GB", os: "Windows 11" } },
  { vendor: "technova", category: "monitors", brand: "Dell", name: "Dell 24\" FHD IPS Monitor (SE2425H)", price: 185_000, stock: 12, warranty: 36, short: "Thin-bezel IPS panel with HDMI and VGA.", specs: { screenSize: "23.8", graphics: "—", os: "None" } },
  { vendor: "technova", category: "monitors", brand: "Samsung", name: "Samsung 27\" Curved Monitor (C27F390)", price: 255_000, compareAt: 280_000, stock: 6, warranty: 12, short: "1800R curve, AMD FreeSync, eye saver mode.", specs: { screenSize: "27", os: "None" } },
  { vendor: "technova", category: "computer-accessories", brand: "Logitech", name: "Logitech MK270 Wireless Keyboard & Mouse", price: 28_000, stock: 40, warranty: 12, short: "Reliable wireless combo with long battery life.", specs: { processor: "—", os: "None" } },
  { vendor: "technova", category: "computer-accessories", brand: "Logitech", name: "Logitech M185 Wireless Mouse", price: 11_500, stock: 60, warranty: 12, short: "Compact mouse with plug-and-forget nano receiver.", specs: { os: "None" } },
  { vendor: "technova", category: "consoles", brand: "Sony", name: "Sony PlayStation 5 Slim Digital Edition", price: 780_000, compareAt: 850_000, stock: 6, warranty: 12, featured: true, short: "Lightning-fast loading, 1TB SSD, DualSense included.", specs: { platform: "PlayStation 5", storage: "1TB SSD", edition: "Digital" } },
  { vendor: "technova", category: "consoles", brand: "Microsoft", name: "Xbox Series S 512GB", price: 520_000, stock: 5, warranty: 12, short: "Next-gen performance in the smallest Xbox ever.", specs: { platform: "Xbox Series", storage: "512GB SSD", edition: "Digital" } },
  { vendor: "technova", category: "consoles", brand: "Nintendo", name: "Nintendo Switch OLED", price: 480_000, stock: 7, warranty: 12, short: "7\" OLED screen, play at home or on the go.", specs: { platform: "Nintendo Switch", storage: "64GB", edition: "OLED" } },
  { vendor: "technova", category: "controllers", brand: "Sony", name: "Sony DualSense Wireless Controller", price: 95_000, stock: 18, warranty: 6, short: "Haptic feedback and adaptive triggers.", specs: { platform: "PlayStation 5" } },
  { vendor: "technova", category: "video-games", brand: "Sony", name: "EA Sports FC 26 (PS5)", price: 75_000, stock: 25, warranty: 0, short: "The world's game — latest season.", specs: { platform: "PlayStation 5", edition: "Standard" } },

  // ---------------- Circuit Corner: components, smart home ----------------
  { vendor: "circuit", category: "development-boards", brand: "Arduino", name: "Arduino Uno R3 (ATmega328P) with USB Cable", price: 18_000, stock: 80, warranty: 0, featured: true, short: "The classic board for learning electronics.", specs: { type: "Microcontroller board", voltage: "5V", interface: "USB-B, UART, I2C, SPI", quantity: "1" } },
  { vendor: "circuit", category: "development-boards", brand: "Raspberry Pi", name: "Raspberry Pi 5 (8GB RAM)", price: 165_000, stock: 10, warranty: 0, featured: true, short: "Quad-core 2.4GHz single-board computer.", specs: { type: "Single-board computer", voltage: "5V / 5A USB-C", interface: "GPIO, PCIe, USB 3.0", quantity: "1" } },
  { vendor: "circuit", category: "development-boards", brand: "Espressif", name: "ESP32 DevKit V1 Wi‑Fi + Bluetooth Board", price: 9_500, stock: 100, warranty: 0, short: "Dual-core MCU with Wi‑Fi and BLE for IoT projects.", specs: { type: "Microcontroller board", voltage: "3.3V", interface: "Wi-Fi, BLE, UART, I2C, SPI", quantity: "1" } },
  { vendor: "circuit", category: "development-boards", brand: "Arduino", name: "Arduino Nano V3 (CH340)", price: 7_500, stock: 90, short: "Breadboard-friendly ATmega328P board.", specs: { type: "Microcontroller board", voltage: "5V", interface: "Mini USB, UART, I2C, SPI", quantity: "1" } },
  { vendor: "circuit", category: "sensors-modules", name: "HC‑SR04 Ultrasonic Distance Sensor", price: 2_500, stock: 150, short: "2cm–400cm non-contact distance measurement.", specs: { type: "Ultrasonic sensor", voltage: "5V", interface: "Trigger/Echo", quantity: "1" } },
  { vendor: "circuit", category: "sensors-modules", name: "DHT22 Temperature & Humidity Sensor", price: 5_500, stock: 70, short: "Accurate digital temperature and humidity sensor.", specs: { type: "Environmental sensor", voltage: "3.3–5V", interface: "Single-wire digital", quantity: "1" } },
  { vendor: "circuit", category: "sensors-modules", name: "16x2 LCD Display with I2C Backpack", price: 6_500, stock: 60, short: "Blue backlight LCD, only 2 pins needed with I2C.", specs: { type: "Display module", voltage: "5V", interface: "I2C", quantity: "1" } },
  { vendor: "circuit", category: "sensors-modules", name: "L298N Dual H‑Bridge Motor Driver", price: 4_500, stock: 55, short: "Drive two DC motors or one stepper motor.", specs: { type: "Motor driver", voltage: "5–35V", interface: "Digital PWM", quantity: "1" } },
  { vendor: "circuit", category: "sensors-modules", name: "SG90 Micro Servo Motor (Pack of 2)", price: 5_800, stock: 80, short: "180° micro servo for robotics projects.", specs: { type: "Servo motor", voltage: "4.8–6V", interface: "PWM", quantity: "2" } },
  { vendor: "circuit", category: "passive-components", name: "Resistor Kit 1/4W, 30 Values (600 pcs)", price: 6_000, stock: 65, short: "10Ω to 1MΩ metal-film resistors in a labelled book.", specs: { type: "Resistor assortment", voltage: "—", interface: "Through-hole", quantity: "600" } },
  { vendor: "circuit", category: "passive-components", name: "830‑Point Solderless Breadboard", price: 3_500, stock: 120, short: "Reusable prototyping board with adhesive back.", specs: { type: "Breadboard", interface: "0.1\" pitch", quantity: "1" } },
  { vendor: "circuit", category: "passive-components", name: "Jumper Wires Kit M‑M/M‑F/F‑F (120 pcs)", price: 3_000, stock: 140, short: "20cm Dupont jumper wires, 3 types.", specs: { type: "Jumper wires", interface: "Dupont 2.54mm", quantity: "120" } },
  { vendor: "circuit", category: "passive-components", name: "Electrolytic Capacitor Kit (24 values, 500 pcs)", price: 7_500, stock: 40, short: "0.1µF to 1000µF assortment.", specs: { type: "Capacitor assortment", voltage: "16–50V", interface: "Through-hole", quantity: "500" } },
  { vendor: "circuit", category: "tools-test-equipment", brand: "UNI-T", name: "UNI‑T UT33D+ Digital Multimeter", price: 15_000, stock: 30, warranty: 6, short: "Measures AC/DC voltage, current, resistance and continuity.", specs: { type: "Multimeter", voltage: "600V max", interface: "—", quantity: "1" } },
  { vendor: "circuit", category: "tools-test-equipment", name: "60W Adjustable Soldering Iron Kit", price: 12_500, stock: 35, warranty: 3, short: "Temperature control, 5 tips, stand and solder.", specs: { type: "Soldering kit", voltage: "220V", quantity: "1" } },
  { vendor: "circuit", category: "smart-plugs-lighting", brand: "TP-Link", name: "TP‑Link Tapo P100 Mini Smart Plug", price: 18_500, stock: 30, warranty: 12, short: "Control appliances from your phone, schedules and timers.", specs: { connectivity: "Wi-Fi", assistant: "Alexa + Google", power: "Max 2300W" } },
  { vendor: "circuit", category: "security-cameras", brand: "TP-Link", name: "TP‑Link Tapo C200 Wi‑Fi Security Camera", price: 42_000, compareAt: 48_000, stock: 20, warranty: 12, short: "1080p pan/tilt camera with night vision.", specs: { connectivity: "Wi-Fi", assistant: "Alexa + Google", power: "5V DC" } },
  { vendor: "circuit", category: "smart-plugs-lighting", brand: "TP-Link", name: "TP‑Link Tapo L530E Smart Colour Bulb", price: 14_500, stock: 25, warranty: 12, short: "16 million colours, dimmable, energy monitoring.", specs: { connectivity: "Wi-Fi", assistant: "Alexa + Google", power: "8.7W" } },
  { vendor: "circuit", category: "development-boards", name: "Arduino Starter Kit for Students (40 projects)", price: 45_000, stock: 0, short: "Everything needed to complete a final-year mini project.", specs: { type: "Starter kit", voltage: "5V", quantity: "1" } },

  // ---------------- PowerPlus: power, TVs, audio, cameras ----------------
  { vendor: "powerplus", category: "inverters-batteries", brand: "Felicity Solar", name: "Felicity 1.5kVA 24V Pure Sine Wave Inverter", price: 385_000, compareAt: 420_000, stock: 8, warranty: 12, featured: true, short: "Powers TV, fridge, fans and lights during outages.", specs: { capacity: "1.5kVA", output: "Pure sine wave 220V", ports: "LCD, AC input" } },
  { vendor: "powerplus", category: "inverters-batteries", brand: "Luminous", name: "Luminous 2kVA Hybrid Solar Inverter", price: 520_000, stock: 5, warranty: 24, short: "MPPT solar charge controller built in.", specs: { capacity: "2kVA / 24V", output: "Pure sine wave", ports: "Solar PV, AC, Battery" } },
  { vendor: "powerplus", category: "inverters-batteries", brand: "Felicity Solar", name: "Felicity 200Ah 12V Tubular Battery", price: 420_000, stock: 10, warranty: 12, short: "Deep-cycle battery for inverter systems.", specs: { capacity: "200Ah", output: "12V DC" } },
  { vendor: "powerplus", category: "power-banks", brand: "Oraimo", name: "Oraimo Traveler 4 20000mAh Power Bank", price: 22_000, compareAt: 26_000, stock: 70, warranty: 6, short: "22.5W fast charging, 3 outputs.", specs: { capacity: "20000mAh", output: "22.5W", ports: "USB-C, 2× USB-A" } },
  { vendor: "powerplus", category: "power-banks", brand: "Anker", name: "Anker PowerCore 26800mAh Power Bank", price: 48_000, stock: 25, warranty: 18, short: "Charge an iPhone up to 6 times.", specs: { capacity: "26800mAh", output: "15W", ports: "3× USB-A, Micro USB in" } },
  { vendor: "powerplus", category: "smart-tvs", brand: "Hisense", name: "Hisense 43\" 4K UHD Smart TV (A6K)", price: 420_000, compareAt: 465_000, stock: 9, warranty: 24, featured: true, short: "VIDAA smart OS, Dolby Vision, DTS Virtual:X.", specs: { screenSize: "43", resolution: "4K UHD", panel: "LED", smartOs: "VIDAA", refreshRate: "60" } },
  { vendor: "powerplus", category: "smart-tvs", brand: "LG", name: "LG 55\" UHD 4K Smart TV (UR7550)", price: 780_000, stock: 4, warranty: 24, short: "α5 AI processor, webOS, ThinQ AI.", specs: { screenSize: "55", resolution: "4K UHD", panel: "LED", smartOs: "webOS", refreshRate: "60" } },
  { vendor: "powerplus", category: "smart-tvs", brand: "Samsung", name: "Samsung 65\" Crystal UHD 4K Smart TV", price: 1_150_000, compareAt: 1_280_000, stock: 3, warranty: 24, short: "Crystal Processor 4K, Tizen OS, AirSlim design.", specs: { screenSize: "65", resolution: "4K UHD", panel: "LED", smartOs: "Tizen", refreshRate: "60" } },
  { vendor: "powerplus", category: "smart-tvs", brand: "Haier Thermocool", name: "Haier Thermocool 32\" HD Smart TV", price: 165_000, stock: 15, warranty: 12, short: "Android TV with Google Assistant.", specs: { screenSize: "32", resolution: "HD", panel: "LED", smartOs: "Android TV", refreshRate: "60" } },
  { vendor: "powerplus", category: "projectors", name: "Mini Portable LED Projector 1080p Support", price: 85_000, stock: 12, warranty: 6, short: "Movie nights anywhere — HDMI, USB and Wi‑Fi mirroring.", specs: { screenSize: "150", resolution: "Full HD", panel: "LED" } },
  { vendor: "powerplus", category: "speakers", brand: "JBL", name: "JBL Flip 6 Portable Bluetooth Speaker", price: 165_000, stock: 14, warranty: 12, featured: true, short: "Bold sound, IP67 waterproof, 12 hours playtime.", specs: { type: "Portable speaker", connectivity: "Bluetooth", batteryLife: "12", anc: "No", waterResistance: "IP67" } },
  { vendor: "powerplus", category: "speakers", brand: "JBL", name: "JBL PartyBox 110 Speaker", price: 520_000, stock: 4, warranty: 12, short: "160W of powerful sound with dynamic light show.", specs: { type: "Party speaker", connectivity: "Bluetooth + Wired", batteryLife: "12", anc: "No", waterResistance: "IPX4" } },
  { vendor: "powerplus", category: "headphones", brand: "Sony", name: "Sony WH‑1000XM5 Noise Cancelling Headphones", price: 620_000, stock: 5, warranty: 12, short: "Industry-leading noise cancellation, 30h battery.", specs: { type: "Over-ear", connectivity: "Bluetooth + Wired", batteryLife: "30", anc: "Yes" } },
  { vendor: "powerplus", category: "headphones", brand: "Anker", name: "Soundcore by Anker Life Q30", price: 95_000, compareAt: 110_000, stock: 16, warranty: 18, short: "Hybrid ANC with 40-hour playtime.", specs: { type: "Over-ear", connectivity: "Bluetooth + Wired", batteryLife: "40", anc: "Yes" } },
  { vendor: "powerplus", category: "action-cameras", brand: "GoPro", name: "GoPro HERO12 Black", price: 560_000, stock: 4, warranty: 12, short: "5.3K60 video, HyperSmooth 6.0 stabilisation.", specs: { sensor: "1/1.9\" CMOS", megapixels: "27", video: "5.3K", lens: "Fixed wide" } },
  { vendor: "powerplus", category: "digital-cameras", brand: "Canon", name: "Canon EOS 2000D DSLR with 18‑55mm Lens", price: 620_000, stock: 5, warranty: 12, short: "24.1MP APS-C sensor, Wi‑Fi, perfect first DSLR.", specs: { sensor: "APS-C CMOS", megapixels: "24.1", video: "1080p", lens: "EF-S 18-55mm" } },
  { vendor: "powerplus", category: "drones", brand: "DJI", name: "DJI Mini 4 Pro Drone", price: 1_650_000, stock: 2, warranty: 12, featured: true, short: "Under 249g, 4K/60fps HDR, omnidirectional obstacle sensing.", specs: { sensor: "1/1.3\" CMOS", megapixels: "48", video: "4K", lens: "24mm f/1.7" } },
  { vendor: "powerplus", category: "digital-cameras", brand: "Nikon", name: "Nikon Z50 Mirrorless Camera Kit", price: 1_250_000, stock: 3, warranty: 12, short: "20.9MP DX sensor, 4K UHD video, compact body.", specs: { sensor: "APS-C CMOS", megapixels: "20.9", video: "4K", lens: "Z DX 16-50mm" }, status: "DRAFT" },

  // ---------------- Sparkline Electricals: electrical ----------------
  { vendor: "sparkline", category: "cables-wires", brand: "Coleman Cables", name: "Coleman 2.5mm² Single Core Cable (100m Roll)", price: 78_000, compareAt: 85_000, stock: 40, warranty: 0, featured: true, short: "Pure copper conductor for socket circuits. SONCAP certified.", specs: { type: "Single core PVC insulated", rating: "2.5mm²", voltage: "450/750V", length: "100", standard: "SONCAP" } },
  { vendor: "sparkline", category: "cables-wires", brand: "Coleman Cables", name: "Coleman 1.5mm² Single Core Cable (100m Roll)", price: 52_000, stock: 55, short: "Copper wire for lighting circuits.", specs: { type: "Single core PVC insulated", rating: "1.5mm²", voltage: "450/750V", length: "100", standard: "SONCAP" } },
  { vendor: "sparkline", category: "cables-wires", brand: "Nigerchin", name: "Nigerchin 4mm² Twin & Earth Flat Cable (100m)", price: 165_000, stock: 18, short: "For cookers, water heaters and air conditioners.", specs: { type: "Twin & earth flat", rating: "4mm²", voltage: "600/1000V", length: "100", standard: "SONCAP" } },
  { vendor: "sparkline", category: "cables-wires", brand: "Nigerchin", name: "Nigerchin 16mm² 4-Core Armoured Cable (per metre)", price: 9_800, stock: 400, short: "Underground supply cable for buildings and sites.", specs: { type: "4-core SWA armoured", rating: "16mm²", voltage: "600/1000V", length: "1", standard: "SONCAP" } },
  { vendor: "sparkline", category: "switches-sockets", brand: "Schneider Electric", name: "Schneider 13A Double Switched Socket (Pack of 5)", price: 24_500, stock: 60, warranty: 12, featured: true, short: "Twin switched wall sockets with child-safe shutters.", specs: { type: "Double switched socket", rating: "13A", voltage: "220–240V", quantity: "5", standard: "BS" } },
  { vendor: "sparkline", category: "switches-sockets", brand: "Legrand", name: "Legrand 1-Gang 2-Way Light Switch (Pack of 10)", price: 18_000, stock: 80, warranty: 12, short: "Slim white switch plates for modern interiors.", specs: { type: "1-gang 2-way switch", rating: "10AX", voltage: "220–240V", quantity: "10", standard: "IEC" } },
  { vendor: "sparkline", category: "switches-sockets", brand: "Schneider Electric", name: "Schneider 45A Cooker Control Unit with Socket", price: 12_500, stock: 30, warranty: 12, short: "Double-pole cooker switch with neon indicator.", specs: { type: "Cooker control unit", rating: "45A", voltage: "220–240V", quantity: "1", standard: "BS" } },
  { vendor: "sparkline", category: "breakers-distribution", brand: "Chint", name: "Chint NXB-63 32A Single Pole MCB (Pack of 4)", price: 14_000, stock: 70, warranty: 12, short: "Miniature circuit breakers, 6kA breaking capacity.", specs: { type: "MCB, C-curve", rating: "32A", voltage: "220–240V", quantity: "4", standard: "IEC" } },
  { vendor: "sparkline", category: "breakers-distribution", brand: "Schneider Electric", name: "Schneider Acti9 12-Way Consumer Unit", price: 68_000, compareAt: 75_000, stock: 12, warranty: 24, short: "Surface-mount distribution board with main switch.", specs: { type: "Consumer unit / DB", rating: "100A main", voltage: "220–240V", quantity: "1", standard: "IEC" } },
  { vendor: "sparkline", category: "breakers-distribution", brand: "Chint", name: "Chint 63A 4-Pole Changeover Switch", price: 45_000, stock: 20, warranty: 12, short: "Switch safely between grid and generator supply.", specs: { type: "Manual changeover switch", rating: "63A", voltage: "380–415V", quantity: "1", standard: "IEC" } },
  { vendor: "sparkline", category: "lighting", brand: "Philips", name: "Philips 18W LED Bulb E27 Cool Daylight (Pack of 6)", price: 13_500, stock: 90, warranty: 12, short: "Bright 1800-lumen bulbs that use 85% less energy.", specs: { type: "LED bulb, E27", rating: "18W", voltage: "220–240V", quantity: "6", standard: "IEC" } },
  { vendor: "sparkline", category: "lighting", brand: "Philips", name: "Philips 100W LED Floodlight IP65", price: 42_000, stock: 25, warranty: 24, featured: true, short: "Weatherproof security light for compounds and sites.", specs: { type: "LED floodlight", rating: "100W", voltage: "220–240V", quantity: "1", standard: "IEC" } },
  { vendor: "sparkline", category: "lighting", name: "Rechargeable LED Emergency Lamp (40 LEDs)", price: 9_500, stock: 0, warranty: 6, short: "Up to 8 hours of light during outages.", specs: { type: "Rechargeable lamp", rating: "5W", voltage: "220–240V", quantity: "1", standard: "None stated" } },
  { vendor: "sparkline", category: "wiring-accessories", name: "PVC Flexible Conduit 20mm (50m Coil)", price: 9_500, stock: 75, short: "Corrugated conduit for concealed wiring.", specs: { type: "Flexible PVC conduit", rating: "20mm", length: "50", quantity: "1", standard: "None stated" } },
  { vendor: "sparkline", category: "wiring-accessories", name: "Copper-Bonded Earth Rod Kit (1.2m)", price: 18_500, stock: 35, short: "Earth rod, clamp and inspection pit for safe earthing.", specs: { type: "Earthing kit", rating: "16mm rod", length: "1.2", quantity: "1", standard: "BS" } },

  // ---------------- NetCore Networks: computer networking ----------------
  { vendor: "netcore", category: "routers-modems", brand: "TP-Link", name: "TP-Link Archer AX55 Wi-Fi 6 Router", price: 115_000, compareAt: 128_000, stock: 22, warranty: 24, featured: true, short: "Dual-band AX3000 router for fast home and office Wi‑Fi.", specs: { type: "Wireless router", ports: "1× WAN, 4× LAN Gigabit", speed: "1 Gbps", wifi: "Wi-Fi 6", poe: "No", coverage: "Up to 4 bedrooms" } },
  { vendor: "netcore", category: "routers-modems", brand: "MikroTik", name: "MikroTik hAP ax² Router", price: 145_000, stock: 10, warranty: 12, short: "RouterOS power with Wi‑Fi 6 for small businesses.", specs: { type: "Router / access point", ports: "5× Gigabit, 1× PoE-out", speed: "1 Gbps", wifi: "Wi-Fi 6", poe: "Yes", coverage: "Small office" } },
  { vendor: "netcore", category: "network-switches", brand: "TP-Link", name: "TP-Link TL-SG108 8-Port Gigabit Desktop Switch", price: 32_000, stock: 45, warranty: 36, short: "Plug-and-play metal-case switch.", specs: { type: "Unmanaged switch", ports: "8× Gigabit", speed: "1 Gbps", wifi: "None", poe: "No" } },
  { vendor: "netcore", category: "network-switches", brand: "TP-Link", name: "TP-Link TL-SG1210P 10-Port Gigabit PoE Switch", price: 98_000, stock: 14, warranty: 36, short: "8 PoE+ ports to power cameras and access points.", specs: { type: "Unmanaged PoE switch", ports: "8× PoE+, 1× Gigabit, 1× SFP", speed: "1 Gbps", wifi: "None", poe: "Yes" } },
  { vendor: "netcore", category: "network-switches", brand: "Cisco", name: "Cisco CBS110-24T 24-Port Gigabit Switch", price: 210_000, stock: 6, warranty: 36, short: "Rack-mountable business switch for growing offices.", specs: { type: "Unmanaged switch", ports: "24× Gigabit, 2× SFP combo", speed: "1 Gbps", wifi: "None", poe: "No" } },
  { vendor: "netcore", category: "access-points-mesh", brand: "Ubiquiti", name: "Ubiquiti UniFi U6 Lite Access Point", price: 185_000, stock: 9, warranty: 12, featured: true, short: "Ceiling-mount Wi‑Fi 6 access point, PoE powered.", specs: { type: "Access point", ports: "1× Gigabit (PoE in)", speed: "1 Gbps", wifi: "Wi-Fi 6", poe: "Yes", coverage: "Up to 115 m²" } },
  { vendor: "netcore", category: "access-points-mesh", brand: "TP-Link", name: "TP-Link Deco X20 Mesh Wi-Fi System (3-Pack)", price: 265_000, stock: 7, warranty: 24, short: "Whole-home Wi‑Fi 6 coverage with seamless roaming.", specs: { type: "Mesh system", ports: "2× Gigabit per unit", speed: "1 Gbps", wifi: "Wi-Fi 6", poe: "No", coverage: "Up to 6 bedrooms" } },
  { vendor: "netcore", category: "network-cables", name: "Cat6 UTP Ethernet Cable Box (305m, Pure Copper)", price: 95_000, stock: 16, short: "23AWG solid copper for structured cabling.", specs: { type: "Cat6 UTP solid", speed: "1 Gbps", poe: "Yes", coverage: "305 m" } },
  { vendor: "netcore", category: "network-cables", name: "RJ45 Cat6 Connectors (100 pcs)", price: 8_500, stock: 120, short: "Gold-plated pass-through modular plugs.", specs: { type: "RJ45 connectors", coverage: "100 pieces" } },
  { vendor: "netcore", category: "racks-tools", name: "9U Wall-Mount Network Rack Cabinet", price: 120_000, stock: 8, warranty: 12, short: "Lockable glass-door cabinet with fan and shelf.", specs: { type: "Wall-mount rack", ports: "—", coverage: "9U, 600mm wide" } },
  { vendor: "netcore", category: "racks-tools", name: "RJ45 Crimping Tool & LAN Tester Kit", price: 15_000, stock: 40, warranty: 6, short: "Crimp, strip and test Cat5e/Cat6 cables.", specs: { type: "Tool kit", ports: "RJ45, RJ11" } },

  // ---------------- Accessories (phones, laptops, storage) ----------------
  { vendor: "gadgethub", category: "cases-protectors", brand: "Spigen", name: "Spigen Tough Armor Case for iPhone 15", price: 28_000, stock: 35, warranty: 6, short: "Dual-layer protection with built-in kickstand.", specs: { compatibility: "iPhone 15", material: "TPU + polycarbonate", colour: "Black" } },
  { vendor: "gadgethub", category: "cases-protectors", name: "Tempered Glass Screen Protector (Pack of 2)", price: 6_500, stock: 150, short: "9H hardness, bubble-free installation.", specs: { compatibility: "Samsung Galaxy A15", material: "Tempered glass", colour: "Clear" } },
  { vendor: "technova", category: "storage-memory", brand: "SanDisk", name: "SanDisk Ultra 128GB microSDXC Card", price: 14_500, stock: 80, warranty: 12, short: "Up to 140MB/s for phones, cameras and drones.", specs: { compatibility: "Phones, cameras, Nintendo Switch", capacity: "128GB", colour: "Grey/Red" } },
  { vendor: "technova", category: "storage-memory", brand: "Kingston", name: "Kingston DataTraveler Exodia 64GB USB 3.2", price: 9_000, stock: 90, warranty: 12, short: "Fast, compact flash drive with key loop.", specs: { compatibility: "Windows, macOS, Linux", capacity: "64GB", colour: "Black" } },
  { vendor: "technova", category: "storage-memory", brand: "Seagate", name: "Seagate Expansion 2TB Portable Hard Drive", price: 98_000, stock: 15, warranty: 24, featured: true, short: "Back up photos, documents and projects on the go.", specs: { compatibility: "USB 3.0, Windows & macOS", capacity: "2TB", colour: "Black" } },
  { vendor: "technova", category: "bags-stands", name: "Water-Resistant 15.6\" Laptop Backpack with USB Port", price: 32_000, stock: 30, warranty: 6, short: "Padded laptop compartment and anti-theft pocket.", specs: { compatibility: "Laptops up to 15.6\"", material: "Polyester, water-resistant", colour: "Grey" } },
  { vendor: "technova", category: "bags-stands", name: "Adjustable Aluminium Laptop Stand", price: 22_000, stock: 40, warranty: 6, short: "Raises your screen to eye level for better posture.", specs: { compatibility: "10–17\" laptops", material: "Aluminium alloy", colour: "Silver" } },

  // ---------------- PowerPlus: solar ----------------
  { vendor: "powerplus", category: "solar", brand: "Jinko Solar", name: "Jinko 450W Mono PERC Solar Panel", price: 165_000, stock: 30, warranty: 120, short: "Tier-1 monocrystalline panel for home solar systems.", specs: { capacity: "450W", output: "41.5V Vmp", ports: "MC4 connectors" } },
  { vendor: "powerplus", category: "solar", brand: "Felicity Solar", name: "Felicity 60A MPPT Solar Charge Controller", price: 135_000, stock: 12, warranty: 12, short: "Maximise solar harvest for 12/24/48V battery banks.", specs: { capacity: "60A", output: "12/24/48V auto", ports: "PV, battery, load" } },
];

export const REVIEW_SNIPPETS: Record<number, Array<{ title: string; comment: string }>> = {
  5: [
    { title: "Excellent!", comment: "Exactly as described. Delivery was fast and the item was well packaged. Highly recommend this seller." },
    { title: "Worth every naira", comment: "Original product, works perfectly. The seller even called to confirm my address before shipping." },
    { title: "Very satisfied", comment: "Great quality and arrived earlier than expected. Will definitely buy again on Agatesedge." },
  ],
  4: [
    { title: "Good buy", comment: "Product is good and works well. Delivery took a day longer than promised but the seller kept me updated." },
    { title: "Nice", comment: "Does the job well for the price. Packaging could be better but no damage." },
  ],
  3: [
    { title: "Okay", comment: "It works, but not as impressive as I expected. Customer service was responsive though." },
  ],
};

// ------------------------------------------------------------------ services

export interface SeedService {
  key: string;
  vendor: string;
  category: string;
  title: string;
  summary: string;
  description: string;
  priceType: "FIXED" | "FROM" | "QUOTE";
  price?: number;
  priceUnit?: string;
  duration?: string;
  areas: string[];
}

const SOUTH_WEST = ["Lagos", "Ogun", "Oyo", "Osun"];

export const SERVICES: SeedService[] = [
  {
    key: "rewire",
    vendor: "brightline",
    category: "electrical-installation",
    title: "House wiring and rewiring",
    summary: "Full wiring for new builds, or rewiring of older homes with new cables, boxes and a modern distribution board.",
    description:
      "For new buildings and for older homes where cables are undersized, brittle or overloaded.\n\nWhat's included: a site visit and load list, a wiring plan, conduit and cabling (2.5mm² sockets, 1.5mm² lighting, 4mm²/6mm² for heavy appliances), switches and sockets, a new distribution board with properly rated breakers, earthing, and a test certificate at the end.\n\nMaterials are quoted separately so you can supply your own or buy through us. Six-month workmanship warranty.",
    priceType: "FROM",
    price: 350_000,
    priceUnit: "per 3-bedroom flat",
    duration: "4 to 7 days",
    areas: ["Lagos", "Ogun"],
  },
  {
    key: "db-changeover",
    vendor: "brightline",
    category: "electrical-installation",
    title: "Distribution board and changeover installation",
    summary: "Replace an old fuse box with a new distribution board and install a manual or automatic changeover.",
    description:
      "Swaps an old or overloaded fuse box for a new distribution board with correctly rated MCBs and an RCD, and installs a changeover so generator and grid power can never meet.\n\nIncludes labelling every circuit and testing each one. Price covers labour for a board of up to 12 ways; the board, breakers and changeover switch are supplied at cost or by you.",
    priceType: "FIXED",
    price: 85_000,
    duration: "1 day",
    areas: ["Lagos", "Ogun"],
  },
  {
    key: "fault-finding",
    vendor: "brightline",
    category: "electrical-repairs",
    title: "Electrical fault finding and repairs",
    summary: "Breakers that keep tripping, dead sockets, flickering lights or burning smells, traced and fixed.",
    description:
      "We trace the fault with proper test equipment instead of guessing, explain what we found, and quote the repair before starting.\n\nThe visit fee covers the first hour of diagnosis and is deducted from the repair cost if you go ahead. Emergency same-day visits in Lagos Mainland and Island when booked before 12 noon.",
    priceType: "FROM",
    price: 15_000,
    priceUnit: "per visit",
    duration: "Same day",
    areas: ["Lagos", "Ogun"],
  },
  {
    key: "inspection",
    vendor: "brightline",
    category: "electrical-repairs",
    title: "Electrical safety inspection and earthing test",
    summary: "A full check of wiring, breakers and earthing for homes you're buying, renting out or have just renovated.",
    description:
      "Visual inspection of the board and accessories, insulation resistance and earth resistance tests, RCD trip tests, and a written report with photos and a list of anything that needs fixing, in order of urgency.\n\nUseful before moving in, before handing over a rental, or after a renovation by someone else.",
    priceType: "FIXED",
    price: 40_000,
    duration: "Half a day",
    areas: ["Lagos", "Ogun"],
  },
  {
    key: "solar-home",
    vendor: "sunharvest",
    category: "solar-inverter",
    title: "Home solar system installation (3 to 10 kVA)",
    summary: "Panels, inverter and battery bank sized to what you actually run, installed and commissioned.",
    description:
      "We start with a free load assessment: what you want to power, for how many hours, and your roof space. You then get a written quote with two or three options (for example lithium or tubular batteries).\n\nInstallation covers panel mounting and wiring, the inverter, batteries, charge controller where needed, surge protection, and a walkthrough of the monitoring app. One-year workmanship warranty on top of the manufacturers' warranties.",
    priceType: "QUOTE",
    duration: "2 to 3 days",
    areas: ["FCT", "Nasarawa", "Niger", "Kaduna", "Kano"],
  },
  {
    key: "inverter-install",
    vendor: "sunharvest",
    category: "solar-inverter",
    title: "Inverter and battery installation",
    summary: "Install a new inverter and batteries, or move an existing one, with a proper changeover and surge protection.",
    description:
      "For homes adding backup power without solar panels, or moving an inverter to a better spot. Includes separating essential loads (lights, sockets, fridge) from heavy ones (AC, pumping machine) so your batteries last longer.",
    priceType: "FROM",
    price: 60_000,
    duration: "1 day",
    areas: ["FCT", "Nasarawa", "Niger", "Kaduna", "Kano"],
  },
  {
    key: "solar-maintenance",
    vendor: "sunharvest",
    category: "solar-inverter",
    title: "Solar maintenance and battery health check",
    summary: "Panel cleaning, connection checks and a battery capacity test, with a short report.",
    description:
      "Dusty panels and loose connections can cut output by a third. We clean the panels, tighten and check every connection, update inverter settings, and test battery health so you know how long your backup will really last.",
    priceType: "FIXED",
    price: 25_000,
    priceUnit: "per visit",
    duration: "Half a day",
    areas: ["FCT", "Nasarawa", "Kaduna"],
  },
  {
    key: "cctv",
    vendor: "safewatch",
    category: "cctv-security",
    title: "CCTV installation (4 to 8 cameras)",
    summary: "HD or 4MP cameras, recorder and hard drive, installed and set up for viewing on your phone.",
    description:
      "We survey the property, agree camera positions with you, then install the cameras, recorder and cabling neatly (PoE or coaxial), set up motion alerts and remote viewing on your phone.\n\nThe price is for a 4-camera kit with installation; larger systems and estates are quoted after a site visit.",
    priceType: "FROM",
    price: 180_000,
    duration: "1 to 2 days",
    areas: ["Rivers", "Bayelsa", "Delta", "Akwa Ibom", "Lagos", "FCT"],
  },
  {
    key: "fence-alarm",
    vendor: "safewatch",
    category: "cctv-security",
    title: "Electric fence and alarm installation",
    summary: "Perimeter electric fencing with energiser, warning signs and an intruder alarm linked to your phone.",
    description: "Quoted per metre of fence after a site visit. Includes earthing, warning signs, a siren and an alarm panel that can call or text you.",
    priceType: "QUOTE",
    duration: "2 to 4 days",
    areas: ["Rivers", "Bayelsa", "Delta", "Akwa Ibom"],
  },
  {
    key: "office-network",
    vendor: "safewatch",
    category: "networking-cabling",
    title: "Office Wi-Fi and network setup",
    summary: "Router, switches and access points configured for full coverage, with a separate guest network.",
    description: "For offices of 5 to 50 staff. We map coverage, install access points, set up the router and firewall, separate staff and guest networks, and leave you a simple diagram and passwords sheet.",
    priceType: "QUOTE",
    duration: "1 to 3 days",
    areas: ["Rivers", "Lagos", "FCT"],
  },
  {
    key: "ac-install",
    vendor: "coolpoint",
    category: "air-conditioning",
    title: "Split air-conditioner installation",
    summary: "Mounting, piping up to 3 metres, drainage, a dedicated breaker and a pressure test.",
    description:
      "Includes mounting the indoor and outdoor units, up to 3 metres of copper piping and insulation, a drain line, a dedicated breaker and a pressure test before gas is released. Extra piping is charged per metre.",
    priceType: "FIXED",
    price: 35_000,
    priceUnit: "per unit",
    duration: "Half a day",
    areas: SOUTH_WEST,
  },
  {
    key: "ac-service",
    vendor: "coolpoint",
    category: "air-conditioning",
    title: "AC servicing and gas refill",
    summary: "Deep cleaning of the coils and filters, gas pressure check and top-up, and drain clearing.",
    description: "Recommended every 3 to 4 months. Gas top-up is included when the pressure is only slightly low; leaks are found and quoted before refilling.",
    priceType: "FROM",
    price: 15_000,
    priceUnit: "per unit",
    duration: "1 to 2 hours",
    areas: SOUTH_WEST,
  },
  {
    key: "generator",
    vendor: "coolpoint",
    category: "generator-services",
    title: "Generator servicing and repairs",
    summary: "Oil and filter change, plug and carburettor cleaning, and repairs for petrol and diesel generators.",
    description: "Routine servicing for 2.5 kVA to 60 kVA generators, plus fault repairs (starting problems, low output, overheating). Parts are quoted before fitting.",
    priceType: "FROM",
    price: 20_000,
    priceUnit: "per visit",
    duration: "Same day",
    areas: SOUTH_WEST,
  },
  {
    key: "appliance",
    vendor: "coolpoint",
    category: "appliance-repair",
    title: "Fridge, freezer and washing machine repair",
    summary: "Diagnosis and repair of cooling, compressor, timer and motor faults at your home.",
    description: "The visit fee covers diagnosis and is deducted from the repair if you go ahead. Common parts are carried on the van, so most repairs are finished on the first visit.",
    priceType: "FROM",
    price: 10_000,
    priceUnit: "per visit",
    duration: "Same day",
    areas: ["Oyo", "Osun"],
  },
  {
    key: "tv-repair",
    vendor: "coolpoint",
    category: "appliance-repair",
    title: "TV and sound system repair",
    summary: "Power, backlight, board and speaker faults on LED TVs, home theatres and soundbars.",
    description: "Bring the set to our Ibadan workshop or book a home pick-up. You get a diagnosis and price within 48 hours, and a 3-month warranty on the repair.",
    priceType: "FROM",
    price: 12_000,
    duration: "2 to 5 days",
    areas: ["Oyo"],
  },
  {
    key: "cabling",
    vendor: "netcore",
    category: "networking-cabling",
    title: "Structured cabling and network rack installation",
    summary: "Cat6 cabling, patch panels, racks and labelled outlets for offices, schools and hospitals.",
    description: "Every run is tested and labelled, and you receive a floor plan of all points. Installed by the same team that supplies our networking equipment, so one partner handles the whole job.",
    priceType: "QUOTE",
    duration: "2 to 5 days",
    areas: ["FCT", "Lagos", "Kaduna", "Enugu"],
  },
  {
    key: "inverter-ibadan",
    vendor: "powerplus",
    category: "solar-inverter",
    title: "Inverter installation and load assessment",
    summary: "We size the inverter and batteries to your loads and install them, with surge protection.",
    description: "Includes a load assessment, mounting, wiring to a changeover, surge protection and setting the charge profile for your batteries. Free if you buy the inverter from our store.",
    priceType: "FIXED",
    price: 45_000,
    duration: "1 day",
    areas: ["Oyo", "Osun", "Ogun"],
  },
  {
    key: "lighting",
    vendor: "sparkline",
    category: "electrical-installation",
    title: "Lighting and socket installation",
    summary: "New light points, sockets, ceiling fans and outdoor security lights, priced per point.",
    description: "For adding points to an existing installation. Includes chasing or surface conduit, cabling from the nearest circuit, the fitting, and making good. Fittings can be bought at our Alaba store.",
    priceType: "FIXED",
    price: 7_500,
    priceUnit: "per point",
    duration: "Same day",
    areas: ["Lagos"],
  },
];

/**
 * Demo jobs, written so every stage of the request life cycle appears for the demo
 * customer (customer@demo.test) and the demo engineer (vendor8@demo.test).
 */
export interface SeedServiceJob {
  service: string;
  customer: string;
  status: "REQUESTED" | "QUOTED" | "ACCEPTED" | "COMPLETED" | "DECLINED" | "CANCELLED";
  daysAgo: number;
  details: string;
  quote?: number;
  quoteNote?: string;
  closeReason?: string;
  rating?: number;
  review?: string;
  /** Conversation before the quote, in order: [who, text]. The quote message itself is added automatically. */
  messages?: Array<["customer" | "provider", string]>;
  /** Conversation after the quote. */
  afterQuote?: Array<["customer" | "provider", string]>;
}

export const SERVICE_JOBS: SeedServiceJob[] = [
  // ---- customer@demo.test (Chioma, Lekki)
  {
    service: "rewire",
    customer: "customer@demo.test",
    status: "QUOTED",
    daysAgo: 2,
    details: "3-bedroom flat built around 2005. Sockets in two rooms are dead and the main breaker trips when the AC and pumping machine run together. I'd like the whole flat rewired and the fuse box replaced.",
    quote: 420_000,
    quoteNote: "Labour for full rewiring of the flat, new 12-way distribution board with RCD, and earthing. Materials are extra: about ₦310,000 if bought through us, or supply your own. 5 working days.",
    messages: [
      ["provider", "Good afternoon. Could you send a photo of the current fuse box and tell me if the flat is occupied? Occupied flats take a day longer."],
      ["customer", "Yes, we live there. The board is an old 6-way fuse box by the kitchen door. Can you work on a Saturday?"],
      ["provider", "Thanks. Saturdays are fine. Sending the quote now; it assumes we start on a Monday and finish on Saturday."],
    ],
    afterQuote: [["customer", "Thank you. Does the warranty cover the new board as well?"]],
  },
  {
    service: "ac-install",
    customer: "customer@demo.test",
    status: "COMPLETED",
    daysAgo: 24,
    details: "Install two 1.5 HP split units (already bought) in the bedrooms. Outdoor units can go on the balcony.",
    quote: 70_000,
    quoteNote: "Two units at ₦35,000 each, piping within 3 metres. Tuesday morning works for us.",
    rating: 5,
    review: "Came on time, neat piping and they cleaned up afterwards. Both units cool well. Will use them for servicing.",
  },
  {
    service: "fault-finding",
    customer: "customer@demo.test",
    status: "COMPLETED",
    daysAgo: 12,
    details: "Kitchen sockets stopped working after a storm. Breaker won't stay on.",
    quote: 28_000,
    quoteNote: "Visit plus repair: a burnt socket behind the fridge was shorting the ring. Replace socket and the damaged cable section.",
  },
  {
    service: "lighting",
    customer: "customer@demo.test",
    status: "REQUESTED",
    daysAgo: 0,
    details: "Add 4 outdoor security lights around the compound and 2 sockets on the balcony.",
  },
  // ---- vendor8@demo.test (Brightline): jobs at every stage
  {
    service: "db-changeover",
    customer: "tunde@demo.test",
    status: "REQUESTED",
    daysAgo: 0,
    details: "Need an automatic changeover between NEPA and my 7.5 kVA generator, and the old fuse box replaced. Bungalow in Yaba.",
  },
  {
    service: "inspection",
    customer: "tunde@demo.test",
    status: "ACCEPTED",
    daysAgo: 3,
    details: "Buying a duplex in Gbagada and want an independent inspection of the wiring before I pay.",
    quote: 40_000,
    quoteNote: "Full inspection and written report. I can come on Thursday at 10am.",
    afterQuote: [["customer", "Thursday is fine. The agent will be there to open up."]],
  },
  {
    service: "fault-finding",
    customer: "tunde@demo.test",
    status: "COMPLETED",
    daysAgo: 30,
    details: "Lights flicker when the pumping machine starts.",
    quote: 15_000,
    quoteNote: "Loose neutral at the meter. Tightened and tested, no parts needed.",
    rating: 4,
    review: "Found the problem quickly. Arrived an hour late but called ahead.",
  },
  {
    service: "rewire",
    customer: "tunde@demo.test",
    status: "COMPLETED",
    daysAgo: 45,
    details: "Rewire a 2-bedroom flat I'm renovating in Surulere.",
    quote: 290_000,
    quoteNote: "Labour for 2-bedroom rewiring including new board. 4 days.",
    rating: 5,
    review: "Very tidy work, every circuit labelled. They showed me the test results at the end.",
  },
  {
    service: "db-changeover",
    customer: "customer@demo.test",
    status: "DECLINED",
    daysAgo: 20,
    details: "Changeover for a 3.5 kVA inverter and generator.",
    closeReason: "Fully booked for the next two weeks. Please request again later in the month.",
  },
  // ---- other providers
  { service: "solar-home", customer: "ibrahim@demo.test", status: "QUOTED", daysAgo: 4, details: "5 kVA system for a 4-bedroom duplex in Garki. Want to run lights, fridge, TV and one AC during the day.", quote: 3_850_000, quoteNote: "5 kVA hybrid inverter, 8 × 550W panels, 10 kWh lithium battery, mounting and installation. 3 days." },
  { service: "solar-maintenance", customer: "ibrahim@demo.test", status: "COMPLETED", daysAgo: 35, details: "Annual check of a 3.5 kVA system installed 2 years ago.", quote: 25_000, quoteNote: "Standard visit.", rating: 5, review: "Panels were very dirty; output went up noticeably after cleaning. Clear explanation of the battery test." },
  { service: "inverter-install", customer: "aisha@demo.test", status: "COMPLETED", daysAgo: 18, details: "Install a 2.5 kVA inverter with two batteries in Kano.", quote: 65_000, quoteNote: "Installation with changeover and separate essential-load circuit.", rating: 4, review: "Good job and fair price. They travelled from Abuja so we planned a week ahead." },
  { service: "cctv", customer: "ibrahim@demo.test", status: "COMPLETED", daysAgo: 26, details: "6 cameras around a duplex in Garki with phone viewing.", quote: 265_000, quoteNote: "6 × 4MP cameras, 8-channel recorder, 2TB drive, cabling and setup.", rating: 5, review: "Clean cable runs and the phone app works perfectly. Showed my wife how to use it too." },
  { service: "office-network", customer: "tunde@demo.test", status: "ACCEPTED", daysAgo: 5, details: "Small office of 12 people in Yaba. Wi-Fi drops in the back rooms.", quote: 210_000, quoteNote: "Two ceiling access points, an 8-port PoE switch and configuration. Equipment included." },
  { service: "ac-service", customer: "funke@demo.test", status: "COMPLETED", daysAgo: 9, details: "Service 3 split units in Bodija. One is dripping water inside.", quote: 45_000, quoteNote: "3 units at ₦15,000. The dripping one has a blocked drain.", rating: 5, review: "Fixed the leak and all three units are much colder now." },
  { service: "generator", customer: "funke@demo.test", status: "COMPLETED", daysAgo: 40, details: "7.5 kVA petrol generator won't start.", quote: 32_000, quoteNote: "New plug, carburettor cleaning and oil change.", rating: 4, review: "Working since then. Took two visits because a part wasn't in stock." },
  { service: "appliance", customer: "funke@demo.test", status: "CANCELLED", daysAgo: 6, details: "Fridge not cooling, compressor runs.", quote: 18_000, quoteNote: "Likely gas leak; diagnosis plus refill.", closeReason: "Fixed under the manufacturer's warranty instead." },
  { service: "tv-repair", customer: "funke@demo.test", status: "REQUESTED", daysAgo: 1, details: "55-inch LED TV has sound but no picture." },
  { service: "inverter-ibadan", customer: "funke@demo.test", status: "COMPLETED", daysAgo: 50, details: "Install a 3.5 kVA inverter bought from your store.", quote: 45_000, quoteNote: "Installation, load assessment and surge protection. Done the day after delivery.", rating: 5, review: "Installed the day after delivery and explained how to read the battery level. Very professional." },
  { service: "cabling", customer: "emeka@demo.test", status: "QUOTED", daysAgo: 3, details: "Cat6 cabling for a 20-seat computer lab at a school in Nsukka.", quote: 640_000, quoteNote: "24 points, 1 rack, patch panel and switch, labelled and tested. Travel included." },
  { service: "lighting", customer: "tunde@demo.test", status: "COMPLETED", daysAgo: 15, details: "Add 6 ceiling light points in a shop.", quote: 45_000, quoteNote: "6 points at ₦7,500.", rating: 4, review: "Good work, though I had to buy two more fittings than expected." },
];
