// Only call with fixed event names and categorical values, never form data.
export function track(name, params = {}) {
  try {
    if (typeof window !== 'undefined') window.gtag?.('event', name, params);
  } catch {
    // Analytics must never interrupt authentication or assessments.
  }
}

const reasons = new Set([
  'email-already-in-use', 'invalid-email', 'weak-password', 'invalid-credential',
  'too-many-requests', 'operation-not-allowed', 'network-request-failed',
  'password-does-not-meet-requirements',
]);

export function authFailure(name, error) {
  const reason = String(error?.code || '').replace(/^auth\//, '');
  track(name, { failure_reason: reasons.has(reason) ? reason : 'other' });
}

export function assessmentActivity(mode, completed = false) {
  const events = {
    ask: ['question_submitted', 'response_delivered'],
    control: ['assessment_started', 'assessment_completed'],
    finding: ['finding_review_started', 'finding_review_completed'],
    regulatory: ['regulatory_analysis_started', 'regulatory_analysis_completed'],
  };
  track(events[mode][completed ? 1 : 0]);
}
