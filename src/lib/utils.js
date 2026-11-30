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
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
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
  { value: 'bharatanatyam', label: '1. Bharatanatyam', color: '#D9D9D9', icon: '🪔', svgIcon: '/icons/bharatanatyam.svg', photo: '/images/courses/bharatanatyam.jpg' },
  { value: 'kathak', label: '2. Kathak', color: '#FFFFFF', icon: '🕉️', svgIcon: '/icons/kathak.svg', photo: '/images/courses/kathak.jpg' },
  { value: 'odissi', label: '3. Odissi', color: '#C0C0C0', icon: '🌸', svgIcon: '/icons/odissi.svg', photo: '/images/courses/odissi.jpg' },
  { value: 'kathakali', label: '4. Kathakali', color: '#FFFFFF', icon: '🎭', svgIcon: '/icons/kathakali.svg', photo: '/images/courses/kathakali.jpg' },
  { value: 'kuchipudi', label: '5. Kuchipudi', color: '#FFFFFF', icon: '✨', svgIcon: '/icons/kuchipudi.svg', photo: '/images/courses/kuchipudi.jpg' },
  { value: 'mohiniyattam', label: '6. Mohiniyattam', color: '#D9D9D9', icon: '🌾', svgIcon: '/icons/mohiniyattam.svg', photo: '/images/courses/mohiniyattam.jpg' },
  { value: 'manipuri', label: '7. Manipuri', color: '#C0C0C0', icon: '🕊️', svgIcon: '/icons/manipuri.svg', photo: '/images/courses/manipuri.jpg' },
  { value: 'sattriya', label: '8. Sattriya', color: '#D9D9D9', icon: '📜', svgIcon: '/icons/sattriya.svg', photo: '/images/courses/sattriya.jpg' },
  { value: 'hip-hop', label: 'Hip-Hop & Urban', color: '#FFFFFF', icon: '🔥', svgIcon: '/icons/hiphop.svg', photo: '/images/courses/hiphop.jpg' },
  { value: 'ballet', label: 'Classical Russian Ballet & Pointe', color: '#D9D9D9', icon: '🩰', svgIcon: '/icons/ballet.svg', photo: '/images/courses/ballet.jpg' },
  { value: 'contemporary', label: 'Contemporary Movement & Flow', color: '#C0C0C0', icon: '🌊', svgIcon: '/icons/contemporary.svg', photo: '/images/courses/contemporary.jpg' },
  { value: 'salsa', label: 'Salsa Cubana & Sensual Bachata', color: '#C0C0C0', icon: '💃', svgIcon: '/icons/salsa.svg', photo: '/images/courses/salsa.jpg' },
  { value: 'jazz', label: 'Jazz Funk & Commercial Stage', color: '#FFFFFF', icon: '🎷', svgIcon: '/icons/jazz.svg', photo: '/images/courses/jazz.jpg' },
  { value: 'breaking', label: 'Street Breaking & Power Moves', color: '#C0C0C0', icon: '⚡', svgIcon: '/icons/breakdance.svg', photo: '/images/courses/breakdance.jpg' },
  { value: 'freestyle', label: 'Freestyle Fusion & Battle Cypher', color: '#C0C0C0', icon: '🌪️', svgIcon: '/icons/freestyle.svg', photo: '/images/courses/freestyle.jpg' },
  { value: 'flamenco', label: 'Spanish Flamenco & Zapateado', color: '#C0C0C0', icon: '🌹', svgIcon: '/icons/flamenco.svg', photo: '/images/courses/flamenco.jpg' },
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

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' },
];
