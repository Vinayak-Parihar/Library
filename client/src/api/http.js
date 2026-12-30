// The one place requests are made: the sign-in cookie, a time limit, and a message
// a person can act on when the server sends none.
import axios from "axios";

const NO_ANSWER = "Could not reach the library server. Check your internet connection and try again.";
const TOO_SLOW = "The server took too long to answer. Please try again.";
const DOWN = "The library server is not available right now. Please try again in a moment.";

const explain = (error) => {
  if (axios.isCancel(error)) return Promise.reject(error);
  if (!error.response) {
    const timedOut = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
    error.response = { status: 0, data: { message: timedOut ? TOO_SLOW : NO_ANSWER } };
  } else if (error.response.status >= 500 && !error.response.data?.message) {
    // A proxy or the hosting company answered with its own page
    error.response.data = { message: DOWN };
  }
  return Promise.reject(error);
};

export const createApi = (config) => {
  const api = axios.create({ timeout: 60000, withCredentials: true, ...config });
  api.interceptors.response.use(undefined, explain);
  return api;
};

export default createApi();
