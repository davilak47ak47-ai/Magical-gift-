import type { AppLanguageCode } from '../types/gift';

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguageCode; label: string; nativeLabel: string }> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

type TranslationDict = {
  home: string;
  newProject: string;
  projectsSection: string;
  allProjects: string;
  recentProjects: string;
  archivedProjects: string;
  savedGifts: string;
  generatedLinks: string;
  conversations: string;
  search: string;
  studiosSection: string;
  giftStudio: string;
  photoEditor: string;
  videoStudio: string;
  audioStudio: string;
  mediaLibrary: string;
  contactsLinks: string;
  settings: string;
  createSurprise: string;
  account: string;
  signInGoogle: string;
  signOut: string;
  lightMode: string;
  darkMode: string;
};

const DICTIONARIES: Record<AppLanguageCode, TranslationDict> = {
  en: {
    home: 'Home',
    newProject: 'New Project',
    projectsSection: 'Projects',
    allProjects: 'All Projects',
    recentProjects: 'Recent Projects',
    archivedProjects: 'Archived Projects',
    savedGifts: 'Saved Gifts',
    generatedLinks: 'Generated Links',
    conversations: 'Conversations',
    search: 'Search',
    studiosSection: 'Creative Studios',
    giftStudio: 'Gift Studio',
    photoEditor: 'Photo Editor',
    videoStudio: 'Video Studio',
    audioStudio: 'Audio Studio',
    mediaLibrary: 'Media Library',
    contactsLinks: 'Contacts & Saved Links',
    settings: 'Settings',
    createSurprise: 'Create Surprise',
    account: 'Account',
    signInGoogle: 'Continue with Google',
    signOut: 'Sign Out',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
  },
  ur: {
    home: 'ہوم',
    newProject: 'نیا پروجیکٹ',
    projectsSection: 'پروجیکٹس',
    allProjects: 'تمام پروجیکٹس',
    recentProjects: 'حالیہ پروجیکٹس',
    archivedProjects: 'آرکائیو پروجیکٹس',
    savedGifts: 'محفوظ تحائف',
    generatedLinks: 'بنائے گئے لنکس',
    conversations: 'گفتگو',
    search: 'تلاش کریں',
    studiosSection: 'اسٹوڈیوز',
    giftStudio: 'گفٹ اسٹوڈیو',
    photoEditor: 'فوٹو ایڈیٹر',
    videoStudio: 'ویڈیو اسٹوڈیو',
    audioStudio: 'آڈیو اسٹوڈیو',
    mediaLibrary: 'میڈیا لائبریری',
    contactsLinks: 'رابطے اور محفوظ لنکس',
    settings: 'سیٹنگز',
    createSurprise: 'سرپرائز بنائیں',
    account: 'اکاؤنٹ',
    signInGoogle: 'گوگل سے سائن ان',
    signOut: 'سائن آؤٹ',
    lightMode: 'لائٹ موڈ',
    darkMode: 'ڈارک موڈ',
  },
  ar: {
    home: 'الرئيسية',
    newProject: 'مشروع جديد',
    projectsSection: 'المشاريع',
    allProjects: 'كل المشاريع',
    recentProjects: 'الأخيرة',
    archivedProjects: 'المؤرشفة',
    savedGifts: 'الهدايا المحفوظة',
    generatedLinks: 'الروابط المُنشأة',
    conversations: 'المحادثات',
    search: 'بحث',
    studiosSection: 'الاستوديوهات',
    giftStudio: 'استوديو الهدايا',
    photoEditor: 'محرر الصور',
    videoStudio: 'استوديو الفيديو',
    audioStudio: 'استوديو الصوت',
    mediaLibrary: 'مكتبة الوسائط',
    contactsLinks: 'جهات الاتصال والروابط',
    settings: 'الإعدادات',
    createSurprise: 'إنشاء مفاجأة',
    account: 'الحساب',
    signInGoogle: 'المتابعة عبر جوجل',
    signOut: 'تسجيل الخروج',
    lightMode: 'الوضع الفاتح',
    darkMode: 'الوضع الداكن',
  },
  es: {
    home: 'Inicio',
    newProject: 'Nuevo Proyecto',
    projectsSection: 'Proyectos',
    allProjects: 'Todos los Proyectos',
    recentProjects: 'Recientes',
    archivedProjects: 'Archivados',
    savedGifts: 'Regalos Guardados',
    generatedLinks: 'Enlaces Generados',
    conversations: 'Conversaciones',
    search: 'Buscar',
    studiosSection: 'Estudios',
    giftStudio: 'Estudio de Regalos',
    photoEditor: 'Editor de Fotos',
    videoStudio: 'Estudio de Video',
    audioStudio: 'Estudio de Audio',
    mediaLibrary: 'Biblioteca Multimedia',
    contactsLinks: 'Contactos y Enlaces',
    settings: 'Ajustes',
    createSurprise: 'Crear Sorpresa',
    account: 'Cuenta',
    signInGoogle: 'Continuar con Google',
    signOut: 'Cerrar Sesión',
    lightMode: 'Modo Claro',
    darkMode: 'Modo Oscuro',
  },
  fr: {
    home: 'Accueil',
    newProject: 'Nouveau Projet',
    projectsSection: 'Projets',
    allProjects: 'Tous les Projets',
    recentProjects: 'Récents',
    archivedProjects: 'Archivés',
    savedGifts: 'Cadeaux Sauvegardés',
    generatedLinks: 'Liens Générés',
    conversations: 'Conversations',
    search: 'Rechercher',
    studiosSection: 'Studios',
    giftStudio: 'Studio Cadeaux',
    photoEditor: 'Éditeur Photo',
    videoStudio: 'Studio Vidéo',
    audioStudio: 'Studio Audio',
    mediaLibrary: 'Médiathèque',
    contactsLinks: 'Contacts et Liens',
    settings: 'Paramètres',
    createSurprise: 'Créer une Surprise',
    account: 'Compte',
    signInGoogle: 'Continuer avec Google',
    signOut: 'Déconnexion',
    lightMode: 'Mode Clair',
    darkMode: 'Mode Sombre',
  },
};

export function getTranslations(lang: AppLanguageCode): TranslationDict {
  return DICTIONARIES[lang] || DICTIONARIES.en;
}
