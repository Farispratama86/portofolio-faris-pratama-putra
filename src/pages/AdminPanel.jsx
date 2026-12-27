import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Brain,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Crop,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Link2,
  LogIn,
  LogOut,
  Plus,
  Printer,
  Save,
  Server,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import ImageCropperModal from '../components/ImageCropperModal';
import CvModal from '../components/CvModal';
import CertificateModal from '../components/CertificateModal';
import ConfirmActionModal from '../components/ConfirmActionModal';
import SocialPlatformIcon, {
  SOCIAL_PLATFORM_OPTIONS,
  detectPlatformFromUrl,
  getPlatformMeta,
} from '../components/SocialPlatformIcon';
import {
  CERTIFICATES as FALLBACK_CERTIFICATES,
  DEFAULT_SKILLS,
  EXPERIENCE_STATUS_OPTIONS,
  PROFILE,
  getBadgeStyle,
  getCertificateCategoryStyle,
  getCertificateImages,
  getCertificateSharePath,
  getCertificateShareUrl,
  getSkillRatingLabel,
} from '../data/portfolioData';
import {
  createCertificate,
  createExperience,
  createProject,
  createSkill,
  createSocialLink,
  deleteCertificate,
  deleteExperience,
  deleteProject,
  deleteSkill,
  deleteSocialLink,
  fetchCertificates,
  fetchExperiences,
  fetchProfile,
  fetchProjects,
  fetchSkills,
  fetchSocialLinks,
  getApiBaseUrl,
  loginAdmin,
  reorderSocialLinks,
  updateCertificate,
  updateExperience,
  updateProfile,
  updateProject,
  updateSkill,
  updateSocialLink,
  uploadCroppedImage,
  verifyAdminToken,
} from '../services/api';

const TOKEN_KEY = 'faris-admin-jwt';

function isJwtExpired(jwtToken) {
  if (!jwtToken || typeof jwtToken !== 'string') return true;
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (payload?.exp && Date.now() >= payload.exp * 1000) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export default function AdminPanel({ onNavigate }) {
  const [token, setToken] = useState(() => {
    try {
      const saved = localStorage.getItem(TOKEN_KEY) || '';
      if (saved && isJwtExpired(saved)) {
        localStorage.removeItem(TOKEN_KEY);
        return '';
      }
      return saved;
    } catch {
      return '';
    }
  });
  const [email, setEmail] = useState('farispakez1209@gmail.com');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthError, setReauthError] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [skills, setSkills] = useState([]);
  const [socialLinks, setSocialLinks] = useState([]);
  const [toast, setToast] = useState('');
  const [cropperTarget, setCropperTarget] = useState(null); // null | 'project' | 'profile' | 'certificate' | 'certificate-edit'
  const [editingCertImgUid, setEditingCertImgUid] = useState(null);
  const [dragCertImgIdx, setDragCertImgIdx] = useState(null);
  const [certUploadStatus, setCertUploadStatus] = useState('');
  const [cvPreviewOpen, setCvPreviewOpen] = useState(false);
  const [previewCert, setPreviewCert] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);

  const [profileForm, setProfileForm] = useState({
    photoUrl: '',
    photoBlob: null,
    photoMeta: '',
    role: PROFILE.role,
    bio: PROFILE.bio,
    availabilityStatus: PROFILE.availabilityStatus || 'Terbuka untuk Peluang',
    education: PROFILE.educationSummary || 'S1 Teknik Informatika (UDB)',
    profession: PROFILE.currentRole || 'Web UI/UX & IT Developer',
    coreSkills: PROFILE.coreSkills || 'Web UI/UX · Machine Learning · IoT',
    location: PROFILE.cityShort || 'Surakarta, Indonesia',
    email: PROFILE.email || 'farispakez1209@gmail.com',
    whatsapp: PROFILE.whatsappNumber || '6281219534692',
    githubUrl: PROFILE.githubUrl || 'https://github.com/Farispratama86',
    linkedinUrl: '',
    instagramUrl: '',
    tiktokUrl: '',
  });

  const [editingProjectId, setEditingProjectId] = useState(null);
  const [projForm, setProjForm] = useState({
    title: '',
    category: 'web-ml',
    categoryLabel: 'Web UI/UX',
    year: '2026',
    summary: '',
    highlightsText: '',
    tagsText: '',
    liveUrl: '',
    repoUrl: 'https://github.com/Farispratama86',
    featured: false,
    imageUrl: '',
    imageBlob: null,
    imageMeta: '',
  });

  const [editingExpId, setEditingExpId] = useState(null);
  const [expForm, setExpForm] = useState({
    badge: 'Magang · Hybrid',
    role: '',
    company: '',
    period: '',
    location: 'Surakarta, Indonesia',
    sections: [
      { heading: 'Tanggung Jawab Utama', bulletsText: '' },
    ],
  });

  const [editingCertId, setEditingCertId] = useState(null);
  const [certForm, setCertForm] = useState({
    title: '',
    issuer: '',
    category: 'Magang',
    issueDate: '',
    credentialUrl: '',
    experienceId: '',
    description: '',
    images: [], // { uid, url, publicId, label, caption, blob, meta }
  });

  const [editingSkillId, setEditingSkillId] = useState(null);
  const [skillFilterTab, setSkillFilterTab] = useState('all'); // 'all' | 'hard' | 'soft'
  const [skillForm, setSkillForm] = useState({
    name: '',
    category: 'hard', // 'hard' | 'soft'
    groupName: 'Web UI/UX & ML',
    ratePoint: 85,
    sortOrder: 0,
  });

  const [editingSocialId, setEditingSocialId] = useState(null);
  const [socialForm, setSocialForm] = useState({
    platformKey: 'upwork',
    label: 'Upwork',
    handle: '',
    badge: 'Freelance',
    description: 'Profil freelancer, portofolio proyek & kontrak kerja jarak jauh',
    url: '',
    ctaLabel: 'Buka Upwork',
    customIconUrl: '',
    isActive: true,
  });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const handleActionError = (err) => {
    const msg = err?.message || 'Terjadi kesalahan.';
    if (err?.status === 401 || /token.*(tidak valid|kedaluwarsa|diperlukan)/i.test(msg)) {
      setReauthError('Token sesi telah kedaluwarsa atau tidak valid. Login ulang di bawah — isi form Anda tetap aman.');
      setReauthOpen(true);
      notify('Sesi login habis. Masukkan password untuk melanjutkan.');
      return;
    }
    notify(`Error: ${msg}`);
  };

  const handleReauthSubmit = async (e) => {
    e.preventDefault();
    setReauthError('');
    setReauthLoading(true);
    try {
      const res = await loginAdmin(email, reauthPassword);
      setToken(res.token);
      try {
        localStorage.setItem(TOKEN_KEY, res.token);
      } catch {
        // ignore
      }
      setReauthPassword('');
      setReauthOpen(false);
      notify('Token diperbarui! Silakan klik Simpan kembali.');
    } catch (err) {
      setReauthError(err.message || 'Password tidak valid.');
    } finally {
      setReauthLoading(false);
    }
  };

  const loadAll = async () => {
    try {
      const tokenCheck = await verifyAdminToken(token).catch((err) => {
        if (err?.status === 401) return { invalid: true };
        return { invalid: false };
      });
      if (tokenCheck?.invalid) {
        handleLogout();
        setLoginError('Sesi login telah kedaluwarsa atau token tidak valid. Silakan login ulang.');
        return;
      }

      const [p, e, c, s, prof, soc] = await Promise.all([
        fetchProjects(),
        fetchExperiences(),
        fetchCertificates().catch(() => []),
        fetchSkills().catch(() => []),
        fetchProfile().catch(() => ({})),
        fetchSocialLinks().catch(() => []),
      ]);
      setProjects(p);
      setExperiences(e);
      setCertificates(c.length ? c : FALLBACK_CERTIFICATES);
      setSkills(s.length ? s : DEFAULT_SKILLS);
      setSocialLinks(soc);
      if (prof) {
        setProfileForm((prev) => ({
          ...prev,
          photoUrl: prof.photoUrl || '',
          photoMeta: prof.photoUrl ? 'Tersimpan di Cloudinary' : '',
          role: prof.role || PROFILE.role,
          bio: prof.bio || PROFILE.bio,
          availabilityStatus: prof.availabilityStatus || PROFILE.availabilityStatus || 'Terbuka untuk Peluang',
          education: prof.education || PROFILE.educationSummary || 'S1 Teknik Informatika (UDB)',
          profession: prof.profession || prof.currentRole || PROFILE.currentRole || 'Web UI/UX & IT Developer',
          coreSkills: prof.coreSkills || PROFILE.coreSkills || 'Web UI/UX · Machine Learning · IoT',
          location: prof.location || PROFILE.cityShort || 'Surakarta, Indonesia',
          email: prof.email || PROFILE.email || 'farispakez1209@gmail.com',
          whatsapp: prof.whatsapp || PROFILE.whatsappNumber || '6281219534692',
          githubUrl: prof.githubUrl || PROFILE.githubUrl || '',
          linkedinUrl: prof.linkedinUrl || '',
          instagramUrl: prof.instagramUrl || '',
          tiktokUrl: prof.tiktokUrl || '',
        }));
      }
    } catch (err) {
      notify(`Gagal memuat data: ${err.message}`);
    }
  };

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);
    try {
      const res = await loginAdmin(email, password);
      setToken(res.token);
      try {
        localStorage.setItem(TOKEN_KEY, res.token);
      } catch {
        // ignore
      }
      notify('Login JWT berhasil!');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  };

  const executeSaveProfile = async () => {
    setLoading(true);
    try {
      let photoUrl = profileForm.photoUrl;
      let photoPublicId = undefined;

      if (profileForm.photoBlob) {
        const up = await uploadCroppedImage(profileForm.photoBlob, token, 'profile');
        photoUrl = up.url;
        photoPublicId = up.publicId;
      }

      const saved = await updateProfile(
        {
          photoUrl,
          photoPublicId,
          role: profileForm.role,
          bio: profileForm.bio,
          availabilityStatus: profileForm.availabilityStatus,
          education: profileForm.education,
          profession: profileForm.profession,
          coreSkills: profileForm.coreSkills,
          location: profileForm.location,
          email: profileForm.email,
          whatsapp: profileForm.whatsapp,
          githubUrl: profileForm.githubUrl,
          linkedinUrl: profileForm.linkedinUrl,
          instagramUrl: profileForm.instagramUrl,
          tiktokUrl: profileForm.tiktokUrl,
        },
        token
      );

      setProfileForm((prev) => ({
        ...prev,
        photoUrl: saved.photoUrl || prev.photoUrl,
        photoBlob: null,
        photoMeta: saved.photoUrl ? 'Tersimpan di Cloudinary & TiDB' : '',
        availabilityStatus: saved.availabilityStatus || prev.availabilityStatus,
        education: saved.education || prev.education,
        profession: saved.profession || saved.currentRole || prev.profession,
        coreSkills: saved.coreSkills || prev.coreSkills,
        location: saved.location || prev.location,
        email: saved.email || prev.email,
        whatsapp: saved.whatsapp || prev.whatsapp,
      }));
      notify('Profil & foto berhasil disimpan ke Cloudinary dan TiDB Cloud!');
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setPendingAction(null);
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setPendingAction({
      type: 'update',
      entityLabel: 'Profil & Foto',
      itemName: profileForm.role || 'Profil Utama',
      itemSubtitle: profileForm.photoBlob
        ? 'Termasuk unggahan foto profil baru ke Cloudinary'
        : 'Pembaruan bio & tautan media sosial',
      onConfirm: executeSaveProfile,
    });
  };

  const resetProjectForm = () => {
    setEditingProjectId(null);
    setProjForm({
      title: '',
      category: 'web-ml',
      categoryLabel: 'Web & Machine Learning',
      year: '2026',
      summary: '',
      highlightsText: '',
      tagsText: '',
      liveUrl: '',
      repoUrl: 'https://github.com/Farispratama86',
      featured: false,
      imageUrl: '',
      imageBlob: null,
      imageMeta: '',
    });
  };

  const resetExpForm = () => {
    setEditingExpId(null);
    setExpForm({
      badge: 'Magang · Hybrid',
      role: '',
      company: '',
      period: '',
      location: 'Surakarta, Indonesia',
      sections: [
        { heading: 'Tanggung Jawab Utama', bulletsText: '' },
      ],
    });
  };

  const handleAddExpSection = () => {
    setExpForm((prev) => ({
      ...prev,
      sections: [...prev.sections, { heading: '', bulletsText: '' }],
    }));
  };

  const handleRemoveExpSection = (index) => {
    setExpForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index),
    }));
  };

  const handleExpSectionChange = (index, field, value) => {
    setExpForm((prev) => {
      const next = [...prev.sections];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, sections: next };
    });
  };

  const executeSaveProject = async () => {
    setLoading(true);
    try {
      let imageUrl = projForm.imageUrl;
      let imagePublicId = '';

      if (projForm.imageBlob) {
        const up = await uploadCroppedImage(projForm.imageBlob, token, 'project');
        imageUrl = up.url;
        imagePublicId = up.publicId;
      }

      let finalCategoryLabel = projForm.categoryLabel?.trim();
      if (!finalCategoryLabel || (projForm.category === 'iot' && /web|ui\/ux/i.test(finalCategoryLabel))) {
        finalCategoryLabel = projForm.category === 'iot' ? 'IoT & Embedded' : projForm.category === 'desktop' ? 'Desktop App' : 'Web & Machine Learning';
      } else if (projForm.category === 'desktop' && /web|ui\/ux/i.test(finalCategoryLabel)) {
        finalCategoryLabel = 'Desktop App';
      }

      const payload = {
        title: projForm.title,
        category: projForm.category,
        categoryLabel: finalCategoryLabel,
        year: projForm.year,
        summary: projForm.summary,
        highlights: projForm.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean),
        tags: projForm.tagsText.split(',').map((s) => s.trim()).filter(Boolean),
        imageUrl,
        imagePublicId: imagePublicId || undefined,
        liveUrl: projForm.liveUrl,
        repoUrl: projForm.repoUrl,
        featured: projForm.featured,
      };

      if (editingProjectId) {
        const updated = await updateProject(editingProjectId, payload, token);
        setProjects((prev) => prev.map((p) => (p.id === editingProjectId ? updated : p)));
        notify('Proyek diperbarui di TiDB Cloud.');
      } else {
        const created = await createProject(payload, token);
        setProjects((prev) => [created, ...prev]);
        notify('Proyek baru tersimpan ke TiDB Cloud & Cloudinary!');
      }
      resetProjectForm();
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setPendingAction(null);
    }
  };

  const handleSaveProject = (e) => {
    e.preventDefault();
    setPendingAction({
      type: editingProjectId ? 'update' : 'create',
      entityLabel: 'Proyek',
      itemName: projForm.title,
      itemSubtitle: `${projForm.categoryLabel || projForm.category} · ${projForm.year}`,
      onConfirm: executeSaveProject,
    });
  };

  const handleDeleteProject = (project) => {
    setPendingAction({
      type: 'delete',
      entityLabel: 'Proyek',
      itemName: project.title,
      itemSubtitle: `${project.categoryLabel || project.category} · ${project.year}`,
      onConfirm: async () => {
        setLoading(true);
        try {
          await deleteProject(project.id, token);
          setProjects((prev) => prev.filter((p) => p.id !== project.id));
          if (editingProjectId === project.id) resetProjectForm();
          notify('Proyek dihapus.');
        } catch (err) {
          handleActionError(err);
        } finally {
          setLoading(false);
          setPendingAction(null);
        }
      },
    });
  };

  const executeSaveExperience = async () => {
    setLoading(true);
    try {
      const formattedSections = expForm.sections
        .map((s) => ({
          heading: (s.heading || '').trim() || 'Tanggung Jawab Utama',
          bullets: (s.bulletsText || '')
            .split('\n')
            .map((b) => b.trim())
            .filter(Boolean),
        }))
        .filter((s) => s.bullets.length > 0 || s.heading.trim().length > 0);

      const payload = {
        badge: expForm.badge,
        role: expForm.role,
        company: expForm.company,
        period: expForm.period,
        location: expForm.location,
        sections: formattedSections.length > 0 ? formattedSections : [
          { heading: 'Tanggung Jawab Utama', bullets: [] }
        ],
      };

      if (editingExpId) {
        const updated = await updateExperience(editingExpId, payload, token);
        setExperiences((prev) => prev.map((x) => (x.id === editingExpId ? updated : x)));
        notify('Pengalaman & sub-bab berhasil diperbarui.');
      } else {
        const created = await createExperience(payload, token);
        setExperiences((prev) => [created, ...prev]);
        notify('Program magang / pengalaman baru berhasil ditambahkan!');
      }
      resetExpForm();
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setPendingAction(null);
    }
  };

  const handleSaveExperience = (e) => {
    e.preventDefault();
    setPendingAction({
      type: editingExpId ? 'update' : 'create',
      entityLabel: 'Pengalaman Kerja / Magang',
      itemName: `${expForm.role} — ${expForm.company}`,
      itemSubtitle: `${expForm.badge} · ${expForm.period}`,
      onConfirm: executeSaveExperience,
    });
  };

  const handleDeleteExp = (exp) => {
    setPendingAction({
      type: 'delete',
      entityLabel: 'Pengalaman Kerja / Magang',
      itemName: `${exp.role} — ${exp.company}`,
      itemSubtitle: `${exp.badge} · ${exp.period}`,
      onConfirm: async () => {
        setLoading(true);
        try {
          await deleteExperience(exp.id, token);
          setExperiences((prev) => prev.filter((x) => x.id !== exp.id));
          if (editingExpId === exp.id) resetExpForm();
          notify('Pengalaman dihapus.');
        } catch (err) {
          handleActionError(err);
        } finally {
          setLoading(false);
          setPendingAction(null);
        }
      },
    });
  };

  const makeCertImgUid = () => `cert-img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const resetCertForm = () => {
    setEditingCertId(null);
    setEditingCertImgUid(null);
    setDragCertImgIdx(null);
    setCertUploadStatus('');
    setCertForm({
      title: '',
      issuer: '',
      category: 'Magang',
      issueDate: '',
      credentialUrl: '',
      experienceId: '',
      description: '',
      images: [],
    });
  };

  const handleCertMultiFiles = async (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (files.length === 0) return;

    const readAsDataUrl = (file) =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });

    const newItems = [];
    for (const file of files) {
      const dataUrl = await readAsDataUrl(file);
      if (!dataUrl) continue;
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
      const approxKb = Math.max(1, Math.round(file.size / 1024));
      newItems.push({
        uid: makeCertImgUid(),
        url: dataUrl,
        publicId: '',
        label: baseName.slice(0, 60),
        caption: '',
        blob: file,
        meta: `Siap unggah (~${approxKb} KB)`,
      });
    }

    if (newItems.length > 0) {
      setCertForm((prev) => ({
        ...prev,
        images: [...prev.images, ...newItems],
      }));
      notify(`${newItems.length} gambar ditambahkan ke daftar lampiran sertifikat.`);
    }
  };

  const moveCertImage = (fromIdx, toIdx) => {
    setCertForm((prev) => {
      if (toIdx < 0 || toIdx >= prev.images.length || fromIdx === toIdx) return prev;
      const next = [...prev.images];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, images: next };
    });
  };

  const setCertCoverImage = (idx) => {
    if (idx <= 0) return;
    moveCertImage(idx, 0);
    notify('Gambar utama (Cover) diperbarui.');
  };

  const updateCertImageField = (uid, field, value) => {
    setCertForm((prev) => ({
      ...prev,
      images: prev.images.map((item) => (item.uid === uid ? { ...item, [field]: value } : item)),
    }));
  };

  const removeCertImage = (uid) => {
    setCertForm((prev) => ({
      ...prev,
      images: prev.images.filter((item) => item.uid !== uid),
    }));
  };

  const executeSaveCertificate = async () => {
    setLoading(true);
    setCertUploadStatus('');
    try {
      const pendingUploads = certForm.images.filter((img) => Boolean(img.blob)).length;
      let uploadedCount = 0;
      const finalImages = [];

      for (let i = 0; i < certForm.images.length; i += 1) {
        const item = certForm.images[i];
        let url = item.url;
        let publicId = item.publicId || '';

        if (item.blob) {
          uploadedCount += 1;
          setCertUploadStatus(`Mengunggah foto ${uploadedCount}/${pendingUploads}...`);
          const up = await uploadCroppedImage(item.blob, token, 'certificate');
          url = up.url;
          publicId = up.publicId || '';
        }

        if (url) {
          finalImages.push({
            url,
            publicId,
            label: String(item.label || '').trim(),
            caption: String(item.caption || '').trim(),
            order: finalImages.length,
          });
        }
      }

      setCertUploadStatus('Menyimpan ke database...');
      const payload = {
        title: certForm.title,
        issuer: certForm.issuer,
        category: certForm.category,
        issueDate: certForm.issueDate,
        credentialUrl: certForm.credentialUrl,
        experienceId: certForm.experienceId || null,
        description: certForm.description,
        imageUrl: finalImages[0]?.url || '',
        imagePublicId: finalImages[0]?.publicId || '',
        images: finalImages,
      };

      if (editingCertId) {
        const updated = await updateCertificate(editingCertId, payload, token);
        setCertificates((prev) => prev.map((c) => (c.id === editingCertId ? updated : c)));
        notify(`Sertifikat diperbarui (${finalImages.length} lampiran).`);
      } else {
        const created = await createCertificate(payload, token);
        setCertificates((prev) => [created, ...prev]);
        notify(`Sertifikat baru tersimpan (${finalImages.length} lampiran)!`);
      }
      resetCertForm();
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setCertUploadStatus('');
      setPendingAction(null);
    }
  };

  const handleSaveCertificate = (e) => {
    e.preventDefault();
    const imgCount = certForm.images.length;
    setPendingAction({
      type: editingCertId ? 'update' : 'create',
      entityLabel: 'Sertifikat',
      itemName: certForm.title,
      itemSubtitle: `${certForm.issuer} · ${certForm.category}${certForm.issueDate ? ` (${certForm.issueDate})` : ''} · ${imgCount} gambar`,
      onConfirm: executeSaveCertificate,
    });
  };

  const copyCertShareLink = async (cert) => {
    const shareUrl = getCertificateShareUrl(cert);
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        notify(`Salin manual: ${shareUrl}`);
        return;
      }
    }
    notify('Link sertifikat berhasil disalin!');
  };

  const handleDeleteCert = (cert) => {
    setPendingAction({
      type: 'delete',
      entityLabel: 'Sertifikat',
      itemName: cert.title,
      itemSubtitle: `${cert.issuer} · ${cert.category}${cert.issueDate ? ` (${cert.issueDate})` : ''}`,
      onConfirm: async () => {
        setLoading(true);
        try {
          await deleteCertificate(cert.id, token);
          setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
          if (editingCertId === cert.id) resetCertForm();
          notify('Sertifikat dihapus.');
        } catch (err) {
          handleActionError(err);
        } finally {
          setLoading(false);
          setPendingAction(null);
        }
      },
    });
  };

  const resetSkillForm = (preserveGroup = false) => {
    const keep = preserveGroup === true;
    setEditingSkillId(null);
    setSkillForm((prev) => ({
      name: '',
      category: keep ? prev.category : 'hard',
      groupName: keep ? prev.groupName : 'Web UI/UX & ML',
      ratePoint: 85,
      sortOrder: 0,
    }));
  };

  const resolveAdminGroupName = (rawGroup, category) => {
    const cleaned = String(rawGroup || '').trim().replace(/\s+/g, ' ') || 'Umum';
    const match = skills.find(
      (s) =>
        s.category === category &&
        String(s.groupName || '').trim().replace(/\s+/g, ' ').toLowerCase() === cleaned.toLowerCase()
    );
    return match ? String(match.groupName).trim().replace(/\s+/g, ' ') : cleaned;
  };

  const executeSaveSkill = async () => {
    setLoading(true);
    try {
      const normalizedGroup = resolveAdminGroupName(skillForm.groupName, skillForm.category);
      const payload = {
        name: String(skillForm.name || '').trim().replace(/\s+/g, ' '),
        category: skillForm.category,
        groupName: normalizedGroup,
        ratePoint: Number(skillForm.ratePoint) || 85,
        sortOrder: Number(skillForm.sortOrder) || 0,
      };

      if (editingSkillId) {
        const updated = await updateSkill(editingSkillId, payload, token);
        setSkills((prev) => prev.map((s) => (s.id === editingSkillId ? updated : s)));
        notify('Keahlian berhasil diperbarui.');
        resetSkillForm(false);
      } else {
        const created = await createSkill(payload, token);
        setSkills((prev) => [...prev, created]);
        notify(`Keahlian ditambahkan ke kelompok "${created.groupName}"!`);
        resetSkillForm(true);
      }
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setPendingAction(null);
    }
  };

  const handleSaveSkill = (e) => {
    e.preventDefault();
    const canonicalGroup = resolveAdminGroupName(skillForm.groupName, skillForm.category);
    setPendingAction({
      type: editingSkillId ? 'update' : 'create',
      entityLabel: 'Keahlian',
      itemName: String(skillForm.name || '').trim().replace(/\s+/g, ' '),
      itemSubtitle: `${skillForm.category === 'hard' ? 'Hard Skill' : 'Soft Skill'} · ${canonicalGroup} (${skillForm.ratePoint}%)`,
      onConfirm: executeSaveSkill,
    });
  };

  const handleDeleteSkill = (skill) => {
    setPendingAction({
      type: 'delete',
      entityLabel: 'Keahlian',
      itemName: skill.name,
      itemSubtitle: `${skill.category === 'hard' ? 'Hard Skill' : 'Soft Skill'} · ${skill.groupName || 'Umum'} (${skill.ratePoint}%)`,
      onConfirm: async () => {
        setLoading(true);
        try {
          await deleteSkill(skill.id, token);
          setSkills((prev) => prev.filter((s) => s.id !== skill.id));
          if (editingSkillId === skill.id) resetSkillForm();
          notify('Keahlian dihapus.');
        } catch (err) {
          handleActionError(err);
        } finally {
          setLoading(false);
          setPendingAction(null);
        }
      },
    });
  };

  const resetSocialForm = () => {
    setEditingSocialId(null);
    setSocialForm({
      platformKey: 'upwork',
      label: 'Upwork',
      handle: '',
      badge: 'Freelance',
      description: 'Profil freelancer, portofolio proyek & kontrak kerja jarak jauh',
      url: '',
      ctaLabel: 'Buka Upwork',
      customIconUrl: '',
      isActive: true,
    });
  };

  const handleSocialPlatformChange = (nextKey) => {
    const meta = getPlatformMeta(nextKey, '');
    setSocialForm((prev) => ({
      ...prev,
      platformKey: nextKey,
      label: meta.name,
      badge: meta.defaultBadge,
      ctaLabel: meta.defaultCta,
      description: meta.defaultDesc || prev.description,
    }));
  };

  const handleSocialUrlChange = (nextUrl) => {
    const detected = detectPlatformFromUrl(nextUrl);
    setSocialForm((prev) => {
      if (!detected || detected === prev.platformKey) {
        return { ...prev, url: nextUrl };
      }
      const prevMeta = getPlatformMeta(prev.platformKey, prev.url);
      const nextMeta = getPlatformMeta(detected, nextUrl);
      const shouldAutoFill = (val, oldDefault) => !val || !val.trim() || val === oldDefault;
      return {
        ...prev,
        url: nextUrl,
        platformKey: detected,
        label: shouldAutoFill(prev.label, prevMeta.name) ? nextMeta.name : prev.label,
        badge: shouldAutoFill(prev.badge, prevMeta.defaultBadge) ? nextMeta.defaultBadge : prev.badge,
        ctaLabel: shouldAutoFill(prev.ctaLabel, prevMeta.defaultCta) ? nextMeta.defaultCta : prev.ctaLabel,
        description: shouldAutoFill(prev.description, prevMeta.defaultDesc) ? nextMeta.defaultDesc : prev.description,
      };
    });
  };

  const executeSaveSocialLink = async () => {
    setLoading(true);
    try {
      const meta = getPlatformMeta(socialForm.platformKey, socialForm.url);
      const payload = {
        platformKey: socialForm.platformKey || meta.key || 'custom',
        label: String(socialForm.label || '').trim() || meta.name,
        handle: String(socialForm.handle || '').trim(),
        badge: String(socialForm.badge || '').trim(),
        description: String(socialForm.description || '').trim(),
        url: String(socialForm.url || '').trim(),
        ctaLabel: String(socialForm.ctaLabel || '').trim() || meta.defaultCta,
        customIconUrl: String(socialForm.customIconUrl || '').trim(),
        isActive: socialForm.isActive !== false,
      };

      if (editingSocialId) {
        const updated = await updateSocialLink(editingSocialId, payload, token);
        setSocialLinks((prev) => prev.map((x) => (x.id === editingSocialId ? updated : x)));
        notify(`Saluran "${updated.label}" diperbarui!`);
      } else {
        const created = await createSocialLink(payload, token);
        setSocialLinks((prev) => [...prev, created]);
        notify(`Saluran "${created.label}" berhasil ditambahkan!`);
      }
      resetSocialForm();
    } catch (err) {
      handleActionError(err);
    } finally {
      setLoading(false);
      setPendingAction(null);
    }
  };

  const handleSaveSocialLink = (e) => {
    e.preventDefault();
    setPendingAction({
      type: editingSocialId ? 'update' : 'create',
      entityLabel: 'Saluran Media Sosial',
      itemName: socialForm.label || getPlatformMeta(socialForm.platformKey, socialForm.url).name,
      itemSubtitle: `${socialForm.url}${socialForm.isActive ? ' · Aktif' : ' · Tersembunyi'}`,
      onConfirm: executeSaveSocialLink,
    });
  };

  const handleToggleSocialActive = async (item) => {
    try {
      const updated = await updateSocialLink(item.id, { isActive: !item.isActive }, token);
      setSocialLinks((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      notify(updated.isActive ? `"${updated.label}" ditampilkan.` : `"${updated.label}" disembunyikan.`);
    } catch (err) {
      handleActionError(err);
    }
  };

  const handleMoveSocial = async (idx, dir) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= socialLinks.length) return;
    const next = [...socialLinks];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setSocialLinks(next);
    try {
      const persisted = await reorderSocialLinks(next.map((x) => x.id), token);
      if (persisted.length) setSocialLinks(persisted);
      notify('Urutan saluran diperbarui.');
    } catch (err) {
      handleActionError(err);
      loadAll();
    }
  };

  const handleDeleteSocial = (item) => {
    setPendingAction({
      type: 'delete',
      entityLabel: 'Saluran Media Sosial',
      itemName: item.label,
      itemSubtitle: item.url,
      onConfirm: async () => {
        setLoading(true);
        try {
          await deleteSocialLink(item.id, token);
          setSocialLinks((prev) => prev.filter((x) => x.id !== item.id));
          if (editingSocialId === item.id) resetSocialForm();
          notify('Saluran dihapus.');
        } catch (err) {
          handleActionError(err);
        } finally {
          setLoading(false);
          setPendingAction(null);
        }
      },
    });
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#100F0E] text-[#EDE6D6] flex items-center justify-center p-4 relative overflow-hidden">
        {/* Latar belakang halus /images/bg-archive-crt.jpg (opacity 0.10) */}
        <div
          className="absolute inset-0 bg-cover bg-center pointer-events-none select-none"
          style={{ backgroundImage: "url('/images/bg-archive-crt.jpg')", opacity: 0.1 }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 pointer-events-none select-none"
          style={{ background: 'radial-gradient(circle at center, transparent 15%, rgba(16,15,14,0.88) 90%)' }}
          aria-hidden="true"
        />

        <div className="w-full max-w-md bg-[#181615] border border-[#302A26] rounded-xl p-6 sm:p-8 shadow-2xl space-y-6 relative z-10">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#302A26]">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/40 text-[#EF4444] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#EF4444]">
                  GERBANG ARSIPARIS // ADMIN DOSSIER
                </p>
                <h1 className="font-serif-editorial text-2xl sm:text-3xl text-[#EDE6D6] leading-tight mt-0.5">
                  Akses Arsiparis
                </h1>
                <p className="font-mono-code text-[11px] text-[#C2B8A7] mt-0.5">API: {getApiBaseUrl()}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-mono-code text-xs text-[#C2B8A7] hover:text-[#EF4444] inline-flex items-center gap-1 shrink-0 pt-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Web
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1.5">Email Admin</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#100F0E] border border-[#302A26] text-sm text-[#EDE6D6] focus:border-[#DC2626] outline-none"
              />
            </div>
            <div>
              <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1.5">Password Admin</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password admin Anda"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#100F0E] border border-[#302A26] text-sm text-[#EDE6D6] focus:border-[#DC2626] outline-none"
              />
            </div>
            {loginError && (
              <div className="p-3 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/40 text-[#FCA5A5] text-xs font-mono-code">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk ke Dossier (JWT)'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const adminBgImage =
    activeTab === 'profile'
      ? '/images/bg-dossier-hero.jpg'
      : activeTab === 'projects' || activeTab === 'experiences'
      ? '/images/bg-corridor-noir.jpg'
      : '/images/bg-archive-crt.jpg';

  return (
    <div className="min-h-screen bg-[#100F0E] text-[#EDE6D6] relative overflow-x-hidden">
      {/* Latar belakang atmosfer Noir Dossier dari public/images/ sesuai tab aktif */}
      <div className="fixed inset-0 pointer-events-none select-none z-0" aria-hidden="true">
        <div
          className="absolute inset-0 bg-cover bg-center transition-all duration-500"
          style={{
            backgroundImage: `url('${adminBgImage}')`,
            opacity: 0.16,
            filter: 'contrast(1.08) saturate(0.72)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, rgba(16,15,14,0.35) 0%, rgba(16,15,14,0.90) 88%)' }}
        />
        <div className="vhs-scanlines absolute inset-0 opacity-25" />
      </div>

      <header className="sticky top-0 z-30 bg-[#100F0E]/90 backdrop-blur border-b border-[#302A26]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#DC2626] text-white flex items-center justify-center font-mono-code font-extrabold text-sm shrink-0">
              FP
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-serif-editorial text-xl sm:text-2xl text-[#EDE6D6] truncate leading-none">
                  Panel Arsiparis
                </h1>
                <span className="hidden md:inline-block font-mono-code text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-[#DC2626]/15 text-[#EF4444] border border-[#DC2626]/40">
                  ADMIN DOSSIER
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono-code text-[11px] text-[#C2B8A7] mt-0.5">
                <Server className="w-3 h-3 text-emerald-400" />
                <span className="truncate">Terhubung: {getApiBaseUrl()}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCvPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#24201D] border border-[#302A26] hover:border-[#DC2626]/60 text-[#EDE6D6] font-mono-code text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-[#EF4444]" />
              <span className="hidden sm:inline">Cetak CV PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#24201D] border border-[#302A26] text-[#EDE6D6] font-mono-code text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>Lihat Portofolio</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DC2626]/40 text-[#FCA5A5] hover:bg-[#DC2626]/15 font-mono-code text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 relative z-10">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#181615] border border-[#302A26] gap-1 font-mono-code">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'profile' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profil &amp; Foto</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('socials')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'socials' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>Media Sosial ({socialLinks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'projects' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>Proyek ({projects.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('experiences')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'experiences' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Pengalaman &amp; Magang ({experiences.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('certificates')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'certificates' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Sertifikat ({certificates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'skills' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>Keahlian &amp; Rate ({skills.length})</span>
          </button>
        </div>

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">Foto Profil (Rasio 4:3 → Cloudinary)</h2>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#100F0E] border border-dashed border-[#302A26] flex items-center justify-center">
                {profileForm.photoUrl ? (
                  <img src={profileForm.photoUrl} alt="Foto Profil" className="w-full h-full object-cover object-top" />
                ) : (
                  <div className="text-center p-4">
                    <User className="w-10 h-10 text-[#786E60] mx-auto mb-1.5" />
                    <p className="text-xs text-[#938878]">Belum ada foto profil tersimpan</p>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCropperTarget('profile')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#EF4444] border border-[#DC2626]/35 text-xs font-semibold"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>{profileForm.photoUrl ? 'Ganti / Crop Foto Profil' : 'Pilih & Crop Foto Profil'}</span>
                </button>
                {profileForm.photoMeta && <span className="text-[11px] text-emerald-400">{profileForm.photoMeta}</span>}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">Bio &amp; Tautan Media Sosial</h2>
              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Peran / Tagline Hero</label>
                <input
                  type="text"
                  value={profileForm.role}
                  onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>
              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Deskripsi Singkat (Hero)</label>
                <textarea
                  rows="3"
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm resize-none focus:border-[#DC2626] outline-none"
                />
              </div>

              {/* Detail Kartu Identitas */}
              <div className="pt-2 border-t border-[#302A26] space-y-3">
                <p className="font-mono-code text-xs font-bold uppercase tracking-wider text-[#EF4444]">Detail Kartu Identitas</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Status Ketersediaan / Badge Foto</label>
                    <input
                      type="text"
                      value={profileForm.availabilityStatus}
                      onChange={(e) => setProfileForm({ ...profileForm, availabilityStatus: e.target.value })}
                      placeholder="Terbuka untuk Peluang"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Pendidikan</label>
                    <input
                      type="text"
                      value={profileForm.education}
                      onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })}
                      placeholder="S1 Teknik Informatika (UDB)"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Profesi / Peran</label>
                    <input
                      type="text"
                      value={profileForm.profession}
                      onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                      placeholder="Web UI/UX & IT Developer"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Keahlian Utama</label>
                    <input
                      type="text"
                      value={profileForm.coreSkills}
                      onChange={(e) => setProfileForm({ ...profileForm, coreSkills: e.target.value })}
                      placeholder="Web UI/UX · Machine Learning · IoT"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Domisili</label>
                    <input
                      type="text"
                      value={profileForm.location}
                      onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                      placeholder="Surakarta, Indonesia"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tautan Kontak & Media Sosial */}
              <div className="pt-2 border-t border-[#302A26] space-y-3">
                <p className="font-mono-code text-xs font-bold uppercase tracking-wider text-[#EF4444]">Tautan Kontak &amp; Media Sosial</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Email</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      placeholder="farispakez1209@gmail.com"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Nomor WhatsApp</label>
                    <input
                      type="text"
                      value={profileForm.whatsapp}
                      onChange={(e) => setProfileForm({ ...profileForm, whatsapp: e.target.value })}
                      placeholder="6281219534692"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">GitHub URL</label>
                    <input
                      type="url"
                      value={profileForm.githubUrl}
                      onChange={(e) => setProfileForm({ ...profileForm, githubUrl: e.target.value })}
                      placeholder="https://github.com/..."
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">LinkedIn URL</label>
                    <input
                      type="url"
                      value={profileForm.linkedinUrl}
                      onChange={(e) => setProfileForm({ ...profileForm, linkedinUrl: e.target.value })}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Instagram URL</label>
                    <input
                      type="url"
                      value={profileForm.instagramUrl}
                      onChange={(e) => setProfileForm({ ...profileForm, instagramUrl: e.target.value })}
                      placeholder="https://instagram.com/..."
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">TikTok URL</label>
                    <input
                      type="url"
                      value={profileForm.tiktokUrl}
                      onChange={(e) => setProfileForm({ ...profileForm, tiktokUrl: e.target.value })}
                      placeholder="https://tiktok.com/@..."
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Menyimpan...' : 'Simpan Profil & Foto'}</span>
              </button>
            </div>
          </form>
        )}

        {/* PROJECTS TAB */}
        {activeTab === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveProject} className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">{editingProjectId ? 'Edit Proyek' : 'Tambah Proyek Baru'}</h2>
                {editingProjectId && (
                  <button type="button" onClick={resetProjectForm} className="text-xs text-[#C2B8A7] hover:text-[#EF4444]">
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7]">Foto Proyek (Rasio 16:9 → Cloudinary)</label>
                <div className="aspect-video rounded-xl overflow-hidden bg-[#100F0E] border border-dashed border-[#302A26] flex items-center justify-center">
                  {projForm.imageUrl ? (
                    <img src={projForm.imageUrl} alt="Preview crop" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center p-4">
                      <ImageIcon className="w-8 h-8 text-[#786E60] mx-auto mb-1" />
                      <p className="text-xs text-[#938878]">Belum ada foto</p>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCropperTarget('project')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#EF4444] border border-[#DC2626]/35 text-xs font-semibold"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{projForm.imageUrl ? 'Ganti / Crop Foto 16:9' : 'Pilih & Crop Foto 16:9'}</span>
                  </button>
                  {projForm.imageMeta && <span className="text-[11px] text-emerald-400">{projForm.imageMeta}</span>}
                </div>
              </div>

              <input
                type="text"
                required
                value={projForm.title}
                onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                placeholder="Judul Proyek"
                className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono-code text-[11px] font-semibold text-[#C2B8A7] mb-1">Kategori Utama *</label>
                  <select
                    value={projForm.category}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      let newLabel = 'Web & Machine Learning';
                      if (newCat === 'iot') newLabel = 'IoT & Embedded';
                      else if (newCat === 'desktop') newLabel = 'Desktop App';
                      setProjForm((prev) => ({
                        ...prev,
                        category: newCat,
                        categoryLabel:
                          prev.categoryLabel &&
                          !['Web UI/UX', 'Web & ML', 'IoT', 'Desktop', 'Web & Machine Learning', 'IoT & Embedded', 'Desktop App'].includes(prev.categoryLabel)
                            ? prev.categoryLabel
                            : newLabel,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  >
                    <option value="web-ml">Web &amp; ML</option>
                    <option value="iot">IoT &amp; Embedded</option>
                    <option value="desktop">Desktop App</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-code text-[11px] font-semibold text-[#C2B8A7] mb-1">Label Badge Kategori</label>
                  <input
                    type="text"
                    value={projForm.categoryLabel}
                    onChange={(e) => setProjForm({ ...projForm, categoryLabel: e.target.value })}
                    placeholder="Contoh: Web UI/UX · Production"
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[11px] font-semibold text-[#C2B8A7] mb-1">Tahun Proyek</label>
                  <input
                    type="text"
                    value={projForm.year}
                    onChange={(e) => setProjForm({ ...projForm, year: e.target.value })}
                    placeholder="2026"
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  />
                </div>
              </div>

              <textarea
                rows="3"
                required
                value={projForm.summary}
                onChange={(e) => setProjForm({ ...projForm, summary: e.target.value })}
                placeholder="Ringkasan proyek..."
                className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm resize-none"
              />

              <textarea
                rows="2"
                value={projForm.highlightsText}
                onChange={(e) => setProjForm({ ...projForm, highlightsText: e.target.value })}
                placeholder="Poin utama (1 baris = 1 poin)"
                className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm resize-none"
              />

              <input
                type="text"
                value={projForm.tagsText}
                onChange={(e) => setProjForm({ ...projForm, tagsText: e.target.value })}
                placeholder="Tag teknologi (pisahkan koma)"
                className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="url"
                  value={projForm.liveUrl}
                  onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })}
                  placeholder="Live Demo URL (opsional)"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
                />
                <input
                  type="url"
                  value={projForm.repoUrl}
                  onChange={(e) => setProjForm({ ...projForm, repoUrl: e.target.value })}
                  placeholder="GitHub Repo URL"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#D6CEBF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={projForm.featured}
                  onChange={(e) => setProjForm({ ...projForm, featured: e.target.checked })}
                  className="accent-[#DC2626]"
                />
                <span>Jadikan Proyek Unggulan (Featured)</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Menyimpan...' : editingProjectId ? 'Simpan Perubahan' : 'Simpan ke Database'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {projects.map((p) => (
                <article key={p.id} className="bg-[#181615] border border-[#302A26] rounded-2xl p-4 flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-[#100F0E]/90 border border-[#302A26] shrink-0 flex items-center justify-center p-1.5">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.title} className="w-full h-full object-contain rounded-lg" />
                    ) : (
                      <span className="text-[11px] text-[#938878]">Belum ada foto</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#DC2626]/15 text-[#EF4444] border border-[#DC2626]/35">
                            {p.categoryLabel || (p.category === 'iot' ? 'IoT & Embedded' : p.category === 'desktop' ? 'Desktop App' : 'Web & ML')}
                          </span>
                          <span className="text-xs text-[#C2B8A7]">· {p.year}</span>
                        </div>
                        <h3 className="font-bold text-sm sm:text-base">{p.title}</h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProjectId(p.id);
                            setProjForm({
                              title: p.title,
                              category: p.category,
                              categoryLabel: p.categoryLabel,
                              year: p.year,
                              summary: p.summary,
                              highlightsText: (p.highlights || []).join('\n'),
                              tagsText: (p.tags || []).join(', '),
                              liveUrl: p.liveUrl || '',
                              repoUrl: p.repoUrl || '',
                              featured: Boolean(p.featured),
                              imageUrl: p.imageUrl || '',
                              imageBlob: null,
                              imageMeta: p.imageUrl ? 'Foto dari Cloudinary' : '',
                            });
                            setCropperTarget('project');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#DC2626]/15 hover:bg-[#DC2626]/25 border border-[#DC2626]/35 text-[#FCA5A5] text-[11px] font-semibold"
                          title="Upload atau ganti foto proyek ini"
                        >
                          <Crop className="w-3 h-3" />
                          <span>{p.imageUrl ? 'Ganti Foto' : 'Upload Foto'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProjectId(p.id);
                            setProjForm({
                              title: p.title,
                              category: p.category,
                              categoryLabel: p.categoryLabel,
                              year: p.year,
                              summary: p.summary,
                              highlightsText: (p.highlights || []).join('\n'),
                              tagsText: (p.tags || []).join(', '),
                              liveUrl: p.liveUrl || '',
                              repoUrl: p.repoUrl || '',
                              featured: Boolean(p.featured),
                              imageUrl: p.imageUrl || '',
                              imageBlob: null,
                              imageMeta: p.imageUrl ? 'Foto dari Cloudinary' : '',
                            });
                          }}
                          className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#D6CEBF]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p)}
                          className="p-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#C2B8A7] line-clamp-2">{p.summary}</p>
                    {p.liveUrl && (
                      <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline">
                        Live Demo <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* EXPERIENCES TAB */}
        {activeTab === 'experiences' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveExperience} className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">{editingExpId ? 'Edit Pengalaman' : 'Tambah Magang / Pengalaman'}</h2>
                {editingExpId && (
                  <button type="button" onClick={resetExpForm} className="text-xs text-[#C2B8A7] hover:text-[#EF4444]">
                    Batal Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Peran / Posisi *</label>
                <input
                  type="text"
                  required
                  value={expForm.role}
                  onChange={(e) => setExpForm({ ...expForm, role: e.target.value })}
                  placeholder="Contoh: Web UI/UX Developer / Computer Technician"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>

              {/* Status / Kategori Pengalaman (Pilihan Interaktif) */}
              <div className="bg-[#100F0E]/85 border border-[#302A26] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#D6CEBF] flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#EF4444]" />
                    <span>Status &amp; Kategori Aktivitas</span>
                  </label>
                  {/* Live Preview Badge */}
                  {expForm.badge && (
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getBadgeStyle(expForm.badge).chipClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${getBadgeStyle(expForm.badge).dotClass}`} />
                      {expForm.badge}
                    </span>
                  )}
                </div>

                {/* 4 Tombol Cepat Kategori */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpForm({ ...expForm, badge: 'Aktif · On-site' })}
                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border text-left transition-all ${
                      getBadgeStyle(expForm.badge).type === 'aktif'
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-semibold shadow-sm'
                        : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6] hover:bg-[#231F1C]'
                    }`}
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 mr-1.5"></span>
                    Aktif Bekerja
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpForm({ ...expForm, badge: 'Resign (Nonaktif)' })}
                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border text-left transition-all ${
                      getBadgeStyle(expForm.badge).type === 'resign'
                        ? 'bg-[#302A26]/60 border-[#938878]/50 text-[#EDE6D6] font-semibold shadow-sm'
                        : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6] hover:bg-[#231F1C]'
                    }`}
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-[#938878] mr-1.5"></span>
                    Resign
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpForm({ ...expForm, badge: 'Magang · Hybrid' })}
                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border text-left transition-all ${
                      getBadgeStyle(expForm.badge).type === 'magang'
                        ? 'bg-[#DC2626]/20 border-[#DC2626]/50 text-[#FCA5A5] font-semibold shadow-sm'
                        : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6] hover:bg-[#231F1C]'
                    }`}
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-[#EF4444] mr-1.5"></span>
                    Magang
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpForm({ ...expForm, badge: 'Pelatihan Skill' })}
                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border text-left transition-all ${
                      getBadgeStyle(expForm.badge).type === 'pelatihan'
                        ? 'bg-[#DC2626]/20 border-[#DC2626]/50 text-[#FCA5A5] font-semibold shadow-sm'
                        : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6] hover:bg-[#231F1C]'
                    }`}
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1.5"></span>
                    Pelatihan
                  </button>
                </div>

                {/* Dropdown Preset Lengkap */}
                <div className="space-y-1">
                  <label className="block text-[11px] text-[#C2B8A7]">Pilihan Standar (Klik untuk memilih):</label>
                  <select
                    value={
                      EXPERIENCE_STATUS_OPTIONS.flatMap((g) => g.options).includes(expForm.badge)
                        ? expForm.badge
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        setExpForm({ ...expForm, badge: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#1C1917] border border-[#302A26] text-sm text-[#EDE6D6] focus:border-[#DC2626] outline-none"
                  >
                    {EXPERIENCE_STATUS_OPTIONS.map((group) => (
                      <optgroup key={group.category} label={group.groupLabel}>
                        {group.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="__custom__">-- Kustom / Ketik Manual Sendiri --</option>
                  </select>
                </div>

                {/* Input Teks Fleksibel (Bisa disesuaikan untuk apapun itu) */}
                <div className="space-y-1">
                  <label className="block text-[11px] text-[#C2B8A7]">Label Badge (Bisa diedit atau kustom bebas):</label>
                  <input
                    type="text"
                    required
                    value={expForm.badge}
                    onChange={(e) => setExpForm({ ...expForm, badge: e.target.value })}
                    placeholder="Contoh: Aktif · On-site, Magang · Hybrid, Pelatihan Skill AI..."
                    className="w-full px-3 py-2 rounded-xl bg-[#1C1917] border border-[#302A26] text-sm font-medium focus:border-[#DC2626] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Perusahaan / Instansi / Penyelenggara *</label>
                <input
                  type="text"
                  required
                  value={expForm.company}
                  onChange={(e) => setExpForm({ ...expForm, company: e.target.value })}
                  placeholder="Contoh: PT Vinix Seven Aurum / Speed Computer"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Periode *</label>
                  <input
                    type="text"
                    required
                    value={expForm.period}
                    onChange={(e) => setExpForm({ ...expForm, period: e.target.value })}
                    placeholder="Contoh: Juni 2023 – Sekarang"
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Lokasi</label>
                  <input
                    type="text"
                    value={expForm.location}
                    onChange={(e) => setExpForm({ ...expForm, location: e.target.value })}
                    placeholder="Contoh: Surakarta, Indonesia"
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm"
                  />
                </div>
              </div>

              {/* Multi-Section Sub-bab & Poin Tugas (Bisa 1, 2, atau Lebih) */}
              <div className="space-y-3 pt-2 border-t border-[#302A26]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#D6CEBF] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#EF4444]" />
                    <span>Sub-bab Tugas &amp; Capaian ({expForm.sections.length})</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddExpSection}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#EF4444] border border-[#DC2626]/35 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Sub-bab</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {expForm.sections.map((sec, idx) => (
                    <div
                      key={idx}
                      className="bg-[#100F0E]/90 border border-[#302A26] rounded-xl p-3.5 space-y-2.5 relative"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-[#302A26]/70">
                        <span className="text-[11px] font-bold text-[#EF4444] flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-md bg-[#DC2626]/20 text-[#EF4444] flex items-center justify-center text-[10px]">
                            #{idx + 1}
                          </span>
                          Sub-bab {idx + 1}
                        </span>
                        {expForm.sections.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveExpSection(idx)}
                            className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-rose-500/10 transition-colors"
                            title="Hapus sub-bab ini"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#C2B8A7] mb-1">
                          Judul Sub-bab / Capaian *
                        </label>
                        <input
                          type="text"
                          required
                          value={sec.heading}
                          onChange={(e) => handleExpSectionChange(idx, 'heading', e.target.value)}
                          placeholder="Contoh: Pengembangan Web & UI/UX / Troubleshooting & Instalasi"
                          className="w-full px-3 py-2 rounded-xl bg-[#1C1917] border border-[#302A26] text-sm font-medium focus:border-[#DC2626] outline-none text-[#EDE6D6]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#C2B8A7] mb-1">
                          Poin Tugas / Materi * (1 baris = 1 poin)
                        </label>
                        <textarea
                          rows="3"
                          required
                          value={sec.bulletsText}
                          onChange={(e) => handleExpSectionChange(idx, 'bulletsText', e.target.value)}
                          placeholder="Poin tugas (1 baris = 1 poin)"
                          className="w-full px-3 py-2 rounded-xl bg-[#1C1917] border border-[#302A26] text-sm text-[#EDE6D6] resize-none focus:border-[#DC2626] outline-none leading-relaxed"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddExpSection}
                  className="w-full py-2.5 rounded-xl border border-dashed border-[#302A26] hover:border-[#DC2626]/60 text-xs font-semibold text-[#D6CEBF] hover:text-[#EF4444] hover:bg-[#DC2626]/5 transition-all flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Tambah Sub-bab / Bagian Tugas Lainnya</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{loading ? 'Menyimpan...' : editingExpId ? 'Simpan Perubahan' : 'Tambahkan Pengalaman'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {experiences.map((exp) => {
                const bStyle = getBadgeStyle(exp.badge);
                return (
                  <article key={exp.id} className="bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full mb-1 ${bStyle.chipClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${bStyle.dotClass}`} />
                          {exp.badge}
                        </span>
                        <h3 className="font-bold text-base">{exp.role}</h3>
                        <p className="text-sm text-[#EF4444]">{exp.company}</p>
                        <p className="text-xs text-[#C2B8A7]">{exp.period} · {exp.location}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const expSections = Array.isArray(exp.sections) && exp.sections.length > 0
                              ? exp.sections.map((s) => ({
                                  heading: s.heading || '',
                                  bulletsText: Array.isArray(s.bullets) ? s.bullets.join('\n') : '',
                                }))
                              : [{ heading: 'Tanggung Jawab Utama', bulletsText: '' }];

                            setEditingExpId(exp.id);
                            setExpForm({
                              badge: exp.badge || 'Aktif · On-site',
                              role: exp.role || '',
                              company: exp.company || '',
                              period: exp.period || '',
                              location: exp.location || '',
                              sections: expSections,
                            });
                          }}
                          className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#D6CEBF]"
                          title="Edit Pengalaman & Sub-bab"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExp(exp)}
                          className="p-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                          title="Hapus Pengalaman"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Preview Sub-bab di Card Admin */}
                    <div className="pt-2 border-t border-[#302A26] space-y-2">
                      {(exp.sections || []).map((sec, sIdx) => (
                        <div key={sIdx} className="bg-[#100F0E]/80 rounded-xl p-3 border border-[#302A26]/70 text-xs space-y-1.5">
                          <div className="flex items-center justify-between text-[#EF4444] font-semibold">
                            <span className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                              {sec.heading || `Sub-bab #${sIdx + 1}`}
                            </span>
                            <span className="text-[10px] text-[#C2B8A7] font-normal px-2 py-0.5 rounded bg-[#1C1917] border border-[#302A26]">
                              {(sec.bullets || []).length} poin
                            </span>
                          </div>
                          <ul className="list-disc list-inside text-[#C2B8A7] space-y-0.5 text-[11px] leading-relaxed">
                            {(sec.bullets || []).map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* CERTIFICATES TAB */}
        {activeTab === 'certificates' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveCertificate} className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">{editingCertId ? 'Edit Sertifikat' : 'Tambah Sertifikat Baru'}</h2>
                {editingCertId && (
                  <button type="button" onClick={resetCertForm} className="text-xs text-[#C2B8A7] hover:text-[#EF4444]">
                    Batal Edit
                  </button>
                )}
              </div>

              {/* Multi-Foto / Galeri Scan Sertifikat */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7]">
                    Foto / Lampiran Sertifikat (Cloudinary)
                  </label>
                  <span className="font-mono-code text-[11px] text-amber-300">
                    {certForm.images.length} gambar
                  </span>
                </div>

                {/* Preview Cover Utama */}
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#100F0E] border border-dashed border-[#302A26] flex items-center justify-center relative p-1.5">
                  {certForm.images[0]?.url ? (
                    <>
                      <img
                        src={certForm.images[0].url}
                        alt="Cover Sertifikat"
                        className="w-full h-full object-contain rounded-lg"
                      />
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DC2626] text-white font-mono-code text-[10px] font-bold">
                        <Star className="w-2.5 h-2.5 fill-current" />
                        COVER
                      </span>
                      {certForm.images.length > 1 && (
                        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/80 text-[#EDE6D6] border border-white/15 font-mono-code text-[10px] font-bold">
                          <Layers className="w-3 h-3 text-amber-400" />
                          {certForm.images.length} lampiran
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="text-center p-4">
                      <Award className="w-8 h-8 text-amber-500/50 mx-auto mb-1" />
                      <p className="text-xs text-[#938878]">Belum ada foto sertifikat</p>
                      <p className="text-[11px] text-[#6B6257] mt-0.5">
                        Bisa unggah 1 atau beberapa halaman sekaligus (mis. sertifikat + Skill Report).
                      </p>
                    </div>
                  )}
                </div>

                {/* Tombol Multi-Upload & Tambah via Crop */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626]/15 hover:bg-[#DC2626]/25 text-[#FCA5A5] border border-[#DC2626]/40 text-xs font-semibold transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Multi-Upload Sekaligus</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleCertMultiFiles}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCertImgUid(null);
                      setCropperTarget('certificate');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>Tambah &amp; Crop</span>
                  </button>
                </div>

                {/* Daftar Thumbnail Galeri dengan Reorder, Cover, Label & Hapus */}
                {certForm.images.length > 0 && (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {certForm.images.map((item, idx) => {
                      const isCover = idx === 0;
                      return (
                        <div
                          key={item.uid}
                          draggable
                          onDragStart={() => setDragCertImgIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (dragCertImgIdx !== null && dragCertImgIdx !== idx) {
                              moveCertImage(dragCertImgIdx, idx);
                            }
                            setDragCertImgIdx(null);
                          }}
                          onDragEnd={() => setDragCertImgIdx(null)}
                          className={`rounded-xl border p-2.5 bg-[#100F0E] flex gap-2.5 items-start transition-colors ${
                            isCover
                              ? 'border-[#DC2626]/60'
                              : dragCertImgIdx === idx
                              ? 'border-amber-400/70 opacity-70'
                              : 'border-[#302A26] hover:border-[#4A413B]'
                          }`}
                        >
                          <div className="flex flex-col items-center justify-center text-[#6B6257] pt-1 cursor-grab shrink-0" title="Geser untuk mengubah urutan">
                            <GripVertical className="w-3.5 h-3.5" />
                            <span className="font-mono-code text-[10px] font-bold text-[#C2B8A7]">
                              #{idx + 1}
                            </span>
                          </div>

                          <div className="w-16 h-11 rounded-lg overflow-hidden bg-[#181615] border border-[#302A26] shrink-0 relative flex items-center justify-center">
                            <img
                              src={item.url}
                              alt={item.label || `Halaman ${idx + 1}`}
                              className="w-full h-full object-contain"
                            />
                            {isCover && (
                              <span className="absolute bottom-0 inset-x-0 text-center bg-[#DC2626]/90 text-white font-mono-code text-[8px] font-bold leading-tight py-0.5">
                                COVER
                              </span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <input
                              type="text"
                              value={item.label || ''}
                              onChange={(e) => updateCertImageField(item.uid, 'label', e.target.value)}
                              placeholder="Label (mis. Sertifikat, Skill Report SQL)"
                              className="w-full px-2.5 py-1 rounded-lg bg-[#181615] border border-[#302A26] text-xs text-[#EDE6D6] placeholder:text-[#6B6257] focus:border-[#DC2626] outline-none"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="text-[10px] font-mono-code text-emerald-400/90 truncate max-w-[140px]">
                                {item.blob ? item.meta || 'Siap unggah' : 'Tersimpan di Cloudinary'}
                              </span>
                              <div className="flex items-center gap-1">
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={() => setCertCoverImage(idx)}
                                    title="Jadikan Cover Utama"
                                    className="px-1.5 py-1 rounded border border-amber-500/30 hover:bg-amber-500/15 text-amber-300 text-[10px] font-mono-code inline-flex items-center gap-0.5"
                                  >
                                    <Star className="w-2.5 h-2.5" />
                                    Cover
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveCertImage(idx, idx - 1)}
                                  title="Geser Naik"
                                  className="p-1 rounded border border-[#302A26] hover:border-[#DC2626] text-[#C2B8A7] disabled:opacity-30"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === certForm.images.length - 1}
                                  onClick={() => moveCertImage(idx, idx + 1)}
                                  title="Geser Turun"
                                  className="p-1 rounded border border-[#302A26] hover:border-[#DC2626] text-[#C2B8A7] disabled:opacity-30"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCertImgUid(item.uid);
                                    setCropperTarget('certificate-edit');
                                  }}
                                  title="Crop Ulang Gambar Ini"
                                  className="p-1 rounded border border-[#302A26] hover:border-amber-400 text-amber-300"
                                >
                                  <Crop className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeCertImage(item.uid)}
                                  title="Hapus Gambar Ini"
                                  className="p-1 rounded border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Judul Sertifikat *</label>
                <input
                  type="text"
                  required
                  value={certForm.title}
                  onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                  placeholder="Contoh: Sertifikat Magang Web UI/UX Developer"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Penerbit / Instansi / Penyelenggara *</label>
                <input
                  type="text"
                  required
                  value={certForm.issuer}
                  onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                  placeholder="Contoh: PT Vinix Seven Aurum (VINIX7)"
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Kategori Sertifikat</label>
                  <select
                    value={certForm.category}
                    onChange={(e) => setCertForm({ ...certForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  >
                    <option value="Magang">Magang (Internship)</option>
                    <option value="Seminar / Webinar">Seminar / Webinar</option>
                    <option value="Webinar">Webinar</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Pelatihan Skill">Pelatihan Skill</option>
                    <option value="Bootcamp">Bootcamp</option>
                    <option value="Workshop & Kursus">Workshop &amp; Kursus</option>
                    <option value="Sertifikasi Profesi">Sertifikasi Profesi</option>
                    <option value="Kerja / Teknis">Kerja / Teknis</option>
                    <option value="Penghargaan">Penghargaan / Lomba</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Bulan &amp; Tahun Terbit</label>
                  <input
                    type="text"
                    value={certForm.issueDate}
                    onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })}
                    placeholder="Contoh: November 2026"
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  />
                </div>
              </div>

              {/* Hubungkan ke Pengalaman Kerja / Magang */}
              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                  Hubungkan ke Pengalaman Kerja / Magang (Opsional)
                </label>
                <select
                  value={certForm.experienceId}
                  onChange={(e) => setCertForm({ ...certForm, experienceId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                >
                  <option value="">-- Tidak dihubungkan ke pengalaman spesifik --</option>
                  {experiences.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {exp.company} — {exp.role} ({exp.period})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#938878] mt-1">
                  Jika dihubungkan, tombol "Lihat Sertifikat" otomatis muncul di kartu Rekam Jejak pengalaman tersebut.
                </p>
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">URL Verifikasi Kredensial (Opsional)</label>
                <input
                  type="url"
                  value={certForm.credentialUrl}
                  onChange={(e) => setCertForm({ ...certForm, credentialUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>

              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Deskripsi / Catatan Capaian (Opsional)</label>
                <textarea
                  rows="3"
                  value={certForm.description}
                  onChange={(e) => setCertForm({ ...certForm, description: e.target.value })}
                  placeholder="Penjelasan singkat capaian sertifikat ini..."
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm resize-none focus:border-[#DC2626] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>
                  {loading
                    ? certUploadStatus || 'Menyimpan...'
                    : editingCertId
                    ? 'Simpan Perubahan'
                    : 'Tambahkan Sertifikat'}
                </span>
              </button>
            </form>

            {/* List Sertifikat */}
            <div className="lg:col-span-7 space-y-4">
              {certificates.map((cert) => {
                const linkedExp = experiences.find((x) => String(x.id) === String(cert.experienceId) || x.id === cert.experienceId);
                const certImages = getCertificateImages(cert);
                const coverUrl = certImages[0]?.url || cert.imageUrl || '';
                return (
                  <article key={cert.id} className="bg-[#181615] border border-[#302A26] rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-full sm:w-40 aspect-[16/10] rounded-xl overflow-hidden bg-[#100F0E]/90 border border-[#302A26] shrink-0 flex items-center justify-center p-1.5 relative">
                      {coverUrl ? (
                        <img src={coverUrl} alt={cert.title} className="w-full h-full object-contain rounded-lg" />
                      ) : (
                        <div className="text-center p-2">
                          <Award className="w-6 h-6 text-amber-500/50 mx-auto mb-1" />
                          <span className="text-[10px] text-[#938878] block">Preview Mockup</span>
                        </div>
                      )}
                      {certImages.length > 1 && (
                        <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/85 text-[#EDE6D6] border border-white/15 font-mono-code text-[9px] font-bold">
                          <Layers className="w-2.5 h-2.5 text-amber-400" />
                          {certImages.length}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${getCertificateCategoryStyle(cert.category).badgeClass}`}>
                              {cert.category}
                            </span>
                            {linkedExp && (
                              <span className="text-[10px] text-[#EF4444] bg-[#DC2626]/10 border border-[#DC2626]/30 px-2 py-0.5 rounded-full font-mono-code">
                                Terkait: {linkedExp.company}
                              </span>
                            )}
                          </div>
                          <h3 className="font-bold text-base">{cert.title}</h3>
                          <p className="text-xs text-[#EF4444]">{cert.issuer}</p>
                          <p className="text-[11px] text-[#C2B8A7]">{cert.issueDate}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyCertShareLink(cert)}
                            className="p-1.5 rounded-lg border border-[#302A26] hover:border-emerald-400 text-emerald-400"
                            title={`Salin Link Langsung (${getCertificateSharePath(cert)})`}
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewCert(cert)}
                            className="p-1.5 rounded-lg border border-[#302A26] hover:border-amber-400 text-amber-300"
                            title="Pratinjau Sertifikat"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCertId(cert.id);
                              setEditingCertImgUid(null);
                              const loadedImgs = getCertificateImages(cert).map((img, idx) => ({
                                uid: `existing-${cert.id}-${idx}-${Date.now()}`,
                                url: img.url,
                                publicId: img.publicId || '',
                                label: img.label || '',
                                caption: img.caption || '',
                                blob: null,
                                meta: 'Tersimpan di Cloudinary',
                              }));
                              setCertForm({
                                title: cert.title,
                                issuer: cert.issuer,
                                category: cert.category || 'Magang',
                                issueDate: cert.issueDate || '',
                                credentialUrl: cert.credentialUrl || '',
                                experienceId: cert.experienceId || '',
                                description: cert.description || '',
                                images: loadedImgs,
                              });
                            }}
                            className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#D6CEBF]"
                            title="Edit Sertifikat"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCert(cert)}
                            className="p-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                            title="Hapus Sertifikat"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {cert.description && (
                        <p className="text-xs text-[#C2B8A7] line-clamp-2">{cert.description}</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* SKILLS TAB */}
        {activeTab === 'skills' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveSkill} className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">{editingSkillId ? 'Edit Keahlian' : 'Tambah Keahlian Baru'}</h2>
                {editingSkillId && (
                  <button type="button" onClick={() => resetSkillForm(false)} className="text-xs text-[#C2B8A7] hover:text-[#EF4444]">
                    Batal Edit
                  </button>
                )}
              </div>

              {/* Tipe: Hard Skill vs Soft Skill */}
              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1.5">Kategori Utama *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSkillForm({
                        ...skillForm,
                        category: 'hard',
                        groupName: skillForm.category === 'soft' ? 'Web UI/UX & ML' : skillForm.groupName,
                      });
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      skillForm.category === 'hard'
                        ? 'bg-[#DC2626]/20 border-[#DC2626]/60 text-[#FCA5A5] shadow-sm'
                        : 'bg-[#100F0E] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6]'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Hard Skill (Teknis)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSkillForm({
                        ...skillForm,
                        category: 'soft',
                        groupName: skillForm.category === 'hard' ? 'Problem Solving & Analisis' : skillForm.groupName,
                      });
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      skillForm.category === 'soft'
                        ? 'bg-[#DC2626]/20 border-[#DC2626]/60 text-[#FCA5A5] shadow-sm'
                        : 'bg-[#100F0E] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6]'
                    }`}
                  >
                    <Brain className="w-3.5 h-3.5" />
                    <span>Soft Skill (Interpersonal)</span>
                  </button>
                </div>
              </div>

              {/* Grup / Kelompok Keahlian */}
              <div className="space-y-1.5">
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7]">Grup / Kelompok Keahlian *</label>
                <input
                  type="text"
                  required
                  list="skill-group-suggestions"
                  value={skillForm.groupName}
                  onChange={(e) => setSkillForm({ ...skillForm, groupName: e.target.value })}
                  onBlur={(e) =>
                    setSkillForm((prev) => ({
                      ...prev,
                      groupName: resolveAdminGroupName(e.target.value, prev.category),
                    }))
                  }
                  placeholder="Pilih grup yang ada di bawah atau ketik grup baru..."
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
                {(() => {
                  const defaults =
                    skillForm.category === 'hard'
                      ? ['Web UI/UX & ML', 'Programming Languages', 'IoT & Embedded', 'Database, Cloud & IT']
                      : ['Problem Solving & Analisis', 'Komunikasi & Tim', 'Manajemen & Kerja Profesional'];

                  const dbGroups = skills
                    .filter((s) => s.category === skillForm.category && s.groupName)
                    .map((s) => String(s.groupName).trim().replace(/\s+/g, ' '));

                  const seen = new Set();
                  const mergedGroups = [];
                  [...dbGroups, ...defaults].forEach((g) => {
                    const key = g.toLowerCase();
                    if (g && !seen.has(key)) {
                      seen.add(key);
                      mergedGroups.push(g);
                    }
                  });

                  const currentNorm = String(skillForm.groupName || '').trim().replace(/\s+/g, ' ').toLowerCase();

                  return (
                    <>
                      <datalist id="skill-group-suggestions">
                        {mergedGroups.map((grp) => (
                          <option key={grp} value={grp} />
                        ))}
                      </datalist>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[11px] text-[#938878] block w-full">
                          Pilihan Cepat Grup (Klik untuk menyamakan kelompok):
                        </span>
                        {mergedGroups.map((grp) => {
                          const isSelected = currentNorm === grp.toLowerCase();
                          return (
                            <button
                              key={grp}
                              type="button"
                              onClick={() => setSkillForm({ ...skillForm, groupName: grp })}
                              className={`text-[11px] px-2 py-0.5 rounded-lg border transition-all ${
                                isSelected
                                  ? 'bg-[#DC2626]/20 border-[#DC2626]/50 text-[#FCA5A5]'
                                  : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6]'
                              }`}
                            >
                              {grp}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Nama Keahlian */}
              <div>
                <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">Nama Keahlian / Kemampuan *</label>
                <input
                  type="text"
                  required
                  value={skillForm.name}
                  onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                  placeholder="Contoh: Python, Web UI/UX, Troubleshooting..."
                  className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                />
              </div>

              {/* Tingkat Kemahiran / Rate Point (1 - 100%) */}
              <div className="p-4 rounded-xl bg-[#100F0E] border border-[#302A26] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-mono-code text-xs font-semibold text-[#C2B8A7] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#EF4444]" />
                    <span>Rate Point Kemampuan (1 - 100%)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className={`font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded border ${getSkillRatingLabel(skillForm.ratePoint).badgeClass}`}>
                      {getSkillRatingLabel(skillForm.ratePoint).label.split('/')[0].trim()}
                    </span>
                    <span className="font-mono-code text-sm font-extrabold text-[#EF4444] min-w-[40px] text-right">
                      {skillForm.ratePoint}%
                    </span>
                  </div>
                </div>

                {/* Preset cepat + slider + input angka */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'Intermediate', val: 70 },
                    { label: 'Proficient', val: 80 },
                    { label: 'Advanced', val: 88 },
                    { label: 'Expert', val: 95 },
                  ].map((tier) => {
                    const currentTier = getSkillRatingLabel(skillForm.ratePoint).label.split('/')[0].trim();
                    const active = currentTier === tier.label;
                    return (
                      <button
                        key={tier.label}
                        type="button"
                        onClick={() => setSkillForm({ ...skillForm, ratePoint: tier.val })}
                        className={`py-1.5 px-2 rounded-lg font-mono-code text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-[#DC2626] text-white border-[#DC2626]'
                            : 'bg-[#1C1917] border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6]'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={skillForm.ratePoint}
                    onChange={(e) => setSkillForm({ ...skillForm, ratePoint: Number(e.target.value) })}
                    className="w-full h-2 bg-[#231F1C] rounded-lg appearance-none cursor-pointer accent-[#DC2626]"
                  />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={skillForm.ratePoint}
                    onChange={(e) => setSkillForm({ ...skillForm, ratePoint: Math.min(100, Math.max(1, Number(e.target.value))) })}
                    className="w-16 px-2 py-1 rounded-lg bg-[#1C1917] border border-[#302A26] font-mono-code text-sm font-bold text-center text-[#EDE6D6] focus:border-[#DC2626] outline-none"
                  />
                </div>

                {/* Live Preview Bar */}
                <div className="space-y-1">
                  <div className="w-full bg-[#1C1917] rounded-sm h-2 overflow-hidden border border-[#302A26]">
                    <div
                      className="h-full bg-[#DC2626] transition-all duration-300"
                      style={{ width: `${skillForm.ratePoint}%` }}
                    />
                  </div>
                  <div className="flex justify-between font-mono-code text-[10px] text-[#938878]">
                    <span>Pemula (60%)</span>
                    <span>Menengah (75%)</span>
                    <span>Mahir (85%)</span>
                    <span>Expert (95%+)</span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Menyimpan...' : editingSkillId ? 'Simpan Perubahan' : 'Tambahkan Keahlian'}</span>
              </button>
            </form>

            {/* List Keahlian */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-[#181615] border border-[#302A26]">
                <div className="inline-flex gap-1 p-1 bg-[#100F0E] rounded-xl border border-[#302A26]">
                  <button
                    type="button"
                    onClick={() => setSkillFilterTab('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      skillFilterTab === 'all' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
                    }`}
                  >
                    Semua ({skills.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkillFilterTab('hard')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      skillFilterTab === 'hard' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
                    }`}
                  >
                    Hard Skills ({skills.filter((s) => s.category === 'hard').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkillFilterTab('soft')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      skillFilterTab === 'soft' ? 'bg-[#DC2626] text-white' : 'text-[#C2B8A7] hover:text-[#EDE6D6]'
                    }`}
                  >
                    Soft Skills ({skills.filter((s) => s.category === 'soft').length})
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {skills
                  .filter((s) => skillFilterTab === 'all' || s.category === skillFilterTab)
                  .map((skill) => {
                    const ratingInfo = getSkillRatingLabel(skill.ratePoint);
                    return (
                      <article key={skill.id} className="bg-[#181615] border border-[#302A26] rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                skill.category === 'hard'
                                  ? 'bg-[#DC2626]/15 text-[#EF4444] border-[#DC2626]/35'
                                  : 'bg-[#DC2626]/15 text-[#FCA5A5] border-[#DC2626]/35'
                              }`}>
                                {skill.category === 'hard' ? 'Hard Skill' : 'Soft Skill'}
                              </span>
                              <span className="text-[11px] text-[#C2B8A7] bg-[#1C1917] border border-[#302A26] px-2 py-0.5 rounded-full">
                                {skill.groupName}
                              </span>
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${ratingInfo.badgeClass}`}>
                                {ratingInfo.label.split('/')[0].trim()}
                              </span>
                            </div>
                            <h3 className="font-bold text-sm sm:text-base text-[#EDE6D6]">{skill.name}</h3>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSkillId(skill.id);
                                setSkillForm({
                                  name: skill.name,
                                  category: skill.category || 'hard',
                                  groupName: skill.groupName || 'Umum',
                                  ratePoint: Number(skill.ratePoint) || 85,
                                  sortOrder: Number(skill.sortOrder) || 0,
                                });
                              }}
                              className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#D6CEBF]"
                              title="Edit Keahlian"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSkill(skill)}
                              className="p-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                              title="Hapus Keahlian"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Rate Point Bar */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-xs font-mono-code">
                            <span className="text-[#C2B8A7] text-[11px]">Tingkat Penguasaan</span>
                            <span className="font-extrabold text-[#EF4444] text-xs">{skill.ratePoint}%</span>
                          </div>
                          <div className="w-full bg-[#100F0E] rounded-sm h-2 overflow-hidden border border-[#302A26]">
                            <div
                              className="h-full bg-[#DC2626]"
                              style={{ width: `${skill.ratePoint}%` }}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* SOCIAL LINKS TAB */}
        {activeTab === 'socials' && (() => {
          const previewMeta = getPlatformMeta(socialForm.platformKey, socialForm.url);
          const detectedKey = detectPlatformFromUrl(socialForm.url);
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleSaveSocialLink} className="lg:col-span-5 bg-[#181615] border border-[#302A26] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif-editorial text-xl text-[#EDE6D6]">
                    {editingSocialId ? 'Edit Saluran Media Sosial' : 'Tambah Saluran Baru'}
                  </h2>
                  {editingSocialId && (
                    <button type="button" onClick={resetSocialForm} className="text-xs text-[#C2B8A7] hover:text-[#EF4444]">
                      Batal Edit
                    </button>
                  )}
                </div>

                {/* Live Preview Logo Otomatis */}
                <div className="rounded-xl bg-[#100F0E] border border-[#302A26] p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${previewMeta.toneClass}`}>
                      <SocialPlatformIcon
                        platformKey={socialForm.platformKey}
                        url={socialForm.url}
                        customIconUrl={socialForm.customIconUrl}
                        className="w-5 h-5"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#EDE6D6] truncate">
                        {socialForm.label || previewMeta.name}
                      </p>
                      <p className="text-[11px] font-mono-code text-[#C2B8A7] truncate">
                        {socialForm.handle || (detectedKey ? `Terdeteksi otomatis: ${previewMeta.name}` : previewMeta.defaultCta)}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-code px-2 py-0.5 rounded-full bg-[#1C1917] border border-[#302A26] text-amber-300 shrink-0">
                    {socialForm.badge || previewMeta.defaultBadge}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      Platform (Auto-Icon) *
                    </label>
                    <select
                      value={socialForm.platformKey}
                      onChange={(e) => handleSocialPlatformChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    >
                      {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      Nama Tampil (Label) *
                    </label>
                    <input
                      type="text"
                      required
                      value={socialForm.label}
                      onChange={(e) => setSocialForm({ ...socialForm, label: e.target.value })}
                      placeholder="Contoh: Upwork"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                    URL Tujuan / Kontak *
                  </label>
                  <input
                    type="text"
                    required
                    value={socialForm.url}
                    onChange={(e) => handleSocialUrlChange(e.target.value)}
                    placeholder={previewMeta.urlPlaceholder}
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                  />
                  <p className="text-[11px] text-[#938878] mt-1">
                    Tempel URL (mis. <code className="text-[#C2B8A7]">upwork.com</code>, <code className="text-[#C2B8A7]">fiverr.com</code>, <code className="text-[#C2B8A7]">linkedin.com</code>) dan logo + saran tombol akan terdeteksi otomatis.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      Handle / Username / Nomor
                    </label>
                    <input
                      type="text"
                      value={socialForm.handle}
                      onChange={(e) => setSocialForm({ ...socialForm, handle: e.target.value })}
                      placeholder="Contoh: Faris Pratama P."
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      Badge Kanan Atas
                    </label>
                    <input
                      type="text"
                      value={socialForm.badge}
                      onChange={(e) => setSocialForm({ ...socialForm, badge: e.target.value })}
                      placeholder="Contoh: Freelance"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      Teks Tombol Aksi (CTA)
                    </label>
                    <input
                      type="text"
                      value={socialForm.ctaLabel}
                      onChange={(e) => setSocialForm({ ...socialForm, ctaLabel: e.target.value })}
                      placeholder="Contoh: Buka Upwork"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                      URL Ikon Kustom (Opsional)
                    </label>
                    <input
                      type="url"
                      value={socialForm.customIconUrl}
                      onChange={(e) => setSocialForm({ ...socialForm, customIconUrl: e.target.value })}
                      placeholder="https://... (kosongkan untuk auto-icon)"
                      className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm focus:border-[#DC2626] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono-code text-xs font-semibold text-[#C2B8A7] mb-1">
                    Deskripsi Singkat
                  </label>
                  <textarea
                    rows="2"
                    value={socialForm.description}
                    onChange={(e) => setSocialForm({ ...socialForm, description: e.target.value })}
                    placeholder="Deskripsi singkat tentang saluran ini..."
                    className="w-full px-3 py-2 rounded-xl bg-[#100F0E] border border-[#302A26] text-sm resize-none focus:border-[#DC2626] outline-none"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-mono-code text-[#EDE6D6] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={socialForm.isActive}
                    onChange={(e) => setSocialForm({ ...socialForm, isActive: e.target.checked })}
                    className="w-4 h-4 accent-[#DC2626] rounded"
                  />
                  <span>Tampilkan saluran ini di modal publik &quot;Media Sosial&quot;</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{loading ? 'Menyimpan...' : editingSocialId ? 'Simpan Perubahan' : 'Tambahkan Saluran'}</span>
                </button>
              </form>

              {/* Daftar Saluran Media Sosial */}
              <div className="lg:col-span-7 space-y-3">
                {socialLinks.length === 0 && (
                  <div className="bg-[#181615] border border-dashed border-[#302A26] rounded-2xl p-8 text-center text-sm text-[#938878]">
                    Belum ada saluran tersimpan.
                  </div>
                )}
                {socialLinks.map((item, idx) => {
                  const meta = getPlatformMeta(item.platformKey, item.url);
                  return (
                    <article
                      key={item.id}
                      className={`bg-[#181615] border rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-start justify-between transition-opacity ${
                        item.isActive ? 'border-[#302A26]' : 'border-[#302A26]/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.toneClass}`}>
                          <SocialPlatformIcon
                            platformKey={item.platformKey}
                            url={item.url}
                            customIconUrl={item.customIconUrl}
                            className="w-5 h-5"
                          />
                        </div>
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-bold text-sm sm:text-base text-[#EDE6D6]">{item.label}</h3>
                            {item.badge && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#100F0E] border border-[#302A26] text-[#C2B8A7]">
                                {item.badge}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-mono-code px-2 py-0.5 rounded-full border ${
                                item.isActive
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : 'bg-[#302A26]/50 text-[#938878] border-[#302A26]'
                              }`}
                            >
                              {item.isActive ? 'Aktif' : 'Disembunyikan'}
                            </span>
                          </div>
                          {item.handle && <p className="text-xs text-[#EF4444] font-medium truncate">{item.handle}</p>}
                          {item.description && <p className="text-xs text-[#C2B8A7] line-clamp-2">{item.description}</p>}
                          <p className="text-[11px] font-mono-code text-[#938878] truncate">
                            {item.url} · Tombol: <span className="text-[#EDE6D6]">{item.ctaLabel || meta.defaultCta}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSocial(idx, -1)}
                          title="Geser Naik"
                          className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#C2B8A7] disabled:opacity-30"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === socialLinks.length - 1}
                          onClick={() => handleMoveSocial(idx, 1)}
                          title="Geser Turun"
                          className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#C2B8A7] disabled:opacity-30"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSocialActive(item)}
                          title={item.isActive ? 'Sembunyikan Saluran' : 'Tampilkan Saluran'}
                          className={`p-1.5 rounded-lg border ${
                            item.isActive
                              ? 'border-[#302A26] hover:border-amber-400 text-amber-300'
                              : 'border-emerald-500/30 hover:bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {item.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSocialId(item.id);
                            setSocialForm({
                              platformKey: item.platformKey || 'custom',
                              label: item.label || '',
                              handle: item.handle || '',
                              badge: item.badge || '',
                              description: item.description || '',
                              url: item.url || '',
                              ctaLabel: item.ctaLabel || '',
                              customIconUrl: item.customIconUrl || '',
                              isActive: item.isActive !== false,
                            });
                          }}
                          title="Edit Saluran"
                          className="p-1.5 rounded-lg border border-[#302A26] hover:border-[#DC2626] text-[#D6CEBF]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSocial(item)}
                          title="Hapus Saluran"
                          className="p-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/15 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </main>

      {cropperTarget && (
        <ImageCropperModal
          aspect={
            cropperTarget === 'profile' || cropperTarget === 'certificate' || cropperTarget === 'certificate-edit'
              ? 4 / 3
              : 16 / 9
          }
          initialLabel={
            cropperTarget === 'profile'
              ? '4:3 Profil'
              : cropperTarget === 'certificate' || cropperTarget === 'certificate-edit'
              ? 'Foto / Scan Sertifikat'
              : '16:9 Proyek'
          }
          initialSrc={
            cropperTarget === 'certificate-edit' && editingCertImgUid
              ? certForm.images.find((i) => i.uid === editingCertImgUid)?.url || ''
              : ''
          }
          onApply={({ dataUrl, blob, width, height, approxKb }) => {
            if (cropperTarget === 'profile') {
              setProfileForm((prev) => ({
                ...prev,
                photoUrl: dataUrl,
                photoBlob: blob,
                photoMeta: `${width}×${height} WebP (~${approxKb} KB)`,
              }));
            } else if (cropperTarget === 'certificate') {
              setCertForm((prev) => ({
                ...prev,
                images: [
                  ...prev.images,
                  {
                    uid: makeCertImgUid(),
                    url: dataUrl,
                    publicId: '',
                    label: '',
                    caption: '',
                    blob,
                    meta: `${width}×${height} WebP (~${approxKb} KB)`,
                  },
                ],
              }));
            } else if (cropperTarget === 'certificate-edit' && editingCertImgUid) {
              setCertForm((prev) => ({
                ...prev,
                images: prev.images.map((item) =>
                  item.uid === editingCertImgUid
                    ? {
                        ...item,
                        url: dataUrl,
                        publicId: '',
                        blob,
                        meta: `${width}×${height} WebP (~${approxKb} KB)`,
                      }
                    : item
                ),
              }));
            } else {
              setProjForm((prev) => ({
                ...prev,
                imageUrl: dataUrl,
                imageBlob: blob,
                imageMeta: `${width}×${height} WebP (~${approxKb} KB)`,
              }));
            }
            setCropperTarget(null);
            setEditingCertImgUid(null);
            notify(`Foto siap diunggah (${width}×${height} WebP ~${approxKb} KB).`);
          }}
          onClose={() => {
            setCropperTarget(null);
            setEditingCertImgUid(null);
          }}
        />
      )}

      <CvModal
        open={cvPreviewOpen}
        onClose={() => setCvPreviewOpen(false)}
        profile={{
          ...PROFILE,
          photoUrl: profileForm.photoUrl,
          role: profileForm.role,
          bio: profileForm.bio,
          educationSummary: profileForm.education,
          currentRole: profileForm.profession,
          coreSkills: profileForm.coreSkills,
          cityShort: profileForm.location,
          email: profileForm.email || PROFILE.email,
          whatsappDisplay: profileForm.whatsapp || PROFILE.whatsappDisplay,
          githubUrl: profileForm.githubUrl || PROFILE.githubUrl,
          linkedinUrl: profileForm.linkedinUrl,
          instagramUrl: profileForm.instagramUrl,
          socials: [
            { id: 'github', label: 'GitHub', url: profileForm.githubUrl || PROFILE.githubUrl },
            { id: 'linkedin', label: 'LinkedIn', url: profileForm.linkedinUrl },
            { id: 'instagram', label: 'Instagram', url: profileForm.instagramUrl || 'https://instagram.com/fpratamaputra' },
            { id: 'tiktok', label: 'TikTok', url: profileForm.tiktokUrl },
          ],
        }}
        experiences={experiences}
        projects={projects}
        skills={skills}
      />

      <CertificateModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        onNotify={notify}
      />

      <ConfirmActionModal
        action={pendingAction}
        loading={loading}
        onCancel={() => {
          if (!loading) setPendingAction(null);
        }}
      />

      {reauthOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-[#302A26] bg-[#181615] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-code text-[11px] uppercase tracking-widest text-[#EF4444]">
                  SESI ARSIPARIS KEDALUWARSA
                </p>
                <h3 className="font-editorial text-2xl text-[#EDE6D6] mt-0.5">
                  Perbarui Token Login
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReauthOpen(false)}
                className="text-xs font-mono-code px-2.5 py-1 rounded border border-[#302A26] text-[#C2B8A7] hover:text-[#EDE6D6]"
              >
                Tutup
              </button>
            </div>
            <p className="text-xs text-[#C2B8A7] leading-relaxed">
              {reauthError || 'Token JWT Anda telah habis masa berlakunya. Masukkan password Admin untuk memperbarui sesi tanpa menghilangkan isi form yang sedang Anda ketik.'}
            </p>
            <form onSubmit={handleReauthSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono-code uppercase tracking-wider text-[#C2B8A7] mb-1">
                  Email Admin
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#100F0E] border border-[#302A26] text-sm text-[#EDE6D6] outline-none focus:border-[#DC2626]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono-code uppercase tracking-wider text-[#C2B8A7] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  placeholder="Masukkan password admin..."
                  required
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#100F0E] border border-[#302A26] text-sm text-[#EDE6D6] outline-none focus:border-[#DC2626]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setReauthOpen(false);
                    handleLogout();
                  }}
                  className="px-3.5 py-2 rounded-lg border border-[#302A26] text-xs font-mono-code text-[#C2B8A7] hover:text-[#EDE6D6]"
                >
                  Keluar Penuh
                </button>
                <button
                  type="submit"
                  disabled={reauthLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-mono-code font-semibold disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {reauthLoading ? 'Memverifikasi...' : 'Perbarui Sesi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1C1917] text-white text-sm font-medium shadow-xl border border-[#DC2626]/45">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
