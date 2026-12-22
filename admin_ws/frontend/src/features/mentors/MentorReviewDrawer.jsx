import { useEffect, useState } from 'react';
import { Award, Briefcase, CircleCheck, CircleX, ExternalLink, GraduationCap, ShieldCheck, User } from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import Button from '../../components/ui/Button.jsx';
import DetailList from '../../components/ui/DetailList.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Field, { inputClass } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { Panel, PanelBody, PanelHeader } from '../../components/ui/Panel.jsx';
import Pill from '../../components/ui/Pill.jsx';
import { formatDateTime } from '../../utils/format.js';

const STATUS_META = {
  PENDING: { label: 'Pending Review', tone: 'warn' },
  APPROVED: { label: 'Verified Mentor', tone: 'ok' },
  REJECTED: { label: 'Needs Updates', tone: 'bad' }
};

export default function MentorReviewDrawer({ mentor, onClose, onUpdated }) {
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setShowReject(false);
    setReason('');
    setFeedback(null);
  }, [mentor?.id]);

  if (!mentor) return null;

  const meta = STATUS_META[mentor.verificationStatus] || STATUS_META.PENDING;
  const education = Array.isArray(mentor.education) ? mentor.education : [];
  const certifications = Array.isArray(mentor.certifications) ? mentor.certifications : [];

  const decide = async (decision) => {
    if (decision === 'REJECT' && reason.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Enter a clear reason for declining or requesting updates (min 3 chars).' });
      return;
    }

    setSubmitting(decision);
    setFeedback(null);
    try {
      const res = await adminApi.reviewMentorVerification(
        mentor.id,
        decision,
        decision === 'REJECT' ? reason.trim() : undefined
      );
      setFeedback({ type: 'success', text: res.message });
      setShowReject(false);
      onUpdated?.(res.mentor);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not update mentor verification.' });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Drawer
      title={mentor.name}
      subtitle={`${mentor.email} · ${mentor.regNo || 'Mentor'} · Joined ${formatDateTime(mentor.createdAt)}`}
      onClose={onClose}
      scrollKey={mentor.id}
      closeOnBackdrop={!showReject && !submitting}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Pill tone={meta.tone}>{meta.label}</Pill>
          <span className="text-xs font-semibold text-muted">
            {mentor.activeMenteesCount || 0}/{mentor.maxMentees || 5} active mentees ·{' '}
            {mentor.pendingRequestsCount || 0} pending requests
          </span>
        </div>

        {feedback ? (
          <Notice tone={feedback.type === 'success' ? 'success' : 'error'}>{feedback.text}</Notice>
        ) : null}

        {mentor.verificationStatus === 'REJECTED' && mentor.verificationNote ? (
          <Notice tone="error">
            <strong>Previous note:</strong> {mentor.verificationNote}
          </Notice>
        ) : null}

        {/* Verification Action */}
        <Panel>
          <PanelHeader icon={ShieldCheck} title="Verification Action" />
          <PanelBody className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {mentor.verificationStatus !== 'APPROVED' ? (
                <Button variant="primary" disabled={Boolean(submitting)} onClick={() => decide('APPROVE')}>
                  <CircleCheck className="size-4" />
                  <span>{submitting === 'APPROVE' ? 'Approving...' : 'Approve & Publish to Student Directory'}</span>
                </Button>
              ) : null}
              {mentor.verificationStatus !== 'REJECTED' ? (
                <Button variant="danger" disabled={Boolean(submitting)} onClick={() => setShowReject((v) => !v)}>
                  <CircleX className="size-4" />
                  <span>Decline / Request Update</span>
                </Button>
              ) : null}
            </div>

            {showReject ? (
              <div className="space-y-3 rounded-xl border border-line bg-subtle/40 p-3.5">
                <Field label="Reason / Requested Updates (emailed to mentor)">
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Please add your LinkedIn URL or valid certification details."
                    className={inputClass}
                  />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setShowReject(false)}>
                    Cancel
                  </Button>
                  <Button variant="danger" disabled={Boolean(submitting)} onClick={() => decide('REJECT')}>
                    {submitting === 'REJECT' ? 'Sending...' : 'Confirm Decline'}
                  </Button>
                </div>
              </div>
            ) : null}
          </PanelBody>
        </Panel>

        {/* Overview & Profession */}
        <Panel>
          <PanelHeader icon={User} title="Mentor Overview" />
          <PanelBody>
            <DetailList
              items={[
                ['Name', mentor.name],
                ['Email', `${mentor.email} (${mentor.emailVerified ? 'OTP Verified' : 'Unverified'})`],
                ['Profession', mentor.profession],
                ['Organization', mentor.organization],
                ['Experience', `${mentor.experienceYears || 0} years`],
                ['Phone', mentor.phone],
                ['Location', mentor.location],
                ['Session Format', mentor.sessionFormat],
                ['Headline', mentor.headline, { wide: true }],
                ['Mentorship Approach', mentor.mentorshipBio, { wide: true }]
              ]}
            />
          </PanelBody>
        </Panel>

        {/* Mentorship Focus & Skills */}
        <Panel>
          <PanelHeader icon={Briefcase} title="Mentorship Topics, Skills & Links" />
          <PanelBody className="space-y-3 text-sm">
            <DetailList
              items={[
                ['Topics', (mentor.mentorshipTopics || []).join(', '), { wide: true }],
                ['Skills', (mentor.skills || []).join(', '), { wide: true }],
                ['Target Audience', (mentor.targetAudience || []).join(', ')],
                ['Languages', (mentor.languages || []).join(', ')],
                ['LinkedIn', mentor.linkedinUrl ? <a href={mentor.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline inline-flex items-center gap-1">{mentor.linkedinUrl}<ExternalLink className="size-3" /></a> : null],
                ['Portfolio', mentor.portfolioUrl ? <a href={mentor.portfolioUrl} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline inline-flex items-center gap-1">{mentor.portfolioUrl}<ExternalLink className="size-3" /></a> : null]
              ]}
            />
          </PanelBody>
        </Panel>

        {/* Education */}
        <Panel>
          <PanelHeader icon={GraduationCap} title={`Education (${education.length})`} />
          <PanelBody className="space-y-2 text-sm">
            {education.length === 0 ? (
              <p className="text-xs text-muted">No education records provided.</p>
            ) : (
              education.map((edu, idx) => (
                <div key={idx} className="rounded-lg border border-line px-3 py-2 text-xs">
                  <div className="font-semibold text-ink">
                    {edu.degree}
                    {edu.fieldOfStudy ? ` · ${edu.fieldOfStudy}` : ''}
                  </div>
                  <div className="text-muted">
                    {edu.institution}
                    {edu.startYear || edu.endYear ? ` (${[edu.startYear, edu.endYear].filter(Boolean).join('–')})` : ''}
                  </div>
                </div>
              ))
            )}
          </PanelBody>
        </Panel>

        {/* Certifications */}
        <Panel>
          <PanelHeader icon={Award} title={`Certifications (${certifications.length})`} />
          <PanelBody className="space-y-2 text-sm">
            {certifications.length === 0 ? (
              <p className="text-xs text-muted">No certifications listed.</p>
            ) : (
              certifications.map((c, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-xs">
                  <div>
                    <div className="font-semibold text-ink">{c.title}</div>
                    <div className="text-muted">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                      {c.credentialId ? ` · ID: ${c.credentialId}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {c.credentialUrl ? (
                      <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer" className="text-accent-ink font-semibold underline inline-flex items-center gap-1">
                        <span>URL</span>
                        <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                    {c.attachmentUrl ? (
                      <a href={c.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-accent-ink font-semibold underline inline-flex items-center gap-1">
                        <span>File</span>
                        <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </PanelBody>
        </Panel>
      </div>
    </Drawer>
  );
}
