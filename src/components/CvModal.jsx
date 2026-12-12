import React, { useEffect, useMemo } from 'react';
import { Printer, X } from 'lucide-react';
import {
  DEFAULT_SKILLS,
  EXPERIENCES as FALLBACK_EXPERIENCES,
  PROFILE as DEFAULT_PROFILE,
  PROJECTS as FALLBACK_PROJECTS,
} from '../data/portfolioData';
import { useLanguage } from '../context/LanguageContext';

function formatWaDisplay(raw = '') {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (/[+\-\s]/.test(str)) return str;
  const digits = str.replace(/\D/g, '').replace(/^0/, '62');
  if (digits.startsWith('62') && digits.length >= 11) {
    const rest = digits.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return str;
}

export default function CvModal({ open, onClose, profile, experiences, projects, skills }) {
  const { lang, t, tr, ensureTranslations } = useLanguage();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeProfile = profile || DEFAULT_PROFILE;
  const activeExperiences = experiences && experiences.length ? experiences : FALLBACK_EXPERIENCES;
  const activeProjects = projects && projects.length ? projects : FALLBACK_PROJECTS;
  const activeSkills = skills && skills.length ? skills : DEFAULT_SKILLS;

  // Kelompokkan TECHNICAL SKILLS secara otomatis dari data skills terbaru (Hard Skills per grup + Soft Skills + Bahasa)
  const { skillRows, focusAreas } = useMemo(() => {
    const hardMap = new Map();
    const softNames = [];

    activeSkills.forEach((s) => {
      const name = String(s.name || '').trim();
      if (!name) return;
      if (s.category === 'soft') {
        softNames.push(tr(name));
        return;
      }
      const rawGroup = String(s.groupName || 'Umum').trim().replace(/\s+/g, ' ') || 'Umum';
      const normKey = rawGroup.toLowerCase();
      if (!hardMap.has(normKey)) {
        hardMap.set(normKey, { label: rawGroup, items: [] });
      }
      hardMap.get(normKey).items.push(tr(name));
    });

    const rows = Array.from(hardMap.values()).map((grp) => ({
      label: tr(grp.label),
      value: grp.items.join(', '),
    }));

    if (softNames.length > 0) {
      rows.push({
        label: 'Soft Skills',
        value: softNames.join(', '),
      });
    }

    rows.push({
      label: t('cvModal.langSkillLabel'),
      value: t('cvModal.langSkillValue'),
    });

    // Susun INTERESTS & FOCUS AREA otomatis dari profil (coreSkills, role/profesi) + grup Hard Skills terbaru
    const focusCandidates = [];
    const seenFocus = new Set();
    const addFocus = (raw) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seenFocus.has(key)) {
        seenFocus.add(key);
        focusCandidates.push(tr(clean));
      }
    };

    if (activeProfile.coreSkills) {
      activeProfile.coreSkills.split(/[·•,|/]+/).forEach((part) => {
        if (part.trim().length > 1) addFocus(part);
      });
    }
    if (activeProfile.role) {
      activeProfile.role.split(/[·•]+/).forEach((part) => {
        if (part.trim().length > 1) addFocus(part);
      });
    }
    Array.from(hardMap.values()).forEach((grp) => addFocus(grp.label));

    return {
      skillRows: rows,
      focusAreas: focusCandidates,
    };
  }, [activeSkills, activeProfile.coreSkills, activeProfile.role, t, tr]);

  const rawEdu = String(activeProfile.educationSummary || activeProfile.education || '').trim();
  const isDefaultUdbEdu = !rawEdu || /^s1 teknik informatika\s*\(udb\)$/i.test(rawEdu);

  useEffect(() => {
    if (!open || lang !== 'en') return;
    const batch = [];
    if (activeProfile.cityShort || activeProfile.location) batch.push(activeProfile.cityShort || activeProfile.location);
    if (!isDefaultUdbEdu && rawEdu) batch.push(rawEdu);
    if (activeProfile.coreSkills) {
      activeProfile.coreSkills.split(/[·•,|/]+/).forEach((part) => {
        if (part.trim().length > 1) batch.push(part.trim());
      });
    }
    if (activeProfile.role) {
      activeProfile.role.split(/[·•]+/).forEach((part) => {
        if (part.trim().length > 1) batch.push(part.trim());
      });
    }
    activeExperiences.forEach((exp) => {
      if (exp.role) batch.push(exp.role);
      if (exp.location) batch.push(exp.location);
      if (exp.period) batch.push(exp.period);
      (exp.sections || []).forEach((sec) => {
        if (sec.heading) batch.push(sec.heading);
        (sec.bullets || []).forEach((b) => {
          if (b) batch.push(b);
        });
      });
    });
    activeProjects.forEach((p) => {
      if (p.title) batch.push(p.title);
      if (p.summary) batch.push(p.summary);
    });
    activeSkills.forEach((s) => {
      if (s.name) batch.push(s.name);
      if (s.groupName) batch.push(s.groupName);
    });
    ensureTranslations(batch);
  }, [open, lang, activeProfile, activeExperiences, activeProjects, activeSkills, isDefaultUdbEdu, rawEdu, ensureTranslations]);

  if (!open) return null;

  const githubObj = (activeProfile.socials || []).find((s) => s.id === 'github' && s.url);
  const githubUrl = activeProfile.githubUrl || githubObj?.url || DEFAULT_PROFILE.githubUrl;
  const githubDisplay = githubUrl
    ? githubUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : activeProfile.githubDisplay || DEFAULT_PROFILE.githubDisplay;

  const linkedinObj = (activeProfile.socials || []).find((s) => s.id === 'linkedin' && s.url);
  const linkedinUrl = activeProfile.linkedinUrl || linkedinObj?.url || '';
  const linkedinDisplay = linkedinUrl
    ? linkedinUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : '';

  const instagramObj = (activeProfile.socials || []).find((s) => s.id === 'instagram' && s.url);
  const instagramUrl = activeProfile.instagramUrl || instagramObj?.url || '';
  const instagramHandle = instagramUrl
    ? '@' + instagramUrl.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')
    : '@fpratamaputra';

  const displayLocation = tr(activeProfile.cityShort || activeProfile.location || t('cvModal.locationLine'));
  const displayWhatsapp = formatWaDisplay(activeProfile.whatsappDisplay || activeProfile.whatsapp || DEFAULT_PROFILE.whatsappDisplay);
  const displayEmail = activeProfile.email || DEFAULT_PROFILE.email;
  const portfolioUrl = activeProfile.portfolioUrl || 'https://portofolio-faris-pratama-putra.vercel.app/';

  const displayDegree = isDefaultUdbEdu ? t('cvModal.degree') : tr(rawEdu);

  return (
    <div
      id="cv-print-modal-wrapper"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="cv-print-modal-card"
        className="bg-white text-slate-900 rounded-2xl max-w-[820px] w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
      >
        {/* Modal Action Bar (hidden when printing) */}
        <div className="no-print sticky top-0 z-10 bg-slate-900 text-slate-100 px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">{t('cvModal.previewTitle')}</h3>
            <p className="text-[11px] text-slate-400">
              {t('cvModal.syncSubtitle', {
                expCount: activeExperiences.length,
                projCount: activeProjects.length,
                skillCount: activeSkills.length,
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('cvModal.printBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('cvModal.closeAria')}
              className="p-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Serif Document */}
        <div
          id="cv-print-area"
          className="bg-white text-[#111827] px-8 sm:px-12 py-9 space-y-5 leading-snug"
          style={{ fontFamily: 'Georgia, "Times New Roman", Times, serif', fontSize: '10.5pt' }}
        >
          {/* Header */}
          <header className="text-center space-y-1.5 pb-1">
            <h1 className="text-[22pt] font-bold tracking-tight text-black">
              {activeProfile.fullName}
            </h1>
            <p className="text-[9.5pt] text-slate-600">
              {displayLocation} &nbsp;|&nbsp; {displayWhatsapp} &nbsp;|&nbsp; {displayEmail}
            </p>
            <p className="text-[9.5pt] text-slate-600">
              {portfolioUrl} &nbsp;|&nbsp; {githubDisplay}
              {linkedinDisplay ? ` \u00A0|\u00A0 ${linkedinDisplay}` : ''}
              {` \u00A0|\u00A0 instagram: ${instagramHandle}`}
            </p>
          </header>

          {/* EDUCATION */}
          <section className="cv-avoid-break space-y-1.5">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide border-b-[1.5px] border-black pb-0.5 text-black">
              {t('cvModal.educationHeading')}
            </h2>
            <div className="flex items-baseline justify-between gap-4">
              <strong className="font-bold text-black">Universitas Duta Bangsa Surakarta</strong>
              <span className="italic text-[9.5pt] text-slate-700 shrink-0">{displayLocation}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 text-[10pt]">
              <span className="italic">{displayDegree}</span>
              <span className="italic text-[9.5pt] text-slate-700 shrink-0">{t('cvModal.studyPeriod')}</span>
            </div>
            <p className="text-[9.5pt] text-slate-800 pt-0.5 text-justify">
              {t('cvModal.coursework')}
            </p>
          </section>

          {/* INTERNSHIP & WORK EXPERIENCE (Unlimited Dynamic) */}
          <section className="space-y-3">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide border-b-[1.5px] border-black pb-0.5 text-black">
              {t('cvModal.experienceHeading')}
            </h2>
            {activeExperiences.map((exp) => (
              <div key={exp.id} className="cv-avoid-break space-y-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <strong className="font-bold text-black">
                    {exp.company} — {tr(exp.role)}
                  </strong>
                  <span className="italic text-[9.5pt] text-slate-700 shrink-0">{tr(exp.location)}</span>
                </div>
                {(exp.sections || []).map((sec, idx) => (
                  <div key={sec.heading + idx} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="italic text-[10pt] text-slate-900">{tr(sec.heading)}</span>
                      {idx === 0 && (
                        <span className="italic text-[9.5pt] text-slate-700 shrink-0">{tr(exp.period)}</span>
                      )}
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[9.8pt] text-slate-900 text-justify">
                      {(sec.bullets || []).map((b, bIdx) => (
                        <li key={bIdx}>{tr(b)}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </section>

          {/* FEATURED PROJECTS (Unlimited Dynamic) */}
          <section className="space-y-2.5">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide border-b-[1.5px] border-black pb-0.5 text-black">
              {t('cvModal.projectsHeading')}
            </h2>
            {activeProjects.map((proj) => {
              const liveUrl = (proj.liveUrl || '').trim();
              const lowerUrl = liveUrl.toLowerCase();
              const isJournal =
                lowerUrl.includes('ojs.') ||
                lowerUrl.includes('journal') ||
                lowerUrl.includes('article') ||
                lowerUrl.includes('jurnal') ||
                lowerUrl.includes('doi.org') ||
                proj.category === 'iot';

              return (
                <div key={proj.id} className="cv-avoid-break space-y-0.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <strong className="font-bold text-black">{tr(proj.title)}</strong>
                    <span className="italic text-[9.5pt] text-slate-700 shrink-0">{proj.year}</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[9.8pt] text-slate-900 text-justify">
                    <li>{tr(proj.summary)}</li>
                    {proj.tags && proj.tags.length > 0 && (
                      <li>
                        <span className="font-semibold">Stack:</span> {proj.tags.join(', ')}
                      </li>
                    )}
                    {liveUrl && (
                      <li className="break-words">
                        <span className="font-semibold">
                          {isJournal ? t('projects.publicationJournal') : t('projects.liveDemo')}:
                        </span>{' '}
                        {liveUrl}
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}
          </section>

          {/* TECHNICAL SKILLS (Otomatis sinkron dari database Skills) */}
          <section className="cv-avoid-break space-y-1.5">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide border-b-[1.5px] border-black pb-0.5 text-black">
              {t('cvModal.skillsHeading')}
            </h2>
            <table className="w-full text-[9.8pt] border-collapse">
              <tbody>
                {skillRows.map((row) => (
                  <tr key={row.label} className="align-top">
                    <td className="font-bold text-black pr-4 py-0.5 w-[28%]">{row.label}</td>
                    <td className="text-slate-900 py-0.5">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* INTERESTS & FOCUS AREA (Otomatis sinkron dari Profil & Grup Skill) */}
          <section className="cv-avoid-break space-y-1">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide border-b-[1.5px] border-black pb-0.5 text-black">
              {t('cvModal.interestsHeading')}
            </h2>
            <p className="text-[9.8pt] text-slate-900">
              {focusAreas.length > 0
                ? focusAreas.join(' • ')
                : 'Web UI/UX Development • Machine Learning & Data Science • Internet of Things (IoT) • Computer Hardware Technology'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
