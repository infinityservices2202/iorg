// Seed script: wipes and repopulates the iOrganise database with demo data.
const bcrypt = require('bcryptjs');
const db = require('./index');

const PASSWORD = 'password123';

function reset() {
  db.exec(`
    DELETE FROM payments;
    DELETE FROM bookings;
    DELETE FROM services;
    DELETE FROM users;
    DELETE FROM sqlite_sequence WHERE name IN ('payments','bookings','services','users');
  `);
}

function run() {
  reset();
  const hash = bcrypt.hashSync(PASSWORD, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, phone, password_hash, role, company_name, company_bio)
    VALUES (@name, @email, @phone, @hash, @role, @company_name, @company_bio)
  `);

  const customerId = insertUser.run({
    name: 'Aisha Kapoor',
    email: 'customer@demo.demo',
    phone: '9876500000',
    hash,
    role: 'customer',
    company_name: null,
    company_bio: null,
  }).lastInsertRowid;

  const organizers = [
    {
      name: 'Priya Sharma',
      email: 'priya@royalevents.demo',
      phone: '9876500001',
      role: 'organizer',
      company_name: 'Royal Events Co.',
      company_bio: 'Premium event organizing company specializing in weddings and corporate galas across North India.',
    },
    {
      name: 'Arjun Mehta',
      email: 'arjun@dreamplanners.demo',
      phone: '9876500002',
      role: 'organizer',
      company_name: 'Dream Planners',
      company_bio: 'Boutique event planning studio turning ideas into unforgettable celebrations.',
    },
    {
      name: 'Kavita Rao',
      email: 'kavita@tastefulcaterers.demo',
      phone: '9876500003',
      role: 'organizer',
      company_name: 'Tasteful Caterers',
      company_bio: 'Multi-cuisine catering with a focus on fresh, locally-sourced ingredients.',
    },
    {
      name: 'Rohan Verma',
      email: 'rohan@lensandlight.demo',
      phone: '9876500004',
      role: 'organizer',
      company_name: 'Lens & Light Studios',
      company_bio: 'Cinematic wedding and event photography/videography.',
    },
    {
      name: 'Sunita Iyer',
      email: 'sunita@grandoccasions.demo',
      phone: '9876500005',
      role: 'organizer',
      company_name: 'Grand Occasions',
      company_bio: 'Full-service event management for weddings, birthdays, and corporate events.',
    },
  ];

  const orgIds = {};
  for (const o of organizers) {
    const id = insertUser.run({ ...o, hash }).lastInsertRowid;
    orgIds[o.email] = id;
  }

  const insertService = db.prepare(`
    INSERT INTO services
      (organizer_id, title, category, description, price, location, available_dates,
       contact_number, notes, image_path, is_available, rating, reviews_count)
    VALUES
      (@organizer_id, @title, @category, @description, @price, @location, @available_dates,
       @contact_number, @notes, @image_path, @is_available, @rating, @reviews_count)
  `);

  const services = [
    {
      organizer_id: orgIds['priya@royalevents.demo'],
      title: 'Grand Wedding Organizing Package',
      category: 'Event Organizer',
      description: 'End-to-end wedding organizing including venue coordination, decor, and guest management.',
      price: 150000,
      location: 'Delhi NCR',
      available_dates: 'Oct 2026 - Mar 2027',
      contact_number: '9876500001',
      notes: 'Advance booking of 30 days recommended.',
      image_path: '/assets/placeholders/organizer-1.svg',
      is_available: 1, rating: 4.8, reviews_count: 132,
    },
    {
      organizer_id: orgIds['priya@royalevents.demo'],
      title: 'Corporate Gala Management',
      category: 'Event Organizer',
      description: 'Full-scale corporate event organizing with stage, AV, and hospitality management.',
      price: 90000,
      location: 'Delhi NCR',
      available_dates: 'Year-round',
      contact_number: '9876500001',
      notes: 'Custom quotes for 500+ guests.',
      image_path: '/assets/placeholders/organizer-2.svg',
      is_available: 1, rating: 4.6, reviews_count: 58,
    },
    {
      organizer_id: orgIds['arjun@dreamplanners.demo'],
      title: 'Destination Wedding Planning',
      category: 'Event Planner',
      description: 'Concept-to-execution planning for destination weddings, including travel logistics.',
      price: 200000,
      location: 'Goa',
      available_dates: 'Nov 2026 - Feb 2027',
      contact_number: '9876500002',
      notes: 'Travel & stay costs billed separately.',
      image_path: '/assets/placeholders/planner-1.svg',
      is_available: 1, rating: 4.9, reviews_count: 74,
    },
    {
      organizer_id: orgIds['arjun@dreamplanners.demo'],
      title: 'Birthday & Anniversary Planning',
      category: 'Event Planner',
      description: 'Themed birthday and anniversary celebration planning for all ages.',
      price: 35000,
      location: 'Mumbai',
      available_dates: 'Year-round',
      contact_number: '9876500002',
      notes: 'Kids party packages available.',
      image_path: '/assets/placeholders/planner-2.svg',
      is_available: 1, rating: 4.7, reviews_count: 96,
    },
    {
      organizer_id: orgIds['kavita@tastefulcaterers.demo'],
      title: 'Multi-Cuisine Wedding Catering',
      category: 'Caterers',
      description: 'Live counters spanning North Indian, Chinese, Continental, and South Indian cuisines.',
      price: 800,
      location: 'Bengaluru',
      available_dates: 'Year-round',
      contact_number: '9876500003',
      notes: 'Price per plate. Minimum 100 guests.',
      image_path: '/assets/placeholders/caterer-1.svg',
      is_available: 1, rating: 4.5, reviews_count: 210,
    },
    {
      organizer_id: orgIds['kavita@tastefulcaterers.demo'],
      title: 'Corporate Lunch & Dinner Catering',
      category: 'Caterers',
      description: 'Professional catering for corporate meetings, conferences, and office parties.',
      price: 450,
      location: 'Bengaluru',
      available_dates: 'Weekdays',
      contact_number: '9876500003',
      notes: 'Price per plate.',
      image_path: '/assets/placeholders/caterer-2.svg',
      is_available: 1, rating: 4.4, reviews_count: 87,
    },
    {
      organizer_id: orgIds['rohan@lensandlight.demo'],
      title: 'Cinematic Wedding Photography',
      category: 'Cameraman',
      description: 'Candid and cinematic wedding photography & videography with drone coverage.',
      price: 60000,
      location: 'Pune',
      available_dates: 'Year-round',
      contact_number: '9876500004',
      notes: 'Drone shots subject to local permissions.',
      image_path: '/assets/placeholders/cameraman-1.svg',
      is_available: 1, rating: 4.9, reviews_count: 143,
    },
    {
      organizer_id: orgIds['rohan@lensandlight.demo'],
      title: 'Event Photography (Half Day)',
      category: 'Cameraman',
      description: 'Half-day photography coverage for birthdays, corporate events, and small functions.',
      price: 15000,
      location: 'Pune',
      available_dates: 'Year-round',
      contact_number: '9876500004',
      notes: 'Extendable to full day on request.',
      image_path: '/assets/placeholders/cameraman-2.svg',
      is_available: 1, rating: 4.6, reviews_count: 61,
    },
    {
      organizer_id: orgIds['sunita@grandoccasions.demo'],
      title: 'Full-Service Event Management',
      category: 'Event Organizer',
      description: 'Complete event management for weddings and large celebrations, decor to logistics.',
      price: 120000,
      location: 'Hyderabad',
      available_dates: 'Year-round',
      contact_number: '9876500005',
      notes: 'On-ground team of 15+.',
      image_path: '/assets/placeholders/organizer-3.svg',
      is_available: 1, rating: 4.7, reviews_count: 105,
    },
    {
      organizer_id: orgIds['sunita@grandoccasions.demo'],
      title: 'Engagement Ceremony Planning',
      category: 'Event Planner',
      description: 'Elegant engagement ceremony planning with decor, catering coordination, and hosting.',
      price: 55000,
      location: 'Hyderabad',
      available_dates: 'Year-round',
      contact_number: '9876500005',
      notes: null,
      image_path: '/assets/placeholders/planner-3.svg',
      is_available: 0, rating: 4.5, reviews_count: 40,
    },
  ];

  for (const s of services) insertService.run(s);

  console.log('Seed complete.');
  console.log(`Customer login: customer@demo.demo / ${PASSWORD}`);
  console.log(`Organizer logins: ${organizers.map(o => o.email).join(', ')} / ${PASSWORD}`);
}

run();
