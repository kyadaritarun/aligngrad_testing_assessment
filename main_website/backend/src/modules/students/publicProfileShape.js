function shapeStudentEducationList(rawEducation = []) {
  return (Array.isArray(rawEducation) ? rawEducation : [])
    .filter((edu) => edu && (edu.degree || edu.institute))
    .map((edu) => ({
      eduType: edu.eduType || '',
      degree: edu.degree || '',
      fieldOfStudy: edu.fieldOfStudy || '',
      institute: edu.institute || '',
      startDate: edu.startDate || '',
      endDate: edu.endDate || ''
    }))
    .sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')));
}

/**
 * Shapes a student Profile record into the sanitized public/verified profile payload
 * shared by `/student/public/:username` and mentor mentorship request inspection.
 */
function shapePublicStudentProfile(profile = {}, { badges } = {}) {
  const safeProfile = profile || {};
  const educationList = shapeStudentEducationList(safeProfile.education);
  const latestEducation = educationList[0]
    ? {
        degree: educationList[0].degree,
        institute: educationList[0].institute,
        endDate: educationList[0].endDate
      }
    : null;

  const rawSkills = Array.isArray(safeProfile.skills) ? safeProfile.skills : [];
  const verifiedSkills = rawSkills
    .filter((skill) => skill && skill.name && Number(skill.verifiedRating) > 0)
    .map((skill) => ({ name: skill.name, score: Number(skill.verifiedRating) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const skills = rawSkills
    .filter((skill) => skill && String(skill.name || '').trim())
    .map((skill) => {
      const verifiedRating = Number(skill.verifiedRating) > 0 ? Number(skill.verifiedRating) : null;
      const rating = Number(skill.rating) > 0 ? Number(skill.rating) : null;
      return {
        name: String(skill.name).trim(),
        rating,
        verifiedRating,
        verified: Boolean(verifiedRating && verifiedRating >= 7)
      };
    })
    .sort(
      (a, b) =>
        (b.verifiedRating || 0) - (a.verifiedRating || 0) ||
        (b.rating || 0) - (a.rating || 0) ||
        a.name.localeCompare(b.name)
    );

  const projects = (Array.isArray(safeProfile.projects) ? safeProfile.projects : [])
    .filter((p) => p && p.title)
    .map((p) => ({
      title: p.title || '',
      role: p.role || '',
      startDate: p.startDate || '',
      endDate: p.endDate || '',
      currentlyWorking: Boolean(p.currentlyWorking),
      description: p.description || '',
      skills: Array.isArray(p.skills) ? p.skills.filter(Boolean) : [],
      codeUrl: p.codeUrl || '',
      hostedUrl: p.hostedUrl || ''
    }));

  const experience = (Array.isArray(safeProfile.experience) ? safeProfile.experience : [])
    .filter((e) => e && (e.designation || e.companyName))
    .map((e) => ({
      expType: e.expType || '',
      designation: e.designation || '',
      companyName: e.companyName || '',
      domain: e.domain || '',
      startDate: e.startDate || '',
      endDate: e.endDate || '',
      currentlyWorking: Boolean(e.currentlyWorking),
      location: e.location || '',
      description: e.description || ''
    }));

  const certificates = (Array.isArray(safeProfile.certificates) ? safeProfile.certificates : [])
    .filter((c) => c && c.title)
    .map((c) => ({
      title: c.title || '',
      org: c.org || '',
      certType: c.certType === 'institution' ? 'institution' : 'general',
      institutionName: c.institutionName || '',
      verificationStatus: c.certType === 'institution' ? (c.verificationStatus || 'PENDING') : null,
      startDate: c.startDate || '',
      certNumber: c.certNumber || '',
      link: c.link || '',
      description: c.description || ''
    }));

  return {
    name: safeProfile.name || '',
    username: safeProfile.username || '',
    profilePic: safeProfile.profilePic || null,
    bio: safeProfile.bio || '',
    education: latestEducation,
    badges: badges || { completeProfile: false, verifiedSkills: false, hiredOnAlignGrad: false },
    verifiedSkills,
    skills,
    projects,
    experience,
    certificates
  };
}

module.exports = { shapeStudentEducationList, shapePublicStudentProfile };
