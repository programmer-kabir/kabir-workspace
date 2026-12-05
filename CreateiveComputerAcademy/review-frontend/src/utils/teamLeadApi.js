import axios from 'axios';

export const getApiBase = () => {
  const raw = import.meta.env.VITE_API_BASE_URL || 'https://api.creativecomputeracademy.com/';
  return raw.endsWith('/') ? raw : `${raw}/`;
};

export const getReviewerToken = () => {
  try {
    return (
      localStorage.getItem('cca_reviewer_token') ||
      localStorage.getItem('cca_token') ||
      ''
    );
  } catch {
    return '';
  }
};

export const getTeamLeadHeaders = () => {
  const token = getReviewerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const teamLeadGet = (path, params = {}) => {
  const token = getReviewerToken();
  return axios.get(`${getApiBase()}${path}`, {
    params: token ? { ...params, token } : params,
    headers: getTeamLeadHeaders(),
  });
};

export const teamLeadPost = (path, body = {}) => {
  const token = getReviewerToken();
  return axios.post(
    `${getApiBase()}${path}`,
    token && !body.token ? { ...body, token } : body,
    { headers: getTeamLeadHeaders() }
  );
};
