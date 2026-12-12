import 'dotenv/config';
import mongoose from 'mongoose';

import Event from '../src/models/Event.js';

// Generate upcoming event dates.
function futureDate(daysFromNow, hour = 10) {
  const date = new Date();

  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);

  return date;
}

function getSampleEvents() {
  return [
    {
      eventCode: 'SEED001',
      name: 'Nagpur Tech Summit',
      venue: 'Chitnavis Centre, Nagpur',
      category: 'Technology',
      date: futureDate(7),
      price: 499,
      availableSeats: 150,
    },
    {
      eventCode: 'SEED002',
      name: 'Pune Indie Music Festival',
      venue: 'Phoenix Marketcity, Pune',
      category: 'Music',
      date: futureDate(14, 18),
      price: 999,
      availableSeats: 200,
    },
    {
      eventCode: 'SEED003',
      name: 'Mumbai Startup Connect',
      venue: 'Bandra Kurla Complex, Mumbai',
      category: 'Business',
      date: futureDate(21),
      price: 799,
      availableSeats: 80,
    },
    {
      eventCode: 'SEED004',
      name: 'AI and System Design Workshop',
      venue: 'IT Park, Nagpur',
      category: 'Education',
      date: futureDate(28),
      price: 299,
      availableSeats: 3,
    },
    {
      eventCode: 'SEED005',
      name: 'Stand-Up Comedy Night',
      venue: 'The Habitat, Mumbai',
      category: 'Entertainment',
      date: futureDate(35, 19),
      price: 599,
      availableSeats: 0,
    },
  ];
}

async function seedEvents() {
  try {
    if (!process.env.MONGODB_URI?.trim()) {
      throw new Error(
        'Missing environment variable: MONGODB_URI'
      );
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('MongoDB connected successfully.\n');

    // Ensure the unique eventCode index is initialized.
    await Event.init();

    const events = getSampleEvents();

    let created = 0;
    let skipped = 0;

    for (const event of events) {
      // Validate sample data against the existing schema.
      await new Event(event).validate();

      // Insert only if the event code does not exist.
      const result = await Event.updateOne(
        { eventCode: event.eventCode },
        { $setOnInsert: event },
        {
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
          timestamps: false,
        }
      );

      if (result.upsertedCount > 0) {
        created++;
        console.log(`Created: ${event.name}`);
      } else {
        skipped++;
        console.log(`Skipped: ${event.name}`);
      }
    }

    console.log('\nEvent seeding completed successfully.');
    console.log(`Events created: ${created}`);
    console.log(`Existing events preserved: ${skipped}`);
  } catch (error) {
    if (error.message.startsWith('Missing environment variable:')) {
      console.error(error.message);
    } else {
      console.error(`Event seeding failed (${error.name}).`);
    }

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedEvents();