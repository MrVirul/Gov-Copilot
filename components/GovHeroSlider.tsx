'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { LanguageCode } from '@/lib/types';

interface GovHeroSliderProps {
  language: LanguageCode;
}

interface SlideItem {
  id: string;
  src: string;
  title: Record<LanguageCode, string>;
  subtitle: Record<LanguageCode, string>;
  tag: Record<LanguageCode, string>;
}

const SLIDES: SlideItem[] = [
  {
    id: 'parliament',
    src: '/slides/slide-parliament.jpg',
    tag: {
      en: 'National Legislature',
      si: 'ශ්‍රී ලංකා පාර්ලිමේන්තුව',
      ta: 'இலங்கை பாராளுமன்றம்',
    },
    title: {
      en: 'Parliament of Sri Lanka — Sri Jayawardenepura Kotte',
      si: 'ශ්‍රී ලංකා පාර්ලිමේන්තුව — ශ්‍රී ජයවර්ධනපුර කෝට්ටේ',
      ta: 'இலங்கை பாராளுமன்றம் — ஸ்ரீ ஜயவர்தனபுர கோட்டை',
    },
    subtitle: {
      en: 'Citizen-focused public services, national legislation, and official government guidance.',
      si: 'පුරවැසි කේන්ද්‍රීය රාජ්‍ය සේවා සහ නිල රජයේ මාර්ගෝපදේශ.',
      ta: 'குடிமக்கள் மைய அரசு சேவைகள் மற்றும் அதிகாரப்பூர்வ வழிகாட்டுதல்.',
    },
  },
  {
    id: 'secretariat',
    src: '/slides/slide-secretariat.jpg',
    tag: {
      en: 'Executive Administration',
      si: 'ජනාධිපති ලේකම් කාර්යාලය',
      ta: 'ஜனாதிபதி செயலகம்',
    },
    title: {
      en: 'Presidential Secretariat — Galle Face, Colombo',
      si: 'ජනාධිපති ලේකම් කාර්යාලය — ගාලු මුවදොර, කොළඹ',
      ta: 'ஜனாதிபதி செயலகம் — காலி முகத்திடல், கொழும்பு',
    },
    subtitle: {
      en: 'Connecting ministries, departments, and provincial offices across Sri Lanka.',
      si: 'දිවයින පුරා අමාත්‍යාංශ, දෙපාර්තමේන්තු සහ පළාත් කාර්යාල සම්බන්ධ කරමින්.',
      ta: 'இலங்கை முழுவதும் உள்ள அமைச்சுகள், திணைக்களங்கள் மற்றும் மாகாண அலுவலகங்களை இணைக்கிறது.',
    },
  },
  {
    id: 'digital-service',
    src: '/slides/slide-digital-service.jpg',
    tag: {
      en: 'e-Government Services',
      si: 'ඩිජිටල් රාජ්‍ය සේවා',
      ta: 'டிஜிட்டல் அரசு சேவைகள்',
    },
    title: {
      en: 'Smart Citizen Service Counters & Document Verification',
      si: 'ස්මාර්ට් පුරවැසි සේවා සහ ලියකියවිලි පරීක්ෂාව',
      ta: 'ஸ்மார்ட் குடிமக்கள் சேவை மற்றும் ஆவணச் சரிபார்ப்பு',
    },
    subtitle: {
      en: 'Prepare accurate applications and supporting documents before visiting your government office.',
      si: 'රජයේ කාර්යාලයට යාමට පෙර නිවැරදි අයදුම්පත් සහ ලියකියවිලි සූදානම් කරගන්න.',
      ta: 'அரசு அலுவலகத்திற்குச் செல்லும் முன் சரியான விண்ணப்பங்களையும் ஆவணங்களையும் தயாரிக்கவும்.',
    },
  },
  {
    id: 'independence',
    src: '/slides/slide-independence.jpg',
    tag: {
      en: 'Civic Heritage',
      si: 'ජාතික උරුමය',
      ta: 'தேசிய பாரம்பரியம்',
    },
    title: {
      en: 'Independence Memorial Hall — Cinnamon Gardens, Colombo',
      si: 'නිදහස් අනුස්මරණ ශාලාව — කුරුඳුවත්ත, කොළඹ',
      ta: 'சுதந்திர நினைவு மண்டபம் — கறுவாத்தோட்டம், கொழும்பு',
    },
    subtitle: {
      en: 'Transparent, accessible trilingual public information in English, Sinhala, and Tamil.',
      si: 'ඉංග්‍රීසි, සිංහල සහ දෙමළ භාෂාවලින් විනිවිද පෙනෙන රාජ්‍ය තොරතුරු.',
      ta: 'ஆங்கிலம், சிங்களம் மற்றும் தமிழில் வெளிப்படையான பொதுத் தகவல்கள்.',
    },
  },
];

const SLIDE_INTERVAL_MS = 5500;

export default function GovHeroSlider({ language }: GovHeroSliderProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused]);

  const current = SLIDES[index];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Sri Lanka Government Highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="no-print max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-5"
    >
      <div className="relative w-full h-[200px] sm:h-[250px] md:h-[300px] rounded-[3px] overflow-hidden border border-[#cccccc] bg-[#033f61] shadow-card">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0.25 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.25 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.src}
              alt={current.title[language]}
              className="w-full h-full object-cover object-center"
            />
            {/* Bottom gradient scrim for crisp caption readability */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#033f61]/90 via-[#033f61]/35 to-black/15"
            />
          </motion.div>
        </AnimatePresence>

        {/* Top-left category tag */}
        <div className="absolute top-3 left-3 z-10">
          <span className="hidden sm:inline-block px-2.5 py-1 rounded-[3px] bg-[#015989]/90 text-white text-[11px] font-semibold uppercase tracking-wider border-l-2 border-l-[#FF6B35]">
            {current.tag[language]}
          </span>
        </div>

        {/* Bottom Caption & Slide Indicators */}
        <div className="absolute inset-x-0 bottom-0 z-10 px-4 sm:px-6 pb-3.5 pt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <h2 className="font-display text-sm sm:text-lg md:text-xl font-bold text-white leading-snug drop-shadow-sm">
              {current.title[language]}
            </h2>
            <p className="hidden sm:block text-xs sm:text-[13px] text-[#e9ecef] mt-0.5 line-clamp-1">
              {current.subtitle[language]}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Slide selector"
            className="flex items-center gap-1.5 shrink-0"
          >
            {SLIDES.map((slide, i) => {
              const active = i === index;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Slide ${i + 1}: ${slide.title[language]}`}
                  onClick={() => setIndex(i)}
                  className={`h-2 rounded-[2px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active
                      ? 'w-7 bg-[#FF6B35]'
                      : 'w-2.5 bg-white/60 hover:bg-white'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
