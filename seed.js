// db/seed.js  –  Populates the database with initial data
require('dotenv').config();
const { v4: uuid } = require('uuid');
const bcrypt       = require('bcryptjs');
const { getDb }    = require('./database');

const db = getDb();

// ── CLEAR EXISTING DATA ───────────────────────────────────────────────────────
db.exec(`
  DELETE FROM rental_bookings;
  DELETE FROM rental_trucks;
  DELETE FROM truck_bookings;
  DELETE FROM trucks;
  DELETE FROM container_bookings;
  DELETE FROM containers;
  DELETE FROM payments;
  DELETE FROM enquiries;
  DELETE FROM users;
`);
console.log('✓ Cleared existing data');

// ── USERS ─────────────────────────────────────────────────────────────────────
const hash = (pw) => bcrypt.hashSync(pw, 10);

const adminId     = uuid();
const owner1Id    = uuid();
const owner2Id    = uuid();
const owner3Id    = uuid();
const owner4Id    = uuid();
const owner5Id    = uuid();
const customer1Id = uuid();

const insertUser = db.prepare(`
  INSERT INTO users (id, name, email, phone, password, role)
  VALUES (@id, @name, @email, @phone, @password, @role)
`);

const users = [
  { id: adminId,     name: 'Admin User',    email: 'admin@logisticsshare.in',   phone: '+918001234567', password: hash('Admin@123'),    role: 'admin'    },
  { id: owner1Id,    name: 'Arvind Kapoor', email: 'arvind@example.com',        phone: '+919843211087', password: hash('Owner@123'),    role: 'owner'    },
  { id: owner2Id,    name: 'Selvam R.',     email: 'selvam@example.com',        phone: '+918765432100', password: hash('Owner@123'),    role: 'owner'    },
  { id: owner3Id,    name: 'Mohan Rana',    email: 'mohan@example.com',         phone: '+917332109876', password: hash('Owner@123'),    role: 'owner'    },
  { id: owner4Id,    name: 'Nilesh Vyas',   email: 'nilesh@example.com',        phone: '+919988765432', password: hash('Owner@123'),    role: 'owner'    },
  { id: owner5Id,    name: 'Suresh Patil',  email: 'suresh@example.com',        phone: '+916544876310', password: hash('Owner@123'),    role: 'owner'    },
  { id: customer1Id, name: 'Rohan Mehta',   email: 'rohan@example.com',         phone: '+917890123456', password: hash('Customer@123'), role: 'customer' },
];

const insertUsers = db.transaction(() => users.forEach(u => insertUser.run(u)));
insertUsers();
console.log('✓ Seeded users');

// ── CONTAINERS ────────────────────────────────────────────────────────────────
const insertContainer = db.prepare(`
  INSERT INTO containers
    (id, container_no, vessel_name, vessel_imo, vessel_grt, vessel_speed, vessel_flag,
     from_city, from_port, from_maps_url, to_city, to_port, to_maps_url,
     route, container_type, total_cbm, available_cbm, price_per_cbm,
     departure_date, eta, status, image_url)
  VALUES
    (@id, @container_no, @vessel_name, @vessel_imo, @vessel_grt, @vessel_speed, @vessel_flag,
     @from_city, @from_port, @from_maps_url, @to_city, @to_port, @to_maps_url,
     @route, @container_type, @total_cbm, @available_cbm, @price_per_cbm,
     @departure_date, @eta, @status, @image_url)
`);

const containers = [
  {
    id: uuid(), container_no: 'MSCU-4482901',
    vessel_name: 'MSC Loreto', vessel_imo: '9839266', vessel_grt: '141,000 GT', vessel_speed: '22 knots', vessel_flag: '🇵🇦 Panama',
    from_city: 'Chennai', from_port: 'Kamarajar Port', from_maps_url: 'https://www.google.com/maps/search/Kamarajar+Port+Chennai',
    to_city: 'Rotterdam', to_port: 'Port of Rotterdam', to_maps_url: 'https://www.google.com/maps/search/Port+of+Rotterdam',
    route: 'Chennai → Colombo → Suez → Rotterdam', container_type: '20ft Standard',
    total_cbm: 28, available_cbm: 9, price_per_cbm: 4200,
    departure_date: '2025-01-28', eta: '2025-02-22', status: 'filling',
    image_url: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'COSCO-7713402',
    vessel_name: 'COSCO Galaxy', vessel_imo: '9783411', vessel_grt: '89,000 GT', vessel_speed: '19 knots', vessel_flag: '🇨🇳 China',
    from_city: 'Nhava Sheva', from_port: 'JNPT Mumbai', from_maps_url: 'https://www.google.com/maps/search/JNPT+Mumbai+Port',
    to_city: 'Hamburg', to_port: 'Port of Hamburg', to_maps_url: 'https://www.google.com/maps/search/Port+of+Hamburg',
    route: 'Mumbai → Gulf → Suez → Hamburg', container_type: '40ft HC',
    total_cbm: 35, available_cbm: 24.5, price_per_cbm: 3800,
    departure_date: '2025-01-04', eta: '2025-01-18', status: 'available',
    image_url: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'EVER-5590034',
    vessel_name: 'MV Ever Given', vessel_imo: '9811000', vessel_grt: '220,940 GT', vessel_speed: '22.8 knots', vessel_flag: '🇵🇦 Panama',
    from_city: 'Mundra', from_port: 'Adani Mundra Port', from_maps_url: 'https://www.google.com/maps/search/Mundra+Port+Gujarat',
    to_city: 'Felixstowe', to_port: 'Port of Felixstowe', to_maps_url: 'https://www.google.com/maps/search/Port+of+Felixstowe+UK',
    route: 'Mundra → Karachi → Suez → Felixstowe', container_type: '20ft Reefer',
    total_cbm: 22, available_cbm: 3.9, price_per_cbm: 4900,
    departure_date: '2025-01-10', eta: '2025-01-30', status: 'filling',
    image_url: 'https://images.unsplash.com/photo-1494412651409-8963ce7935a7?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'MAEU-8812045',
    vessel_name: 'Maersk Edmonton', vessel_imo: '9525945', vessel_grt: '94,724 GT', vessel_speed: '20 knots', vessel_flag: '🇩🇰 Denmark',
    from_city: 'Kolkata', from_port: 'Syama Prasad Mookerjee Port', from_maps_url: 'https://www.google.com/maps/search/Kolkata+Port+Trust',
    to_city: 'Antwerp', to_port: 'Port of Antwerp', to_maps_url: 'https://www.google.com/maps/search/Port+of+Antwerp+Belgium',
    route: 'Kolkata → Colombo → Suez → Antwerp', container_type: '40ft HC',
    total_cbm: 40, available_cbm: 31.2, price_per_cbm: 3500,
    departure_date: '2025-01-12', eta: '2025-02-05', status: 'available',
    image_url: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'OOCL-3307819',
    vessel_name: 'OOCL Hong Kong', vessel_imo: '9776171', vessel_grt: '210,155 GT', vessel_speed: '21.5 knots', vessel_flag: '🇭🇰 Hong Kong',
    from_city: 'Nhava Sheva', from_port: 'JNPT Mumbai', from_maps_url: 'https://www.google.com/maps/search/JNPT+Nhava+Sheva+Mumbai',
    to_city: 'Los Angeles', to_port: 'Port of Los Angeles', to_maps_url: 'https://www.google.com/maps/search/Port+of+Los+Angeles',
    route: 'Mumbai → Colombo → Singapore → LA', container_type: '40ft Standard',
    total_cbm: 33, available_cbm: 19.5, price_per_cbm: 5600,
    departure_date: '2025-01-08', eta: '2025-02-10', status: 'available',
    image_url: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'HAPAG-6620113',
    vessel_name: 'Tokyo Express', vessel_imo: '9295268', vessel_grt: '75,590 GT', vessel_speed: '24 knots', vessel_flag: '🇩🇪 Germany',
    from_city: 'Chennai', from_port: 'Chennai Port', from_maps_url: 'https://www.google.com/maps/search/Chennai+Port+Trust',
    to_city: 'Yokohama', to_port: 'Port of Yokohama', to_maps_url: 'https://www.google.com/maps/search/Port+of+Yokohama+Japan',
    route: 'Chennai → Colombo → Port Klang → Yokohama', container_type: '20ft Standard',
    total_cbm: 25, available_cbm: 10.2, price_per_cbm: 4700,
    departure_date: '2025-01-06', eta: '2025-01-28', status: 'filling',
    image_url: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'CMA-9940227',
    vessel_name: 'CMA CGM Marco Polo', vessel_imo: '9454436', vessel_grt: '187,560 GT', vessel_speed: '22.5 knots', vessel_flag: '🇫🇷 France',
    from_city: 'Kochi', from_port: 'Cochin Port', from_maps_url: 'https://www.google.com/maps/search/Cochin+Port+Kochi',
    to_city: 'Sydney', to_port: 'Port Botany Sydney', to_maps_url: 'https://www.google.com/maps/search/Port+Botany+Sydney+Australia',
    route: 'Kochi → Colombo → Singapore → Fremantle → Sydney', container_type: '40ft Reefer',
    total_cbm: 38, available_cbm: 32.3, price_per_cbm: 4100,
    departure_date: '2025-01-15', eta: '2025-02-14', status: 'available',
    image_url: 'https://images.unsplash.com/photo-1494412651409-8963ce7935a7?w=700&q=80'
  },
  {
    id: uuid(), container_no: 'EMC-1145903',
    vessel_name: 'Ever Ace', vessel_imo: '9893890', vessel_grt: '235,000 GT', vessel_speed: '23 knots', vessel_flag: '🇹🇼 Taiwan',
    from_city: 'Mundra', from_port: 'Adani Mundra Port', from_maps_url: 'https://www.google.com/maps/search/Mundra+Port+Gujarat+India',
    to_city: 'New York', to_port: 'Port of New York & New Jersey', to_maps_url: 'https://www.google.com/maps/search/Port+of+New+York+New+Jersey',
    route: 'Mundra → Suez → Halifax → New York', container_type: '40ft HC',
    total_cbm: 30, available_cbm: 8.1, price_per_cbm: 5200,
    departure_date: '2025-01-03', eta: '2025-02-20', status: 'filling',
    image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=700&q=80'
  },
];

const insertContainers = db.transaction(() => containers.forEach(c => insertContainer.run(c)));
insertContainers();
console.log('✓ Seeded containers');

// ── TRUCKS (TRUCK SHARE) ──────────────────────────────────────────────────────
const insertTruck = db.prepare(`
  INSERT INTO trucks
    (id, name, registration, type, capacity_ton, length_ft, axle_config, engine_cc, horsepower,
     year, price_per_kg, available_slots, booked_slots, rating, image_url, routes,
     owner_id, driver_name, driver_phone, driver_avatar)
  VALUES
    (@id, @name, @registration, @type, @capacity_ton, @length_ft, @axle_config, @engine_cc, @horsepower,
     @year, @price_per_kg, @available_slots, @booked_slots, @rating, @image_url, @routes,
     @owner_id, @driver_name, @driver_phone, @driver_avatar)
`);

const trucks = [
  {
    id: uuid(), name: 'TATA Prima 4028.S', registration: 'MH 04 AB 1122', type: 'Heavy',
    capacity_ton: 20, length_ft: '32 ft', axle_config: '6×4', engine_cc: '6700cc', horsepower: '490 HP',
    year: 2022, price_per_kg: 2.8, available_slots: 14, booked_slots: 6, rating: 4.9,
    image_url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&q=80',
    routes: 'Mumbai,Pune,Nashik,Aurangabad',
    owner_id: owner1Id, driver_name: 'Ravi Kumar', driver_phone: '+919843211087',
    driver_avatar: 'https://i.pravatar.cc/100?img=11'
  },
  {
    id: uuid(), name: 'Ashok Leyland 1920', registration: 'TN 09 GH 5521', type: 'Medium',
    capacity_ton: 12, length_ft: '24 ft', axle_config: '4×2', engine_cc: '5660cc', horsepower: '380 HP',
    year: 2021, price_per_kg: 2.2, available_slots: 8, booked_slots: 4, rating: 4.7,
    image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80',
    routes: 'Chennai,Bangalore,Hyderabad',
    owner_id: owner2Id, driver_name: 'Suresh Naidu', driver_phone: '+918765432100',
    driver_avatar: 'https://i.pravatar.cc/100?img=32'
  },
  {
    id: uuid(), name: 'Eicher Pro 6031', registration: 'DL 01 CX 9914', type: 'Light',
    capacity_ton: 5, length_ft: '17 ft', axle_config: '4×2', engine_cc: '4780cc', horsepower: '280 HP',
    year: 2023, price_per_kg: 1.6, available_slots: 4, booked_slots: 1, rating: 4.8,
    image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=600&q=80',
    routes: 'Delhi,Gurgaon,Noida,Agra',
    owner_id: owner3Id, driver_name: 'Manoj Yadav', driver_phone: '+917332109876',
    driver_avatar: 'https://i.pravatar.cc/100?img=53'
  },
  {
    id: uuid(), name: 'BharatBenz 3128C', registration: 'GJ 05 AB 7780', type: 'Container',
    capacity_ton: 25, length_ft: '40 ft', axle_config: '6×4', engine_cc: '7700cc', horsepower: '530 HP',
    year: 2022, price_per_kg: 3.1, available_slots: 20, booked_slots: 0, rating: 5.0,
    image_url: 'https://images.unsplash.com/photo-1573496799652-408c2ac9fe98?w=600&q=80',
    routes: 'Ahmedabad,Surat,Mumbai,JNPT',
    owner_id: owner4Id, driver_name: 'Pradeep Singh', driver_phone: '+919988765432',
    driver_avatar: 'https://i.pravatar.cc/100?img=67'
  },
  {
    id: uuid(), name: 'Volvo FMX 460', registration: 'WB 06 LM 5500', type: 'Heavy',
    capacity_ton: 18, length_ft: '28 ft', axle_config: '6×4', engine_cc: '12740cc', horsepower: '460 HP',
    year: 2022, price_per_kg: 2.5, available_slots: 12, booked_slots: 3, rating: 4.6,
    image_url: 'https://images.unsplash.com/photo-1519164851795-f3f93a36aa7b?w=600&q=80',
    routes: 'Kolkata,Patna,Varanasi',
    owner_id: owner5Id, driver_name: 'Harish Manohar', driver_phone: '+918223344556',
    driver_avatar: 'https://i.pravatar.cc/100?img=43'
  },
  {
    id: uuid(), name: 'Mahindra Blazo 37', registration: 'TS 09 ZZ 0044', type: 'Medium',
    capacity_ton: 8, length_ft: '20 ft', axle_config: '4×2', engine_cc: '4300cc', horsepower: '215 HP',
    year: 2021, price_per_kg: 1.9, available_slots: 6, booked_slots: 2, rating: 4.5,
    image_url: 'https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=600&q=80',
    routes: 'Hyderabad,Vijayawada,Vizag',
    owner_id: owner1Id, driver_name: 'Deepak Patil', driver_phone: '+919654487631',
    driver_avatar: 'https://i.pravatar.cc/100?img=14'
  },
];

const insertTrucks = db.transaction(() => trucks.forEach(t => insertTruck.run(t)));
insertTrucks();
console.log('✓ Seeded trucks');

// ── RENTAL TRUCKS ─────────────────────────────────────────────────────────────
const insertRental = db.prepare(`
  INSERT INTO rental_trucks
    (id, owner_id, name, registration, type, capacity_ton, length_ft, axle_config,
     engine_cc, horsepower, year, daily_rate, home_city, routes, features, status, image_url)
  VALUES
    (@id, @owner_id, @name, @registration, @type, @capacity_ton, @length_ft, @axle_config,
     @engine_cc, @horsepower, @year, @daily_rate, @home_city, @routes, @features, @status, @image_url)
`);

const rentalTrucks = [
  {
    id: uuid(), owner_id: owner1Id, name: 'TATA Prima 4928.S', registration: 'MH 04 AB 1122', type: 'Heavy',
    capacity_ton: 28, length_ft: '40 ft', axle_config: '6×4', engine_cc: '6700cc', horsepower: '490 HP',
    year: 2022, daily_rate: 9200, home_city: 'Mumbai', routes: 'Mumbai · Pune · Nashik · Surat',
    features: JSON.stringify(['GPS Tracking','Air Suspension','Hydraulic Lift','Dashcam']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner2Id, name: 'Ashok Leyland Boss 3518', registration: 'TN 09 GH 5521', type: 'Heavy',
    capacity_ton: 22, length_ft: '34 ft', axle_config: '6×2', engine_cc: '5660cc', horsepower: '380 HP',
    year: 2021, daily_rate: 7400, home_city: 'Chennai', routes: 'Chennai · Bangalore · Hyderabad · Vijayawada',
    features: JSON.stringify(['GPS Tracking','Cargo Lock','Rear Camera','TPMS']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner3Id, name: 'Eicher Pro 6031', registration: 'DL 01 CX 9914', type: 'Medium',
    capacity_ton: 10, length_ft: '24 ft', axle_config: '4×2', engine_cc: '4780cc', horsepower: '280 HP',
    year: 2023, daily_rate: 4800, home_city: 'Delhi', routes: 'Delhi · NCR · Agra · Jaipur',
    features: JSON.stringify(['GPS Tracking','Side Curtain','e-Lock','Fuel Sensor']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner4Id, name: 'BharatBenz 3128C', registration: 'GJ 05 AB 7780', type: 'Container',
    capacity_ton: 30, length_ft: '45 ft', axle_config: '6×4', engine_cc: '7700cc', horsepower: '530 HP',
    year: 2022, daily_rate: 11500, home_city: 'Ahmedabad', routes: 'Ahmedabad · Surat · JNPT · Mundra',
    features: JSON.stringify(['ISO Container Ready','GPS','Reefer Port','Hazmat Cert']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1573496799652-408c2ac9fe98?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner5Id, name: 'Mahindra Furio 17', registration: 'KA 03 MN 3340', type: 'Light',
    capacity_ton: 4, length_ft: '16 ft', axle_config: '4×2', engine_cc: '2500cc', horsepower: '170 HP',
    year: 2023, daily_rate: 2600, home_city: 'Bangalore', routes: 'Bangalore · Mysore · Mangalore · Kochi',
    features: JSON.stringify(['GPS Tracking','Climate Control','Load Sensor','App Control']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner1Id, name: 'Volvo FMX 500 Reefer', registration: 'MH 14 RT 0021', type: 'Reefer',
    capacity_ton: 20, length_ft: '36 ft', axle_config: '6×4', engine_cc: '12800cc', horsepower: '500 HP',
    year: 2023, daily_rate: 13000, home_city: 'Pune', routes: 'Pune · Mumbai · Nashik · Aurangabad',
    features: JSON.stringify(['Temp: −25°C to +25°C','Multi-Zone','Solar Assist','Remote Monitoring']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1519164851795-f3f93a36aa7b?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner2Id, name: 'TATA LPT 2518', registration: 'RJ 14 QW 1190', type: 'Medium',
    capacity_ton: 14, length_ft: '28 ft', axle_config: '4×2', engine_cc: '5700cc', horsepower: '320 HP',
    year: 2020, daily_rate: 5200, home_city: 'Jaipur', routes: 'Jaipur · Jodhpur · Kota · Delhi',
    features: JSON.stringify(['GPS','Cargo Net','Side Rails','Crane Hook']),
    status: 'rented', image_url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner3Id, name: 'Scania R 500', registration: 'TS 09 ZZ 4410', type: 'Heavy',
    capacity_ton: 26, length_ft: '38 ft', axle_config: '6×4', engine_cc: '12740cc', horsepower: '500 HP',
    year: 2022, daily_rate: 10800, home_city: 'Hyderabad', routes: 'Hyderabad · Vijayawada · Chennai · Bangalore',
    features: JSON.stringify(['GPS + CCTV','Hill Start Aid','Eco Roll','Pneumatic Suspension']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner4Id, name: 'Force Traveller Carrier', registration: 'MP 09 HH 2233', type: 'Light',
    capacity_ton: 2.5, length_ft: '12 ft', axle_config: '4×2', engine_cc: '2596cc', horsepower: '140 HP',
    year: 2023, daily_rate: 1800, home_city: 'Bhopal', routes: 'Bhopal · Indore · Nagpur · Jabalpur',
    features: JSON.stringify(['Urban Delivery','GPS','Box Body','Last-Mile Ready']),
    status: 'available', image_url: 'https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=600&q=80'
  },
  {
    id: uuid(), owner_id: owner5Id, name: 'Isuzu NQR 90-19', registration: 'WB 06 LM 5588', type: 'Medium',
    capacity_ton: 9, length_ft: '22 ft', axle_config: '4×2', engine_cc: '4300cc', horsepower: '215 HP',
    year: 2021, daily_rate: 4100, home_city: 'Kolkata', routes: 'Kolkata · Patna · Bhubaneswar · Guwahati',
    features: JSON.stringify(['GPS','Side Curtain Body','Lashing Rings','Speed Limiter']),
    status: 'rented', image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80'
  },
];

const insertRentals = db.transaction(() => rentalTrucks.forEach(r => insertRental.run(r)));
insertRentals();
console.log('✓ Seeded rental trucks');

console.log('\n✅ Database seeded successfully!');
console.log('   Admin login  → admin@logisticsshare.in  / Admin@123');
console.log('   Owner login  → arvind@example.com       / Owner@123');
console.log('   Customer     → rohan@example.com        / Customer@123');
