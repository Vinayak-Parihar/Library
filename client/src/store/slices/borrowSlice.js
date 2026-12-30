import { API_BASE } from "../../config.js";
import { createSlice } from "@reduxjs/toolkit";
import axios from "../../api/http.js";

const borrowSlice = createSlice({
  name: "borrow",
  initialState: {
    allBorrows: [],
    borrowHistory: [], // the signed-in person's own records, current and returned
    historyLoading: true,
    historyError: null,
    loading: false,
    error: null,
    message: null,
  },
  reducers: {
    // --- Actions for All Borrows (Admin) ---
    fetchAllBorrowsRequest: (state) => {
      state.loading = true;
      state.error = null;
    },
    fetchAllBorrowsSuccess: (state, action) => {
      state.loading = false;  
      state.allBorrows = action.payload; // payload: data.allBorrows
    },
    fetchAllBorrowsFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },

    // --- Borrowing Logic ---
    recordBookRequest: (state) => {
      state.loading = true;
      state.error = null;
      state.message = null;
    },
    recordBookSuccess: (state, action) => {
      state.loading = false;
      state.message = action.payload; 
    },

    // --- Returning Logic ---
    returnBookRequest: (state) => {
      state.loading = true;
      state.error = null;
      state.message = null;
    },
    returnBookSuccess: (state, action) => {
      state.loading = false;
      state.message = action.payload;
    },
    returnBookFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    // --- The signed-in person's records ---
    fetchBorrowHistoryRequest: (state) => {
      state.historyLoading = true;
      state.historyError = null;
    },
    fetchBorrowHistorySuccess: (state, action) => {
      state.historyLoading = false;
      state.borrowHistory = action.payload;
    },
    fetchBorrowHistoryFailure: (state, action) => {
      state.historyLoading = false;
      state.historyError = action.payload;
    },

    resetBorrowSlice: (state) => {
      state.loading = false;
      state.error = null;
      state.message = null;
    },
  },
});

export const { 
  recordBookRequest, recordBookSuccess,
  fetchAllBorrowsRequest, fetchAllBorrowsSuccess, fetchAllBorrowsFailure,
  returnBookRequest, returnBookSuccess, returnBookFailure,
  fetchBorrowHistoryRequest, fetchBorrowHistorySuccess, fetchBorrowHistoryFailure,
  resetBorrowSlice
} = borrowSlice.actions;

// --- Thunks (API Calls) ---

// Every record (Admin)
export const fetchAllBorrows = () => async (dispatch) => {
  dispatch(fetchAllBorrowsRequest());
  try {
    const { data } = await axios.get(`${API_BASE}/borrow/all`, { withCredentials: true });
    dispatch(fetchAllBorrowsSuccess(data.allBorrows));
  } catch (error) {
    dispatch(fetchAllBorrowsFailure(error.response?.data?.message || "Admin Error: Failed to load all records"));
  }
};

// Give a book to a student at the counter (Admin). Returns null, or why it was refused,
// so the popup that is still open can show the reason.
export const issueBook = (bookId, userId) => async (dispatch) => {
  dispatch(recordBookRequest());
  try {
    const { data } = await axios.post(`${API_BASE}/borrow/borrow`, { bookId, userId });
    dispatch(recordBookSuccess(data.message));
    return null;
  } catch (error) {
    dispatch(resetBorrowSlice());
    return error.response?.data?.message || "The book could not be issued";
  }
};

// Take a book back (Admin)
export const returnBorrowedBook = (borrowId) => async (dispatch) => {
  dispatch(returnBookRequest());
  try {
    const { data } = await axios.put(`${API_BASE}/borrow/return/${borrowId}`, {});
    dispatch(returnBookSuccess(data.message));
  } catch (error) {
    dispatch(returnBookFailure(error.response?.data?.message || "Return failed"));
  }
};

export const fetchBorrowHistory = () => async (dispatch) => {
  dispatch(fetchBorrowHistoryRequest());
  try {
    const { data } = await axios.get(`${API_BASE}/borrow/borrow-history`);
    dispatch(fetchBorrowHistorySuccess(data.history));
  } catch (error) {
    dispatch(fetchBorrowHistoryFailure(error.response?.data?.message || "Your records could not be loaded"));
  }
};

export default borrowSlice.reducer;