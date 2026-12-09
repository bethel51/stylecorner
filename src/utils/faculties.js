/**
 * Official Faculties catalog & building image mapping.
 * Faculties without a building photo yet deliberately keep `image: null`
 * so the dashboard/preview area stays cleanly blank (no stock fallback).
 */

export const FACULTIES = [
  {
    id: 'engineering',
    name: 'Faculty of Engineering and Technology',
    shortName: 'Engineering & Technology',
    image: null,
  },
  {
    id: 'natural-applied-sciences',
    name: 'Faculty of Natural and Applied Sciences',
    shortName: 'Natural & Applied Sciences',
    image: '/images/faculties/natural-applied-sciences.jpg',
  },
  {
    id: 'college-of-medicine',
    name: 'College of Medicine and Health Sciences',
    shortName: 'College of Medicine',
    image: '/images/faculties/college-of-medicine.jpg',
  },
  {
    id: 'nursing',
    name: 'Faculty of Nursing',
    shortName: 'Faculty of Nursing',
    image: '/images/faculties/nursing.jpg',
  },
  {
    id: 'dentistry',
    name: 'Faculty of Dentistry',
    shortName: 'Faculty of Dentistry',
    image: '/images/faculties/dentistry.jpg',
  },
  {
    id: 'pharmacy',
    name: 'Faculty of Pharmacy',
    shortName: 'Faculty of Pharmacy',
    image: null,
  },
  {
    id: 'communication-info-science',
    name: 'Faculty of Communication and Information Science',
    shortName: 'Communication & Info Science',
    image: null,
  },
  {
    id: 'social-management-sciences',
    name: 'Faculty of Social Management Sciences',
    shortName: 'Social Management Sciences',
    image: '/images/faculties/social-management-sciences.jpg',
  },
  {
    id: 'law',
    name: 'Faculty of Law',
    shortName: 'Faculty of Law',
    image: '/images/faculties/law.jpg',
  },
  {
    id: 'arts-education',
    name: 'Faculty of Arts and Education',
    shortName: 'Arts & Education',
    image: '/images/faculties/arts-education.jpg',
  },
  {
    id: 'environmental-design',
    name: 'Faculty of Environmental Design and Management',
    shortName: 'Environmental Design',
    image: '/images/faculties/environmental-design.jpg',
  },
];

const FACULTY_ALIASES = {
  'faculty of medicine': 'college-of-medicine',
  'college of medicine': 'college-of-medicine',
  'college of medicine and health sciences': 'college-of-medicine',
  'faculty of medicine and health sciences': 'college-of-medicine',
  'faculty of natural and applied science': 'natural-applied-sciences',
  'faculty of natural and applied sciences': 'natural-applied-sciences',
  'faculty of nursing': 'nursing',
  'faculty of dentistry': 'dentistry',
  'faculty of pharmacy': 'pharmacy',
  'faculty of engineering': 'engineering',
  'faculty of engineering and technology': 'engineering',
  'faculty of communication and information science': 'communication-info-science',
  'faculty of communication and information sciences': 'communication-info-science',
  'faculty of social science': 'social-management-sciences',
  'faculty of social sciences': 'social-management-sciences',
  'faculty of social management sciences': 'social-management-sciences',
  'faculty of social and management sciences': 'social-management-sciences',
  'faculty of law': 'law',
  'faculty of arts and education': 'arts-education',
  'faculty of arts & education': 'arts-education',
  'faculty of environmental and design': 'environmental-design',
  'faculty of environmental design and management': 'environmental-design',
};

export const getFacultyMeta = (facultyName) => {
  const key = String(facultyName || '').trim().toLowerCase();
  if (!key) return null;

  const exact = FACULTIES.find((f) => f.name.toLowerCase() === key);
  if (exact) return exact;

  const aliasId = FACULTY_ALIASES[key];
  if (aliasId) {
    return FACULTIES.find((f) => f.id === aliasId) || null;
  }

  return null;
};

/**
 * Strictly returns the faculty building image path, or null if not yet uploaded.
 */
export const getFacultyImage = (facultyName) => {
  const meta = getFacultyMeta(facultyName);
  return meta?.image || null;
};
