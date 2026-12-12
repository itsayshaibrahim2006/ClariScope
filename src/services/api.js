import { ENDPOINTS } from './endpoints';
import { request, ApiError } from './httpClient';
import { normalizeAnalysis, normalizeHistory, normalizeComparison, normalizeBrief } from '../utils/normalizers';

const call = (name, arg, body) => {
  const e = ENDPOINTS[name];
  return request({ method: e.method, path: e.path(arg), body });
};

export async function register(email, password) {
  return (await call('register', undefined, { email, password })).user;
}

export async function login(email, password) {
  return (await call('login', undefined, { email, password })).user;
}

export async function logout() {
  return call('logout');
}

export async function getCurrentUser() {
  return (await call('currentUser')).user;
}

export async function getProjects() {
  return call('projects');
}

export async function createProject(project) {
  return call('createProject', undefined, project);
}

export async function updateProject(id, project) {
  return call('updateProject', id, project);
}

export async function deleteProject(id) {
  return call('deleteProject', id);
}

/** 1. Submit requirements. Resolves to the new analysis id. */
export async function submitAnalysis(requirementText, projectId) {
  const data = await call('submitAnalysis', undefined, { requirements: requirementText, projectId });
  const r = data?.data ?? data;
  const id = r?.id ?? r?.analysisId;
  if (id === undefined || id === null) {
    throw new ApiError('The server did not return an analysis ID.', { kind: 'invalid' });
  }
  return String(id);
}

/** 2. Retrieve one analysis. */
export async function getAnalysis(id) {
  return normalizeAnalysis(await call('getAnalysis', id));
}

/** 3. Retrieve analysis history. */
export async function getHistory() {
  return normalizeHistory(await call('getHistory'));
}

/** 4. Compare original and updated requirements. */
export async function compareRequirements(id, {
  original,
  originalVersion,
  updated,
  updatedVersion,
  approvedChanges = [],
}) {
  return normalizeComparison(await call('compareRequirements', id, {
    original,
    originalVersion,
    updated,
    updatedVersion,
    approvedChanges,
  }));
}

export async function getVersions(id) {
  return call('getVersions', id);
}

export async function getComparisons(id) {
  return call('getComparisons', id);
}

export async function saveComparisonReview(analysisId, comparisonId, review) {
  return call('saveComparisonReview', { analysisId, comparisonId }, review);
}

export async function getDecisions(id) {
  return call('getDecisions', id);
}

export async function saveDecision(id, decision) {
  return call('saveDecision', id, decision);
}

/** 5. Save a structured project brief. */
export async function saveBrief(id, content) {
  await call('saveBrief', id, { content });
}

/** 6. Retrieve a saved brief ('' when none exists). */
export async function getSavedBrief(id) {
  try {
    return normalizeBrief(await call('getBrief', id));
  } catch (e) {
    if (e.status === 404) return '';
    throw e;
  }
}
