export function formatCurrency(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getIstDateKey(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(date.getTime())) return getIstDateKey(new Date());
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatIstTime(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatTime(timeString) {
  if (!timeString) return '';
  return timeString;
}

export function getInitials(name) {
  if (!name) return 'DA';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export const DANCE_CATEGORIES = [
  { value: 'bharatanatyam', label: 'Bharatanatyam', color: '#FFFFFF', photo: '/images/courses/bharatanatyam.jpg', description: 'Classical South Indian temple dance focused on araimandi posture, crisp adavus, and expressive abhinaya.' },
  { value: 'kathak', label: 'Kathak', color: '#FFFFFF', photo: '/images/courses/kathak.jpg', description: 'North Indian classical storytelling featuring rhythmic tatkar footwork, rapid chakkars, and lyrical grace.' },
  { value: 'odissi', label: 'Odissi', color: '#FFFFFF', photo: '/images/courses/odissi.jpg', description: 'Sculptural classical form built on the iconic tribhangi three-bend posture and fluid torso movement.' },
  { value: 'kathakali', label: 'Kathakali', color: '#FFFFFF', photo: '/images/courses/kathakali.jpg', description: 'Traditional Kerala dance-drama emphasizing expressive navarasa facial artistry and classical mudras.' },
  { value: 'kuchipudi', label: 'Kuchipudi', color: '#FFFFFF', photo: '/images/courses/kuchipudi.jpg', description: 'Brisk rhythmic footwork paired with dramatic storytelling and graceful tarangam choreography.' },
  { value: 'mohiniyattam', label: 'Mohiniyattam', color: '#FFFFFF', photo: '/images/courses/mohiniyattam.jpg', description: 'Gentle swaying lasya movements, soft circular phrasing, and serene classical expression from Kerala.' },
  { value: 'manipuri', label: 'Manipuri', color: '#FFFFFF', photo: '/images/courses/manipuri.jpg', description: 'Devotional Raslila repertoire characterized by delicate wrist spirals and continuous, poised flow.' },
  { value: 'sattriya', label: 'Sattriya', color: '#FFFFFF', photo: '/images/courses/sattriya.jpg', description: 'Assamese classical tradition combining disciplined mati-akhora stances, rhythmic bols, and narrative poise.' },
  { value: 'hip-hop', label: 'Hip-Hop & Urban', color: '#FFFFFF', photo: '/images/courses/hiphop.jpg', description: 'Foundational grooves, body isolations, popping precision, and structured street choreography.' },
  { value: 'ballet', label: 'Classical Ballet & Pointe', color: '#FFFFFF', photo: '/images/courses/ballet.jpg', description: 'Classical barre alignment, turnout, center work, and disciplined pointe technique.' },
  { value: 'contemporary', label: 'Contemporary & Lyrical', color: '#FFFFFF', photo: '/images/courses/contemporary.jpg', description: 'Floorwork transitions, breath-driven phrasing, and expressive modern movement.' },
  { value: 'salsa', label: 'Salsa & Bachata', color: '#FFFFFF', photo: '/images/courses/salsa.jpg', description: 'Partner connection, turn patterns, Cuban musicality, and fluid Latin footwork.' },
  { value: 'jazz', label: 'Jazz & Stage Choreography', color: '#FFFFFF', photo: '/images/courses/jazz.jpg', description: 'Clean stage lines, sharp isolations, turns, leaps, and theatrical performance phrasing.' },
  { value: 'breaking', label: 'Breaking & Power Moves', color: '#FFFFFF', photo: '/images/courses/breakdance.jpg', description: 'Toprock rhythm, footwork combinations, freezes, and athletic floor control.' },
  { value: 'freestyle', label: 'Freestyle & Cypher Lab', color: '#FFFFFF', photo: '/images/courses/freestyle.jpg', description: 'Improvisation, musical phrasing, and spontaneous movement vocabulary across styles.' },
  { value: 'flamenco', label: 'Spanish Flamenco', color: '#FFFFFF', photo: '/images/courses/flamenco.jpg', description: 'Rhythmic zapateado heelwork, expressive braceo arm lines, and traditional compas structure.' },
];

export function getCourseImage(course) {
  if (!course) return '/images/courses/bharatanatyam.jpg';
  const cat = String(course.category || '').toLowerCase().trim();
  const title = String(course.title || course.name || '').toLowerCase();
  const combined = `${cat} ${title}`;

  const exactMatch = DANCE_CATEGORIES.find((d) => d.value === cat);
  if (exactMatch?.photo) return exactMatch.photo;

  const matched = [...DANCE_CATEGORIES]
    .sort((a, b) => b.value.length - a.value.length)
    .find((d) => combined.includes(d.value));
  if (matched?.photo) return matched.photo;

  if (combined.includes('hip') || combined.includes('urban') || combined.includes('street')) return '/images/courses/hiphop.jpg';
  if (combined.includes('ballet') || combined.includes('pointe')) return '/images/courses/ballet.jpg';
  if (combined.includes('contemp') || combined.includes('lyrical')) return '/images/courses/contemporary.jpg';
  if (combined.includes('salsa') || combined.includes('bachata') || combined.includes('latin')) return '/images/courses/salsa.jpg';
  if (combined.includes('bharatanatyam')) return '/images/courses/bharatanatyam.jpg';
  if (combined.includes('kuchipudi')) return '/images/courses/kuchipudi.jpg';
  if (combined.includes('kathakali')) return '/images/courses/kathakali.jpg';
  if (combined.includes('kathak')) return '/images/courses/kathak.jpg';
  if (combined.includes('odissi')) return '/images/courses/odissi.jpg';
  if (combined.includes('mohiniyattam')) return '/images/courses/mohiniyattam.jpg';
  if (combined.includes('manipuri')) return '/images/courses/manipuri.jpg';
  if (combined.includes('sattriya')) return '/images/courses/sattriya.jpg';
  if (combined.includes('jazz')) return '/images/courses/jazz.jpg';
  if (combined.includes('break')) return '/images/courses/breakdance.jpg';
  if (combined.includes('freestyle')) return '/images/courses/freestyle.jpg';
  if (combined.includes('flamenco')) return '/images/courses/flamenco.jpg';

  if (course.photo && !course.photo.includes('unsplash.com')) return course.photo;
  if (course.image && !course.image.includes('unsplash.com')) return course.image;
  return '/images/courses/bharatanatyam.jpg';
}

export const STUDIO_NAMES = [
  'Studio 1 (Main Hall)',
  'Studio 2 (Classical Sanctum)',
  'Studio 3 (Rhythm Lab)',
];

export function normalizeStudioName(name) {
  const s = String(name || '').toLowerCase();
  if (s.includes('2') || s.includes('classical') || s.includes('sanctum') || s.includes('nataraja')) {
    return 'Studio 2 (Classical Sanctum)';
  }
  if (s.includes('3') || s.includes('rhythm') || s.includes('lab')) {
    return 'Studio 3 (Rhythm Lab)';
  }
  return 'Studio 1 (Main Hall)';
}

export function getIstWeekday(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
  })
    .format(date)
    .toLowerCase();
}

// Shared attendance policy: "late" counts as attended/present for percentage calculations.
export function calculateAttendanceStats(records = []) {
  const list = Array.isArray(records) ? records : [];
  const total = list.length;
  const present = list.filter((r) => r?.status === 'present').length;
  const late = list.filter((r) => r?.status === 'late').length;
  const absent = list.filter((r) => r?.status === 'absent').length;
  const attended = present + late;
  const percentage = total > 0 ? Math.round((attended / total) * 100) : 0;
  return { total, present, late, absent, attended, percentage, lateCountsAsPresent: true };
}

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' },
];
