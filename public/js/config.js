/* ============================================================
   EDIT EVENT DETAILS AND DROPDOWN OPTIONS HERE
   This one file is used by BOTH the browser (form + table) and
   the server (validation), so the two can never disagree.
   ============================================================ */

const CONFIG = {
  event: {
    name: 'Engie Annual Picnic',
    year: '2026',
    date: 'Date to be announced',
    venue: 'Green Meadows Lawns, Pune',
    departure: '08:30 AM'
  },

  routes: ['North', 'South'],

  pickupsByRoute: {
    North: [
      'Tech Park — Gate 1',
      'Tech Park — Gate 3',
      'City Mall Circle',
      'Riverside Junction',
      'Airport Road Metro'
    ],
    South: [
      'Greenfield Society',
      'Lakeview Chowk',
      'Central Station',
      'South Stop 4 — update location',
      'South Stop 5 — update location'
    ]
  },

  food: ['Veg', 'Non-Veg'],

  gender: ['Male', 'Female', 'Other'],

  extra1: {
    label: 'Shift',
    options: ['Morning', 'General', 'Evening', 'Night']
  },

  extra2: {
    label: 'Travel Days',
    options: ['Mon – Fri', 'Mon – Sat']
  }
};

/* Browser: CONFIG is a global.  Server (Node): same object via require(). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
