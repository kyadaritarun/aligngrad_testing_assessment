import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { sendMentorshipRequest } from '../../Mentor/mentorApi';

export default function MentorshipRequestModal({ mentor, token, onClose, onSent }) {
  const defaultTopic = mentor?.mentorshipTopics?.[0] || 'Career Roadmap';
  const [topic, setTopic] = useState(defaultTopic);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!mentor) return null;

  const topicChoices = mentor.mentorshipTopics?.length
    ? mentor.mentorshipTopics
    : ['Career Roadmap', 'Mock Technical Interviews', 'Resume Review', 'Project Guidance'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (topic.trim().length < 2) {
      setError('Please select or enter a mentorship focus topic.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please write a short introduction and goal (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await sendMentorshipRequest(token, {
        mentorUserId: mentor.userId,
        topic: topic.trim(),
        message: message.trim()
      });
      onSent?.(res);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not send mentorship request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-[#E1E5F2] shadow-2xl p-6 sm:p-7 space-y-5 text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">Request Mentorship</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Sending request to <strong>{mentor.name}</strong> ({mentor.profession})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Focus Topic *</label>
            <select
              value={topicChoices.includes(topic) ? topic : '__custom'}
              onChange={(e) => setTopic(e.target.value === '__custom' ? '' : e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0167F6]/30"
            >
              {topicChoices.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="__custom">Custom topic...</option>
            </select>
            {!topicChoices.includes(topic) ? (
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Enter your custom focus topic"
                className="mt-2 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0167F6]/30"
              />
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Tell {mentor.name.split(' ')[0]} what you want to achieve *
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share your current background, target role/goals, and what guidance or feedback you are looking for..."
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0167F6]/30"
            />
            <div className="text-[11px] text-[#64748B] mt-1">
              Your mentor will also see your AlignGrad verified skill scores and education summary, and receive a notification + email.
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sending Request...' : 'Send Mentorship Request'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
