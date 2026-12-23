import { useMemo, useState } from 'react';
import { Briefcase, Calendar, Clock, DollarSign, HelpCircle, ListChecks, Plus, Trash2 } from 'lucide-react';
import { validateScreeningQuestions } from '../../../constants/screeningQuestions';
import { Details, LockedNote } from '../companyProfile/components/ui';
import { EDUCATION_OPTIONS, EXPERIENCE_OPTIONS, JOINING_OPTIONS, NEW_SKILL_LEVEL, WORK_MODE_OPTIONS, levelLabel } from '../postJob/constants';
import ScreeningEditor from '../postJob/components/ScreeningEditor';
import { AddonInput, Field, Switch, TextButton } from '../postJob/components/ui';
import { LevelBar, ShiftTimingsField, SkillSearch } from '../postJob/steps/SkillsStep';
import useEligiblePool from '../postJob/useEligiblePool';
import { FieldError, SelectControl, Spinner } from './AccountControls';
import { CARD, MUTED, PRIMARY_BUTTON, SECONDARY_BUTTON } from './accountStyles';
import { controlClass } from './formControls';
import Dialog from '../jobs/components/Dialog';

// Same option lists the post-a-job form saves; an older stored value stays selectable.
const withCurrent = (list, current) =>
  (current && !list.includes(current) ? [current, ...list] : list).map((item) => [item, item]);

const safeHttpUrl = (value) => (/^https?:\/\//i.test(String(value || '').trim()) ? String(value).trim() : undefined);

/** Shared white card container matching the modern Recruiter sections. */
function Section({ id, icon: Icon, title, badge, intro, children }) {
  return (
    <section aria-labelledby={id} className={`${CARD} flex flex-col gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF0F3] pb-3">
        <h3 id={id} className="m-0 flex items-center gap-2 text-[15px] text-[#023836]">
          {Icon && <Icon className="size-4 shrink-0 text-[#0F7A55]" aria-hidden="true" />}
          <span className="font-semibold">{title}</span>
        </h3>
        {badge}
      </div>
      {intro && <p className={`m-0 text-[13px] leading-relaxed ${MUTED}`}>{intro}</p>}
      {children}
    </section>
  );
}

/** Skill threshold card with an isolated live match query so editing one skill never updates sibling cards. */
function SkillRequirementCard({ requirement, first, token, onLevel, onRemove }) {
  const singleReq = useMemo(
    () => [{ skillName: requirement.skillName, minRating: requirement.minRating }],
    [requirement.skillName, requirement.minRating]
  );
  const pool = useEligiblePool(token, singleReq);
  const reqInfo = pool.data?.requirements?.[0];
  const gates = reqInfo?.gates;

  return (
    <div className={`flex flex-col gap-2.5 px-4 py-3.5 ${first ? '' : 'border-t border-[#EEF0F3]'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="text-[14px] font-semibold text-[#023836]">{requirement.skillName}</span>
            <span className={`text-[13px] ${MUTED}`}>
              Minimum <strong className="font-bold text-[#023836]">{requirement.minRating}</strong> / 10 · {levelLabel(requirement.minRating)}
            </span>
          </div>
          {reqInfo && pool.data && pool.status !== 'error' && (
            <span
              className={`inline-flex w-fit items-center rounded-[6px] border border-[#D3E8E3] bg-[#F4F8F6] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#0F7A55] ${pool.status === 'loading' ? 'opacity-50' : ''}`}
            >
              Candidate skills match {Number(reqInfo.eligible || 0).toLocaleString('en-IN')}/{Number(pool.data.total || 0).toLocaleString('en-IN')}
            </span>
          )}
        </div>
        <TextButton
          tone="red"
          onClick={onRemove}
          aria-label={`Remove ${requirement.skillName}`}
        >
          Remove
        </TextButton>
      </div>
      <LevelBar
        skillName={requirement.skillName}
        value={requirement.minRating}
        onChange={onLevel}
      />
      {gates === false && (
        <span className={`text-[13px] ${MUTED}`}>
          No skill test exists for {requirement.skillName} yet. Candidates need it on their profile to apply; the score is shown as a guide.
        </span>
      )}
    </div>
  );
}

/** Modal form to edit posted job specifications in the Recruiter design system. */
function EditJobForm({ job, token, onClose, onUpdate }) {
  const [designation] = useState(job.designation || job.title || '');
  const [companyName] = useState(job.companyName || job.company?.name || '');
  const [officialWebsite] = useState(job.officialWebsite || '');
  const [preferredEducation, setPreferredEducation] = useState(job.preferredEducation || '');
  const [desiredExperience, setDesiredExperience] = useState(job.desiredExperience || 'Fresher');
  const [stipendPartTime, setStipendPartTime] = useState(job.stipendPartTime || '');
  const [stipendFullTime, setStipendFullTime] = useState(job.stipendFullTime || '');
  const [showSalary, setShowSalary] = useState(job.showSalary !== false);
  const [duration, setDuration] = useState(job.duration || '');
  const [location] = useState(job.location || '');
  const [locationUrl] = useState(job.locationUrl || '');
  const [openings] = useState(job.openings ? String(job.openings) : '');
  const [activeDays, setActiveDays] = useState(job.activeDays || 30);
  const [joiningMonth, setJoiningMonth] = useState(job.joiningMonth || 'Immediate');
  const [shiftTimings, setShiftTimings] = useState(job.shiftTimings || '');
  const [jobDesc, setJobDesc] = useState(job.description || '');
  const [roleResponsibilities, setRoleResponsibilities] = useState(job.roleResponsibilities || '');
  const [workMode, setWorkMode] = useState(job.workMode || 'Work from office');

  // Required skills & minimum score thresholds (server updateJobSchema enforces 1..10).
  const [reqs, setReqs] = useState(() =>
    (job.requirements || []).map((req) => ({
      ...req,
      minRating: Math.min(10, Math.max(1, Number(req.minRating) || 1))
    }))
  );
  const [reqsError, setReqsError] = useState('');

  // Selection process rounds
  const [rounds, setRounds] = useState(job.selectionProcess || []);
  const [newRoundName, setNewRoundName] = useState('');
  const [newRoundDesc, setNewRoundDesc] = useState('');
  const [roundError, setRoundError] = useState('');

  // Screening questions
  const [screeningQuestions, setScreeningQuestions] = useState(job.screeningQuestions || []);
  const [screeningError, setScreeningError] = useState(null);

  const [saving, setSaving] = useState(false);

  const payWord = job.opportunityType === 'INTERNSHIP' ? 'stipend' : 'salary';
  const payTitle = job.opportunityType === 'INTERNSHIP' ? 'Stipend' : 'Salary';

  const handleAddRound = () => {
    if (!newRoundName.trim() || !newRoundDesc.trim()) {
      setRoundError('Enter both a round title and description.');
      return;
    }
    setRounds((prev) => [
      ...prev,
      {
        roundNumber: prev.length + 1,
        name: newRoundName.trim(),
        description: newRoundDesc.trim()
      }
    ]);
    setNewRoundName('');
    setNewRoundDesc('');
    setRoundError('');
  };

  const handleRemoveRound = (idxToRemove) => {
    setRounds((prev) =>
      prev
        .filter((_, idx) => idx !== idxToRemove)
        .map((r, idx) => ({ ...r, roundNumber: idx + 1 }))
    );
  };

  const updateReqRating = (skillName, newRating) => {
    setReqs((prev) =>
      prev.map((r) =>
        r.skillName.toLowerCase() === skillName.toLowerCase()
          ? { ...r, minRating: Number(newRating) }
          : r
      )
    );
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (reqs.length === 0) {
      setReqsError('Add at least one required skill.');
      document.getElementById('edit-job-skills')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const screeningProblem = validateScreeningQuestions(screeningQuestions);
    setScreeningError(screeningProblem);
    if (screeningProblem) {
      document.getElementById('edit-job-screening')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSaving(true);
    const updatedPayload = {
      title: job.title || job.designation || designation,
      designation: job.designation || job.title || designation,
      companyName: job.companyName || companyName,
      officialWebsite: job.officialWebsite || officialWebsite,
      workMode,
      preferredEducation,
      desiredExperience,
      stipendPartTime,
      stipendFullTime,
      duration,
      location: job.location || location,
      locationUrl: job.locationUrl || locationUrl,
      openings: job.openings !== undefined ? job.openings : (openings ? parseInt(openings, 10) : null),
      activeDays: parseInt(activeDays, 10) || 30,
      joiningMonth,
      shiftTimings: shiftTimings.trim(),
      showSalary,
      description: jobDesc,
      roleResponsibilities,
      requirements: reqs.map((req) => ({
        skillName: req.skillName,
        minRating: Math.min(10, Math.max(1, Number(req.minRating) || NEW_SKILL_LEVEL))
      })),
      selectionProcess: rounds,
      screeningQuestions
    };

    const success = await onUpdate(job.id, updatedPayload);
    setSaving(false);
    if (success) {
      onClose();
    }
  };

  return (
    <Dialog
      title="Edit Opportunity Specifications"
      subtitle={[designation, companyName].filter(Boolean).join(' · ')}
      onClose={onClose}
      busy={saving}
      width="max-w-3xl"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={`${SECONDARY_BUTTON} h-10 px-4`}>
            Cancel
          </button>
          <button type="submit" form="edit-job-form" disabled={saving} className={`${PRIMARY_BUTTON} h-10 px-4`}>
            {saving && <Spinner />}
            {saving ? 'Saving updates…' : 'Save updates'}
          </button>
        </>
      }
    >
      <form id="edit-job-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <Section
          id="edit-section-role"
          icon={Briefcase}
          title="Role & Company Details"
          badge={<LockedNote>Locked (Read-Only)</LockedNote>}
          intro="Core role designation, company identity, and location stay locked for applicant clarity. Prerequisites, pay, skills, rounds, and questions can be modified below."
        >
          <Details
            items={[
              { label: 'Designation (Job Title)', value: designation },
              { label: 'Company Name', value: companyName },
              { label: 'Official Website', value: officialWebsite, href: safeHttpUrl(officialWebsite) },
              { label: 'Headquarters Location', value: location },
              { label: 'Location URL', value: locationUrl, href: safeHttpUrl(locationUrl) },
              { label: 'No. of Openings', value: openings }
            ]}
          />
        </Section>

        <Section
          id="edit-section-prereqs"
          icon={ListChecks}
          title="Candidate Prerequisites"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field id="edit-workMode" label="Type of Job" required>
              <SelectControl
                id="edit-workMode"
                aria-label="Type of job"
                value={workMode}
                onChange={setWorkMode}
                options={withCurrent(WORK_MODE_OPTIONS, workMode)}
              />
            </Field>

            <Field id="edit-preferredEducation" label="Preferred Education">
              <input
                id="edit-preferredEducation"
                type="text"
                list="edit-education-options"
                value={preferredEducation}
                onChange={(e) => setPreferredEducation(e.target.value)}
                placeholder="e.g. Any Graduate / Postgraduate"
                className={controlClass(false)}
              />
              <datalist id="edit-education-options">
                {EDUCATION_OPTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </Field>

            <Field id="edit-desiredExperience" label="Desired Experience" required>
              <SelectControl
                id="edit-desiredExperience"
                aria-label="Desired experience"
                value={desiredExperience}
                onChange={setDesiredExperience}
                options={withCurrent(EXPERIENCE_OPTIONS, desiredExperience)}
              />
            </Field>
          </div>

          <div id="edit-job-skills" className="flex flex-col gap-3 border-t border-[#EEF0F3] pt-4">
            <SkillSearch
              requirements={reqs}
              noun="job"
              label="Required Stacks & Rating Thresholds"
              placeholder="Search and add a skill..."
              onAdd={(skillName) => {
                setReqs((prev) => [...prev, { skillName, minRating: NEW_SKILL_LEVEL }]);
                setReqsError('');
              }}
            />

            {reqs.length === 0 ? (
              <div className={`rounded-[10px] border border-dashed ${reqsError ? 'border-[#DC2626]' : 'border-[#D5D9E0]'} px-4 py-5 text-center text-[13px] ${MUTED}`}>
                No skills specified yet. Search above to add the skills this role requires.
              </div>
            ) : (
              <div className="flex flex-col rounded-[12px] border border-[#E4E6EA]">
                {reqs.map((r, index) => (
                  <SkillRequirementCard
                    key={r.skillName}
                    requirement={r}
                    first={index === 0}
                    token={token}
                    onLevel={(level) => updateReqRating(r.skillName, level)}
                    onRemove={() => setReqs((prev) => prev.filter((item) => item.skillName !== r.skillName))}
                  />
                ))}
              </div>
            )}
            {reqsError && <FieldError id="edit-reqs-error">{reqsError}</FieldError>}
          </div>
        </Section>

        <Section
          id="edit-section-pay"
          icon={DollarSign}
          title="Compensation & Schedule"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[#E4E6EA] bg-[#F4F8F6] px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#023836]">Candidate {payTitle} Visibility</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    showSalary ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E5E7EB] text-[#374151]'
                  }`}
                >
                  {showSalary ? 'Visible' : 'Hidden'}
                </span>
              </div>
              <span className={`text-[13px] ${MUTED}`}>
                {showSalary
                  ? `Candidates will see the posted ${payWord} on the job post.`
                  : `Candidates will see “${payTitle} Undisclosed” instead of numbers.`}
              </span>
            </div>
            <Switch
              checked={showSalary}
              onChange={setShowSalary}
              label={`Show ${payWord} to candidates`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="edit-stipendPartTime" label={`${payTitle}/Month (Part-Time)`}>
              <input
                id="edit-stipendPartTime"
                type="text"
                value={stipendPartTime}
                onChange={(e) => setStipendPartTime(e.target.value)}
                placeholder="e.g. 15,000"
                className={controlClass(false)}
              />
            </Field>

            <Field id="edit-stipendFullTime" label={`${payTitle}/Month (Full-Time)`}>
              <input
                id="edit-stipendFullTime"
                type="text"
                value={stipendFullTime}
                onChange={(e) => setStipendFullTime(e.target.value)}
                placeholder="e.g. 25,000"
                className={controlClass(false)}
              />
            </Field>

            {job.opportunityType === 'INTERNSHIP' && (
              <Field id="edit-duration" label="Duration (Internship)">
                <input
                  id="edit-duration"
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 6 Months"
                  className={controlClass(false)}
                />
              </Field>
            )}

            <Field id="edit-joiningMonth" label="Joining Month">
              <SelectControl
                id="edit-joiningMonth"
                aria-label="Joining month"
                value={joiningMonth}
                onChange={setJoiningMonth}
                options={withCurrent(JOINING_OPTIONS, joiningMonth)}
              />
            </Field>

            <div className="sm:col-span-2">
              <ShiftTimingsField
                id="edit-shiftTimings"
                hint="Pick a shift or enter working hours."
                value={shiftTimings}
                onChange={setShiftTimings}
              />
            </div>
          </div>
        </Section>

        <Section
          id="edit-section-process"
          icon={Calendar}
          title="Description & Recruitment Process"
        >
          <Field id="edit-jobDesc" label="Opportunity Summary" required>
            <textarea
              id="edit-jobDesc"
              rows={3}
              required
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              className={controlClass(false, 'min-h-[92px] px-3 py-2.5 leading-relaxed')}
            />
          </Field>

          <Field id="edit-roleResponsibilities" label="Role & Responsibilities" required>
            <textarea
              id="edit-roleResponsibilities"
              rows={3}
              required
              value={roleResponsibilities}
              onChange={(e) => setRoleResponsibilities(e.target.value)}
              className={controlClass(false, 'min-h-[92px] px-3 py-2.5 leading-relaxed')}
            />
          </Field>

          <div className="flex flex-col gap-3 border-t border-[#EEF0F3] pt-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-[#023836]">Selection Process Rounds</span>
              <span className={`text-xs ${MUTED}`}>Stages applicants move through after applying.</span>
            </div>

            <div className="flex flex-col gap-3 rounded-[10px] border border-[#E4E6EA] bg-[#F8FBFA] p-3.5 sm:p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Round title"
                  aria-label="Round title"
                  value={newRoundName}
                  onChange={(e) => {
                    setNewRoundName(e.target.value);
                    if (roundError) setRoundError('');
                  }}
                  className={controlClass(false, 'h-10 px-3')}
                />
                <input
                  type="text"
                  placeholder="Round description details"
                  aria-label="Round description"
                  value={newRoundDesc}
                  onChange={(e) => {
                    setNewRoundDesc(e.target.value);
                    if (roundError) setRoundError('');
                  }}
                  className={`sm:col-span-2 ${controlClass(false, 'h-10 px-3')}`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAddRound}
                  className={`${SECONDARY_BUTTON} h-9 px-3 text-[13px]`}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add round
                </button>
                {roundError && <FieldError id="edit-round-error">{roundError}</FieldError>}
              </div>

              {rounds.length === 0 ? (
                <p className={`m-0 text-[13px] ${MUTED}`}>No rounds added yet.</p>
              ) : (
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                  {rounds.map((round, idx) => (
                    <div
                      key={`${round.roundNumber}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-[10px] border border-[#E4E6EA] bg-white px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-xs font-semibold text-[#0F7A55]">Round {round.roundNumber}</span>
                        <span className="text-sm font-semibold text-[#023836]">{round.name}</span>
                        <p className={`m-0 text-[13px] ${MUTED}`}>{round.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRound(idx)}
                        aria-label={`Remove round ${round.roundNumber}`}
                        className="shrink-0 rounded-[6px] p-1.5 text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Section>

        <Section
          id="edit-section-duration"
          icon={Clock}
          title="Listing Duration Settings"
        >
          <Field id="edit-activeDays" label="Active Time" required hint="How many days the listing stays open.">
            <AddonInput
              id="edit-activeDays"
              suffix="days"
              type="number"
              min="1"
              step="1"
              required
              value={activeDays}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (Number.isNaN(val) || val < 1) {
                  setActiveDays('');
                } else {
                  setActiveDays(val);
                }
              }}
            />
          </Field>
        </Section>

        <Section
          id="edit-job-screening"
          icon={HelpCircle}
          title="Candidate Screening Questions"
          intro="Optional questions candidates must answer before applying."
        >
          <ScreeningEditor
            questions={screeningQuestions}
            onChange={(next) => {
              setScreeningQuestions(next);
              setScreeningError(null);
            }}
          />
          {screeningError && <FieldError id="edit-screening-error">{screeningError}</FieldError>}
        </Section>
      </form>
    </Dialog>
  );
}

export default function EditJobModal({ job, token, onClose, onUpdate }) {
  if (!job) return null;
  return <EditJobForm key={job.id} job={job} token={token} onClose={onClose} onUpdate={onUpdate} />;
}
