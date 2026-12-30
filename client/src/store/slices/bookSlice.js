import { API_BASE } from "../../config.js";
import { createSlice } from "@reduxjs/toolkit";
import axios from "../../api/http.js";
import { toggleAddBookPopup } from "./popUpSlice";

const bookSlice = createSlice({
  name: "books",
  initialState: {
    books: [],
    loading: false,
    error: null,
    fetchError: null, // stays until the next try, so the page can show it
    message: null,
  },
  reducers: {
    fetchBooksRequest: (state) => {
      state.loading = true;
      state.error = null;
      state.fetchError = null;
    },
    fetchBooksSuccess: (state, action) => {
      state.loading = false;
      state.books = action.payload;
    },
    fetchBooksFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
      state.fetchError = action.payload;
    },
    addBookRequest: (state) => {
      state.loading = true;
      state.error = null;
      state.message = null;
    },
    addBookSuccess: (state, action) => {
      state.loading = false;
      state.message = action.payload; // Store the success message string
    },
    addBookFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    resetBookSlice: (state) => {
      state.loading = false;
      state.error = null;
      state.message = null;
    },
  },
});

// ✅ Export actions so they can be used in dispatch
export const { 
  fetchBooksRequest, 
  fetchBooksSuccess, 
  fetchBooksFailure, 
  addBookRequest, 
  addBookSuccess, 
  addBookFailure, 
  resetBookSlice 
} = bookSlice.actions;

// ✅ Fetch All Books
export const fetchBooks = () => async (dispatch) => {
  dispatch(fetchBooksRequest());
  try {
    const response = await axios.get(`${API_BASE}/books/`, { 
      withCredentials: true 
    });
    dispatch(fetchBooksSuccess(response.data.books));
  } catch (error) {
    const message = error.response?.data?.message || "Failed to fetch books";
    dispatch(fetchBooksFailure(message));
  }
};

// ✅ Add New Book (Admin)
export const addNewBook = (formData) => async (dispatch) => {
  dispatch(addBookRequest());
  try {
    const response = await axios.post(
      `${API_BASE}/books/admin/add`, 
      formData, // Use the correct variable name here
      {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" }, // Change to multipart if you are uploading covers
      }
    );
    // BookManagement shows the toast for state.message, so none here (it showed twice)
    dispatch(addBookSuccess(response.data.message));
    dispatch(toggleAddBookPopup()); // Close the popup after successful addition
    dispatch(fetchBooks()); // Refresh the book list to show the new book
  } catch (error) {
    const message = error.response?.data?.message || "Failed to add book";
    dispatch(addBookFailure(message));
  }
};


export default bookSlice.reducer;