import { useEffect, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import Card from '../../components/ui/Card'
import ResumePdfButton from '../../components/ui/ResumePdfButton'
import { safeExternalUrl } from '../../utils/format'

export default function ResumeAnalysis() {
  const { id } = useParams()
  const { setPageTitle } = useUIStore()
  const { resumes, jobsPagination, fetchData, loading } = useJobSeekerStore()

  useEffect(() => {
    setPageTitle('Resume details')
    fetchData()
  }, [setPageTitle, fetchData])

  const targetResume = resumes.find((resume) => resume.id === id)
  const parseStatus = (targetResume?.parseStatus || 'COMPLETED').toUpperCase()

  useEffect(() => {
    if (parseStatus !== 'PROCESSING') return
    const timer = setInterval(() => {
      fetchData(true)
    }, 3000)
    return () => clearInterval(timer)
  }, [parseStatus, fetchData])

  const parsedProfile = useMemo(() => {
    if (!targetResume) return null

    const parsed = targetResume.parsedData || {}
    const metadata = parsed.metadata || {}

    // 1. Skills
    const rawSkills = Array.isArray(parsed.skills)
      ? parsed.skills.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
      : []
    const manualSkills = Array.isArray(targetResume.skills) ? targetResume.skills : []
    const allSkills = Array.from(new Set([...rawSkills, ...manualSkills].map((s) => s.trim()))).filter(Boolean)

    // 2. Experience
    const expEntries = Array.isArray(parsed.experience_entries) ? parsed.experience_entries : []
    const totalMonths = parsed.total_experience_months || 0
    const yearsExp = totalMonths > 0 ? totalMonths / 12 : 0

    // 3. Projects
    const projects = Array.isArray(parsed.projects) ? parsed.projects : []

    // 4. Education
    const education = Array.isArray(parsed.education) ? parsed.education : []

    // 5. Links
    const links = metadata.links || {}
    const githubLink = safeExternalUrl(links.github || parsed.githubUrl)
    const linkedinLink = safeExternalUrl(links.linkedin || parsed.linkedinUrl)
    const portfolioLink = safeExternalUrl(parsed.portfolioUrl || links.portfolio)

    return {
      title: targetResume.title || targetResume.fileName,
      fileName: targetResume.fileName || 'resume.pdf',
      fileSize: targetResume.fileSize || 'Standard PDF',
      uploadedAt: targetResume.uploadedAt || 'Recently',
      targetRole: targetResume.targetRole || (expEntries[0]?.title || 'Software Engineering'),
      isPrimary: Boolean(targetResume.isPrimary),
      skills: allSkills,
      experience: expEntries,
      yearsExp,
      projects,
      education,
      contact: {
        name: metadata.name || targetResume.candidateName || 'Candidate Profile',
        email: metadata.email || null,
        phone: metadata.phone || null,
        location: metadata.location || null,
        github: githubLink,
        linkedin: linkedinLink,
        portfolio: portfolioLink,
      },
    }
  }, [targetResume])

  if (!targetResume || !parsedProfile) {
    if (loading) return <p className="p-8 text-center text-sm" role="status">Loading resume…</p>

    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-surface-container flex items-center justify-center mx-auto text-secondary">
          <span className="material-symbols-outlined text-[32px]">folder_off</span>
        </div>
        <div>
          <h2 className="text-lg font-bold text-on-surface">Resume unavailable</h2>
          <p className="text-xs text-secondary mt-1">
            This resume could not be found.
          </p>
        </div>
        <Link
          to="/resume"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <span className="material-symbols-outlined text-[16px]">upload_file</span>
          <span>Back to resumes</span>
        </Link>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 pb-24">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            to="/resume"
            className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Resume Management</span>
          </Link>
          <span className="text-secondary">•</span>
          <span className="text-xs text-on-surface font-semibold truncate max-w-xs">{parsedProfile.title}</span>
          {parsedProfile.isPrimary && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
              Primary
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ResumePdfButton key={targetResume.id} resumeId={targetResume.id} fileName={targetResume.fileName} />
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-xs hover:opacity-90 transition-opacity"
          >
            <span className="material-symbols-outlined text-[16px]">work</span>
            <span>Match with Open Jobs ({jobsPagination.total})</span>
          </Link>
        </div>
      </div>

      {/* Transparent Framing Banner (Explains No Arbitrary Score) */}
      <div className="bg-gradient-to-r from-blue-50/80 via-white to-blue-50/40 border border-blue-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-subtle">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
            <span className="material-symbols-outlined text-[22px]">manage_search</span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-on-surface">Parsed Resume Profile &amp; Extraction Inspection</h2>
              {parseStatus === 'PROCESSING' ? (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-200 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[12px] animate-spin">progress_activity</span>
                  Parsing...
                </span>
              ) : parseStatus === 'FAILED' ? (
                <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-800 text-[10px] font-bold border border-red-200 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[12px]">error</span>
                  Parse Failed
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[12px]">check_circle</span>
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs text-secondary leading-relaxed max-w-2xl">
              {parseStatus === 'PROCESSING'
                ? 'Your PDF is currently being parsed. This page refreshes automatically as soon as extracted details are ready.'
                : parseStatus === 'FAILED'
                ? targetResume.parsedData?.parseError ||
                  'We could not extract structured text from this PDF. Please try uploading a standard text-based PDF.'
                : 'This is the structured data extracted from your PDF. In HireLens, no score is assigned without a Job Description. Explore the job board to see how this resume matches each opening.'}
            </p>
          </div>
        </div>

        <Link
          to="/jobs"
          className="self-start sm:self-center shrink-0 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-primary/30 text-primary hover:bg-primary/5 text-xs font-bold transition-colors flex items-center gap-1"
        >
          <span>Explore Job Matches</span>
          <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
        </Link>
      </div>

      {/* 4 Extraction Highlights Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/70 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-xs font-semibold">Extracted Skills</span>
            <span className="material-symbols-outlined text-primary text-[18px]">code</span>
          </div>
          <span className="text-xl font-bold text-on-surface block leading-tight">{parsedProfile.skills.length}</span>
          <span className="text-[11px] text-on-surface-variant">Skills found</span>
        </div>

        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/70 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-xs font-semibold">Experience Tracked</span>
            <span className="material-symbols-outlined text-blue-600 text-[18px]">work_history</span>
          </div>
          <span className="text-xl font-bold text-on-surface block leading-tight">{parsedProfile.yearsExp.toFixed(1)} yrs</span>
          <span className="text-[11px] text-on-surface-variant">Across {parsedProfile.experience.length} career roles</span>
        </div>

        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/70 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-xs font-semibold">Projects</span>
            <span className="material-symbols-outlined text-purple-600 text-[18px]">terminal</span>
          </div>
          <span className="text-xl font-bold text-on-surface block leading-tight">{parsedProfile.projects.length}</span>
          <span className="text-[11px] text-on-surface-variant">Detected in resume</span>
        </div>

        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/70 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-xs font-semibold">Extracted Links</span>
            <span className="material-symbols-outlined text-primary text-[18px]">link</span>
          </div>
          <span className="text-xl font-bold text-on-surface block leading-tight">
            {[parsedProfile.contact.github, parsedProfile.contact.linkedin, parsedProfile.contact.portfolio].filter(Boolean).length}
          </span>
          <span className="text-[11px] text-on-surface-variant">Profiles found in PDF</span>
        </div>
      </div>

      {/* Main Extracted Profile Sections */}
      <div className="space-y-6">
        {/* Section 1: Extracted Skills */}
        <Card className="p-5 border border-outline-variant/70 shadow-card space-y-3.5">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/50">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[17px]">code</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-on-surface">Extracted Skills</h3>
                <p className="text-[11px] text-secondary">Skills detected from your resume</p>
              </div>
            </div>
            <span className="text-xs font-bold text-primary bg-primary/5 px-2.5 py-0.5 rounded-full border border-primary/20">
              {parsedProfile.skills.length} Skills
            </span>
          </div>

          {parsedProfile.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {parsedProfile.skills.map((skill, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/70 text-xs font-semibold text-on-surface transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-secondary italic py-2">No technical skills detected in the PDF text layer.</p>
          )}
        </Card>

        {/* Section 2: Experience Timeline */}
        <Card className="p-5 border border-outline-variant/70 shadow-card space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/50">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[17px]">work_history</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-on-surface">Experience History & Tenure</h3>
                <p className="text-[11px] text-secondary">Professional timeline used to match job seniority levels</p>
              </div>
            </div>
            <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              {parsedProfile.yearsExp.toFixed(1)} Years Total
            </span>
          </div>

          {parsedProfile.experience.length > 0 ? (
            <div className="space-y-3.5">
              {parsedProfile.experience.map((exp, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-surface-container-low/60 border border-outline-variant/50 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <h4 className="text-xs font-bold text-on-surface">{exp.title || exp.role || 'Software Engineer'}</h4>
                      <p className="text-xs text-primary font-semibold">{exp.company || 'Technology Company'}</p>
                    </div>
                    <span className="text-[11px] font-medium text-secondary bg-surface-container px-2 py-0.5 rounded-md self-start sm:self-auto">
                      {exp.start_date || 'Start'} — {exp.end_date || 'Present'} {exp.duration_months ? `(${Math.round(exp.duration_months / 12 * 10) / 10} yrs)` : ''}
                    </span>
                  </div>

                  {exp.description && (
                    <p className="text-xs text-on-surface-variant leading-relaxed pt-1">
                      {exp.description}
                    </p>
                  )}

                  {Array.isArray(exp.highlights) && exp.highlights.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-xs text-on-surface-variant pt-1">
                      {exp.highlights.map((h, hIdx) => (
                        <li key={hIdx}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-secondary italic py-2">No structured work experience entries detected.</p>
          )}
        </Card>

        {/* Section 3: Projects & Open Source Repositories */}
        <Card className="p-5 border border-outline-variant/70 shadow-card space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/50">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[17px]">terminal</span>
              </span>
              <div>
                <h3 className="text-sm font-bold text-on-surface">Projects</h3>
                <p className="text-[11px] text-secondary">Engineering projects detected from your resume</p>
              </div>
            </div>
            <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
              {parsedProfile.projects.length} Projects
            </span>
          </div>

          {parsedProfile.projects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {parsedProfile.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-surface-container-low/60 border border-outline-variant/50 flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-on-surface">{proj.title || proj.name || 'Engineering Project'}</h4>
                      {(proj.link || proj.github_link) && safeExternalUrl(proj.link || proj.github_link) && (
                        <a
                          href={safeExternalUrl(proj.link || proj.github_link)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline inline-flex items-center gap-0.5 text-[11px] font-semibold shrink-0"
                        >
                          <span>Repository</span>
                          <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                        </a>
                      )}
                    </div>

                    {proj.description && (
                      <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-3">
                        {proj.description}
                      </p>
                    )}
                  </div>

                  {Array.isArray(proj.tech_stack) && proj.tech_stack.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {proj.tech_stack.map((t, tIdx) => (
                        <span
                          key={tIdx}
                          className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container text-secondary"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-secondary italic py-2">No standalone projects detected in your resume.</p>
          )}
        </Card>

        {/* Section 4: Education & Extracted Contact Profile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Education */}
          <Card className="p-5 border border-outline-variant/70 shadow-card space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-outline-variant/50">
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[17px]">school</span>
              </span>
              <h3 className="text-sm font-bold text-on-surface">Education & Degrees</h3>
            </div>

            {parsedProfile.education.length > 0 ? (
              <div className="space-y-2">
                {parsedProfile.education.map((edu, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-surface-container-low/60 border border-outline-variant/40 space-y-0.5">
                    <h4 className="text-xs font-bold text-on-surface">{edu.degree || 'Degree'} {edu.field_of_study ? `in ${edu.field_of_study}` : ''}</h4>
                    <p className="text-xs text-secondary font-medium">{edu.institution || 'University'}</p>
                    {edu.end_date && <span className="text-[11px] text-on-surface-variant block">{edu.end_date}</span>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-secondary italic py-2">No formal education entries extracted.</p>
            )}
          </Card>

          {/* Contact & Links */}
          <Card className="p-5 border border-outline-variant/70 shadow-card space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-outline-variant/50">
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[17px]">contact_page</span>
              </span>
              <h3 className="text-sm font-bold text-on-surface">Contact &amp; Links</h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                <span className="text-secondary font-medium flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">badge</span>
                  Candidate Name
                </span>
                <span className="font-bold text-on-surface">{parsedProfile.contact.name}</span>
              </div>

              {parsedProfile.contact.email && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                  <span className="text-secondary font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px]">mail</span>
                    Email
                  </span>
                  <span className="font-mono text-on-surface text-[11px]">{parsedProfile.contact.email}</span>
                </div>
              )}

              {parsedProfile.contact.phone && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                  <span className="text-secondary font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px]">call</span>
                    Phone
                  </span>
                  <span className="font-mono text-on-surface text-[11px]">{parsedProfile.contact.phone}</span>
                </div>
              )}

              {parsedProfile.contact.github && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                  <span className="text-secondary font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-secondary">code</span>
                    GitHub Profile
                  </span>
                  <a
                    href={parsedProfile.contact.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline flex items-center gap-1 text-[11px]"
                  >
                    <span>View GitHub</span>
                    <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                  </a>
                </div>
              )}

              {parsedProfile.contact.linkedin && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                  <span className="text-secondary font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-blue-600">link</span>
                    LinkedIn
                  </span>
                  <a
                    href={parsedProfile.contact.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline flex items-center gap-1 text-[11px]"
                  >
                    <span>View LinkedIn</span>
                    <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                  </a>
                </div>
              )}

              {parsedProfile.contact.portfolio && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant/40">
                  <span className="text-secondary font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-purple-600">language</span>
                    Portfolio
                  </span>
                  <a
                    href={parsedProfile.contact.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline flex items-center gap-1 text-[11px]"
                  >
                    <span>Visit Website</span>
                    <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                  </a>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
