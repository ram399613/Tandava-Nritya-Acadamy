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

  { value: 'bharatanatyam', label: '1. Bharatanatyam', color: '#D9D9D9', icon: '🪔', svgIcon: '/icons/bharatanatyam.svg', photo: '/images/bharatanatyam.jpg' },
  { value: 'kathak', label: '2. Kathak', color: '#FFFFFF', icon: '🕉️', svgIcon: '/icons/kathak.svg', photo: '/images/kathak.jpg' },
  { value: 'odissi', label: '3. Odissi', color: '#C0C0C0', icon: '🌸', svgIcon: '/icons/odissi.svg', photo: '/images/odissi.jpg' },
  { value: 'kathakali', label: '4. Kathakali', color: '#FFFFFF', icon: '🎭', svgIcon: '/icons/kathakali.svg', photo: '/images/kathakali.jpg' },
  { value: 'kuchipudi', label: '5. Kuchipudi', color: '#FFFFFF', icon: '✨', svgIcon: '/icons/kuchipudi.svg', photo: '/images/kuchipudi.jpg' },
  { value: 'mohiniyattam', label: '6. Mohiniyattam', color: '#D9D9D9', icon: '🌾', svgIcon: '/icons/mohiniyattam.svg', photo: '/images/mohiniyattam.jpg' },
  { value: 'manipuri', label: '7. Manipuri', color: '#C0C0C0', icon: '🕊️', svgIcon: '/icons/manipuri.svg', photo: '/images/manipuri.jpg' },
  { value: 'sattriya', label: '8. Sattriya', color: '#D9D9D9', icon: '📜', svgIcon: '/icons/sattriya.svg', photo: '/images/sattriya.jpg' },

  { value: 'hip-hop', label: 'Hip-Hop & Urban', color: '#FFFFFF', icon: '🔥', svgIcon: '/icons/hiphop.svg', photo: '/images/hiphop.jpg' },
  { value: 'ballet', label: 'Classical Russian Ballet & Pointe', color: '#D9D9D9', icon: '🩰', svgIcon: '/icons/ballet.svg', photo: '/images/ballet.jpg' },
  { value: 'contemporary', label: 'Contemporary Movement & Flow', color: '#C0C0C0', icon: '🌊', svgIcon: '/icons/contemporary.svg', photo: '/images/contemporary.jpg' },
  { value: 'salsa', label: 'Salsa Cubana & Sensual Bachata', color: '#C0C0C0', icon: '💃', svgIcon: '/icons/salsa.svg', photo: '/images/salsa.jpg' },
  { value: 'jazz', label: 'Jazz Funk & Commercial Stage', color: '#FFFFFF', icon: '🎷', svgIcon: '/icons/jazz.svg', photo: '/images/jazz.jpg' },
  { value: 'breaking', label: 'Street Breaking & Power Moves', color: '#C0C0C0', icon: '⚡', svgIcon: '/icons/breakdance.svg', photo: '/images/breakdance.jpg' },
  { value: 'afro', label: 'Afrobeats & Dancehall Grooves', color: '#D9D9D9', icon: '🌴', svgIcon: '/icons/afrobeat.svg', photo: '/images/afrobeat.jpg' },
  { value: 'freestyle', label: 'Freestyle Fusion & Battle Cypher', color: '#C0C0C0', icon: '🌪️', svgIcon: '/icons/freestyle.svg', photo: '/images/freestyle.jpg' },
  { value: 'flamenco', label: 'Spanish Flamenco & Zapateado', color: '#C0C0C0', icon: '🌹', svgIcon: '/icons/flamenco.svg', photo: '/images/flamenco.jpg' },
  { value: 'tango', label: 'Argentine Tango & Milonga', color: '#C0C0C0', icon: '🕺', svgIcon: '/icons/tango.svg', photo: '/images/tango.jpg' },
  { value: 'bellydance', label: 'Oriental Belly Dance & Silk Veil', color: '#FFFFFF', icon: '✨', svgIcon: '/icons/bellydance.svg', photo: '/images/bellydance.jpg' },
  { value: 'aerial', label: 'Aerial Silks & Acrobatics', color: '#D9D9D9', icon: '🎪', svgIcon: '/icons/aerial.svg', photo: '/images/aerial.jpg' },
  { value: 'tap', label: 'Tap Dance Rhythm & Percussion', color: '#D9D9D9', icon: '👞', svgIcon: '/icons/tap.svg', photo: '/images/tap.jpg' },
  { value: 'classical', label: 'Royal Classical Conservatory', color: '#FFFFFF', icon: '👑', svgIcon: '/icons/classical.svg', photo: '/images/classical.jpg' },
];

export function getCourseImage(course) {
  if (!course) return '/images/classical.jpg';
  const cat = String(course.category || '').toLowerCase().trim();
  const title = String(course.title || course.name || '').toLowerCase();
  const combined = `${cat} ${title}`;

  const exactMatch = DANCE_CATEGORIES.find((d) => d.value === cat);
  if (exactMatch?.photo) return exactMatch.photo;

  const matched = [...DANCE_CATEGORIES]
    .sort((a, b) => b.value.length - a.value.length)
    .find((d) => combined.includes(d.value));
  if (matched?.photo) return matched.photo;

  if (combined.includes('hip') || combined.includes('urban') || combined.includes('street')) return '/images/hiphop.jpg';
  if (combined.includes('ballet') || combined.includes('pointe')) return '/images/ballet.jpg';
  if (combined.includes('contemp') || combined.includes('lyrical')) return '/images/contemporary.jpg';
  if (combined.includes('salsa') || combined.includes('bachata') || combined.includes('latin')) return '/images/salsa.jpg';
  if (combined.includes('bharatanatyam')) return '/images/bharatanatyam.jpg';
  if (combined.includes('kuchipudi')) return '/images/kuchipudi.jpg';
  if (combined.includes('kathakali')) return '/images/kathakali.jpg';
  if (combined.includes('kathak')) return '/images/kathak.jpg';
  if (combined.includes('odissi')) return '/images/odissi.jpg';
  if (combined.includes('mohiniyattam')) return '/images/mohiniyattam.jpg';
  if (combined.includes('manipuri')) return '/images/manipuri.jpg';
  if (combined.includes('sattriya')) return '/images/sattriya.jpg';
  if (combined.includes('jazz')) return '/images/jazz.jpg';
  if (combined.includes('break')) return '/images/breakdance.jpg';
  if (combined.includes('afro')) return '/images/afrobeat.jpg';
  if (combined.includes('freestyle')) return '/images/freestyle.jpg';
  if (combined.includes('flamenco')) return '/images/flamenco.jpg';
  if (combined.includes('tango')) return '/images/tango.jpg';
  if (combined.includes('belly')) return '/images/bellydance.jpg';
  if (combined.includes('aerial')) return '/images/aerial.jpg';
  if (combined.includes('tap')) return '/images/tap.jpg';

  if (course.photo && !course.photo.includes('unsplash.com')) return course.photo;
  if (course.image && !course.image.includes('unsplash.com')) return course.image;
  return '/images/classical.jpg';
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
