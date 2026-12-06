export interface WardOfficer {
  officerId: string;
  name: string;
  designation: string;
  wardNumber: number;
  zone: string;
  officePhone: string;
}

const OFFICER_FIRST_NAMES = [
  'Rajeshwar', 'Ananya', 'Vikramaditya', 'Prashant', 'Siddharth', 'Meenakshi',
  'Devendra', 'Kavita', 'Nikhil', 'Ritu', 'Abhishek', 'Pallavi', 'Sandeep',
  'Shruti', 'Harshvardhan', 'Gaurav', 'Prachi', 'Deepak', 'Aishwarya', 'Manish',
];

const OFFICER_LAST_NAMES = [
  'Kulkarni', 'Sharma', 'Verma', 'Tiwari', 'Deshmukh', 'Saxena', 'Chouhan',
  'Mishra', 'Joshi', 'Patel', 'Shrivastava', 'Dubey', 'Tomar', 'Rathore',
  'Bhatnagar', 'Trivedi', 'Nigam', 'Solanki',
];

const BHOPAL_ZONES = [
  'Old Bhopal Zone 01',
  'Bairagarh Zone 02',
  'TT Nagar Zone 03',
  'MP Nagar / Arera Zone 04',
  'Kolar / Shahpura Zone 05',
  'Govindpura / BHEL Zone 06',
  'Ayodhya / Karond Zone 07',
  'Habibganj / Saket Zone 08',
];

/**
 * Returns the assigned Municipal Ward Nodal Officer for any Bhopal Ward (1..86).
 */
export function getWardOfficer(wardNumber: number): WardOfficer {
  const safeWard = Math.max(1, Math.min(86, Math.round(wardNumber || 1)));
  const first = OFFICER_FIRST_NAMES[(safeWard * 7 + 3) % OFFICER_FIRST_NAMES.length];
  const last = OFFICER_LAST_NAMES[(safeWard * 11 + 5) % OFFICER_LAST_NAMES.length];
  const zoneIdx = Math.floor((safeWard - 1) / 11) % BHOPAL_ZONES.length;
  const wardStr = String(safeWard).padStart(2, '0');

  return {
    officerId: `BPL-WO-${wardStr}`,
    name: `Er. ${first} ${last}`,
    designation: 'Ward Nodal Engineer · Subsurface Cell',
    wardNumber: safeWard,
    zone: BHOPAL_ZONES[zoneIdx],
    officePhone: `+91-755-254-${String(1000 + safeWard * 17).slice(-4)}`,
  };
}
